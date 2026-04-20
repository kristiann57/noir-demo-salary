import { createAztecNodeClient } from '@aztec/aztec.js/node';
import { EmbeddedWallet } from '@aztec/wallets/embedded';
import { getInitialTestAccountsData } from '@aztec/accounts/testing';
import { Fr } from '@aztec/aztec.js/fields';
import { AztecAddress } from '@aztec/aztec.js/addresses';
import { ShieldedPayrollContract } from '@/artifacts/ShieldedPayroll';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const PXE_URL = process.env.PXE_URL ?? 'http://localhost:8080';
const STATE_FILE = join(process.cwd(), '.vault-state.json');

export type EmployeeInfo = {
  name: string;
  address: AztecAddress;
};

export type PayrollState = {
  wallet: EmbeddedWallet;
  employer: AztecAddress;
  employees: EmployeeInfo[];
  contract: ShieldedPayrollContract;
};

export type BalanceInfo = {
  total: string;
  count: string;
};

type PersistedState = {
  employer: string;
  contract: string;
};

function saveState(employer: AztecAddress, contractAddress: AztecAddress) {
  writeFileSync(STATE_FILE, JSON.stringify({
    employer: employer.toString(),
    contract: contractAddress.toString(),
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

const EMPLOYEE_NAMES = ['Bob', 'Charlie'];

async function _initPayroll(): Promise<PayrollState> {
  const node = createAztecNodeClient(PXE_URL);
  const wallet = await EmbeddedWallet.create(node);

  const accounts = await getInitialTestAccountsData();
  // 3 test accounts available: index 0 = employer (Alice), 1-2 = employees

  const created = await Promise.all(
    accounts.map(a =>
      wallet.createSchnorrAccount(a.secret, a.salt, a.signingKey)
    )
  );

  const employer = created[0].address;
  const employees: EmployeeInfo[] = created.slice(1).map((c, i) => ({
    name: EMPLOYEE_NAMES[i],
    address: c.address,
  }));

  const saved = loadSavedState();

  let contract: ShieldedPayrollContract;

  if (saved && saved.employer === employer.toString()) {
    contract = await ShieldedPayrollContract.at(
      AztecAddress.fromString(saved.contract),
      wallet,
    );
  } else {
    const result = await ShieldedPayrollContract.deploy(wallet)
      .send({ from: employer, contractAddressSalt: Fr.random() });
    contract = result.contract;
    saveState(employer, contract.address);
  }

  payrollState = { wallet, employer, employees, contract };
  return payrollState;
}

export async function getPayroll(): Promise<PayrollState> {
  if (payrollState) return payrollState;
  if (!initPromise) initPromise = _initPayroll();
  return initPromise;
}

export async function readBalance(state: PayrollState, owner: AztecAddress): Promise<BalanceInfo> {
  const { result } = await state.contract.methods
    .get_pending_balance(owner)
    .simulate({ from: owner, additionalScopes: [state.contract.address] });
  return {
    total: result.total.toString(),
    count: result.count.toString(),
  };
}
