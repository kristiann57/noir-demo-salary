import { createAztecNodeClient } from '@aztec/aztec.js/node';
import { EmbeddedWallet } from '@aztec/wallets/embedded';
import { getInitialTestAccountsData } from '@aztec/accounts/testing';
import { Fr } from '@aztec/aztec.js/fields';
import { AztecAddress } from '@aztec/aztec.js/addresses';
import { ShieldedPayrollContract } from '@/artifacts/ShieldedPayroll';
import { TokenContract } from '@aztec/noir-contracts.js/Token';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const PXE_URL = process.env.PXE_URL ?? 'http://localhost:8080';
const STATE_FILE = join(process.cwd(), '.vault-state.json');

const INITIAL_EMPLOYER_BALANCE = 10_000n;
const EMPLOYEE_NAMES = ['Bob', 'Charlie'];

export type EmployeeInfo = {
  name: string;
  address: AztecAddress;
};

export type PayrollState = {
  wallet: EmbeddedWallet;
  employer: AztecAddress;
  employees: EmployeeInfo[];
  token: TokenContract;
  contract: ShieldedPayrollContract;
};

export type BalanceInfo = {
  noteBalance: string;
  noteCount: string;
  tokenBalance: string;
};

export type PreferenceInfo = {
  preferToken: boolean;
  changesUsed: number;
  periodStart: number;
};

type PersistedState = {
  employer: string;
  token: string;
  contract: string;
};

function saveState(employer: AztecAddress, tokenAddr: AztecAddress, contractAddr: AztecAddress) {
  writeFileSync(STATE_FILE, JSON.stringify({
    employer: employer.toString(),
    token: tokenAddr.toString(),
    contract: contractAddr.toString(),
  } satisfies PersistedState));
}

function loadSavedState(): PersistedState | null {
  if (!existsSync(STATE_FILE)) return null;
  try {
    return JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  } catch {
    return null;
  }
}

let payrollState: PayrollState | null = null;
let initPromise: Promise<PayrollState> | null = null;

async function _initPayroll(): Promise<PayrollState> {
  const node = createAztecNodeClient(PXE_URL);
  const wallet = await EmbeddedWallet.create(node);

  const accounts = await getInitialTestAccountsData();
  const created = await Promise.all(
    accounts.map(a => wallet.createSchnorrAccount(a.secret, a.salt, a.signingKey))
  );

  const employer = created[0].address;
  const employees: EmployeeInfo[] = created.slice(1).map((c, i) => ({
    name: EMPLOYEE_NAMES[i],
    address: c.address,
  }));

  const saved = loadSavedState();

  let token: TokenContract;
  let contract: ShieldedPayrollContract;

  if (saved && saved.employer === employer.toString()) {
    token = await TokenContract.at(AztecAddress.fromString(saved.token), wallet);
    contract = await ShieldedPayrollContract.at(AztecAddress.fromString(saved.contract), wallet);
  } else {
    // Deploy token -- employer is admin and automatically a minter
    const tokenResult = await TokenContract.deploy(
      wallet,
      employer,
      'Salary Token',
      'SAL',
      18,
    ).send({ from: employer });
    token = tokenResult.contract;

    // Mint initial supply privately to employer
    await token.methods.mint_to_private(employer, INITIAL_EMPLOYER_BALANCE).send({ from: employer });

    // Deploy payroll contract with token address
    const payrollResult = await ShieldedPayrollContract.deploy(wallet, token.address).send({
      from: employer,
    });
    contract = payrollResult.contract;

    saveState(employer, token.address, contract.address);
  }

  payrollState = { wallet, employer, employees, token, contract };
  return payrollState;
}

export async function getPayroll(): Promise<PayrollState> {
  if (payrollState) return payrollState;
  if (!initPromise) initPromise = _initPayroll();
  return initPromise;
}

export async function readBalance(state: PayrollState, owner: AztecAddress): Promise<BalanceInfo> {
  const [noteResult, tokenResult] = await Promise.all([
    state.contract.methods
      .get_pending_balance(owner)
      .simulate({ from: owner, additionalScopes: [state.contract.address] }),
    state.token.methods
      .balance_of_private(owner)
      .simulate({ from: owner, additionalScopes: [state.token.address] }),
  ]);

  return {
    noteBalance: noteResult.result.total.toString(),
    noteCount: noteResult.result.count.toString(),
    tokenBalance: tokenResult.result.toString(),
  };
}

export async function readPreference(
  state: PayrollState,
  employee: AztecAddress,
): Promise<PreferenceInfo> {
  const [prefResult, changeResult] = await Promise.all([
    state.contract.methods.get_preference(employee).simulate({ from: employee }),
    state.contract.methods.get_change_info(employee).simulate({ from: employee }),
  ]);

  return {
    preferToken: prefResult.result as boolean,
    changesUsed: Number(changeResult.result.count),
    periodStart: Number(changeResult.result.period_start),
  };
}

export async function payAsNote(
  state: PayrollState,
  employee: AztecAddress,
  amount: bigint,
): Promise<void> {
  await state.contract.methods
    .pay_salary_as_note(employee, amount)
    .send({ from: state.employer });
}

export async function payAsToken(
  state: PayrollState,
  employee: AztecAddress,
  amount: bigint,
): Promise<void> {
  const nonce = Fr.random();

  // Employer authorises the payroll contract to call transfer_in_private on their behalf
  const action = state.token.methods.transfer_in_private(
    state.employer,
    employee,
    amount,
    nonce,
  );
  // ContractFunctionInteractionCallIntent — cast needed as wallet type def is narrower than runtime accepts
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const authwit = await state.wallet.createAuthWit(state.employer, { caller: state.contract.address, action } as any);

  await state.contract.methods
    .pay_salary_as_token(employee, amount, nonce)
    .send({ from: state.employer, authWitnesses: [authwit], additionalScopes: [state.token.address] });
}
