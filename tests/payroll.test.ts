import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { createAztecNodeClient } from '@aztec/aztec.js/node';
import { EmbeddedWallet } from '@aztec/wallets/embedded';
import { getInitialTestAccountsData } from '@aztec/accounts/testing';
import { Fr } from '@aztec/aztec.js/fields';
import type { AztecAddress } from '@aztec/aztec.js/addresses';
import { TokenContract } from '@aztec/noir-contracts.js/Token';
import { ShieldedPayrollContract } from './artifacts/ShieldedPayroll.js';

const PXE_URL = process.env.PXE_URL ?? 'http://localhost:8080';
const INITIAL_SUPPLY = 10_000n;

// ─── Shared state (set up once in `before`) ──────────────────────────────────

let wallet: EmbeddedWallet;
let employer: AztecAddress;
let bob: AztecAddress;
let charlie: AztecAddress;

// Each suite deploys its own fresh contracts to stay independent.

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function deployContracts(): Promise<{
  token: TokenContract;
  payroll: ShieldedPayrollContract;
}> {
  const { contract: token } = await TokenContract.deploy(
    wallet,
    employer,
    'Salary Token',
    'SAL',
    18,
  ).send({ from: employer });

  await token.methods.mint_to_private(employer, INITIAL_SUPPLY).send({ from: employer });

  const { contract: payroll } = await ShieldedPayrollContract.deploy(wallet, token.address).send({
    from: employer,
  });

  return { token, payroll };
}

async function noteBalance(
  payroll: ShieldedPayrollContract,
  owner: AztecAddress,
): Promise<{ total: bigint; count: bigint }> {
  const { result } = await payroll.methods
    .get_pending_balance(owner)
    .simulate({ from: owner, additionalScopes: [payroll.address] });
  return { total: result.total as bigint, count: result.count as bigint };
}

async function tokenBalance(token: TokenContract, owner: AztecAddress): Promise<bigint> {
  const { result } = await token.methods
    .balance_of_private(owner)
    .simulate({ from: owner, additionalScopes: [token.address] });
  return result as bigint;
}

async function payAsNote(
  payroll: ShieldedPayrollContract,
  employee: AztecAddress,
  amount: bigint,
): Promise<void> {
  await payroll.methods.pay_salary_as_note(employee, amount).send({ from: employer });
}

async function payAsToken(
  token: TokenContract,
  payroll: ShieldedPayrollContract,
  employee: AztecAddress,
  amount: bigint,
): Promise<void> {
  const nonce = Fr.random();
  const action = token.methods.transfer_in_private(employer, employee, amount, nonce);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const authwit = await wallet.createAuthWit(employer, { caller: payroll.address, action } as any);
  await payroll.methods
    .pay_salary_as_token(employee, amount, nonce)
    .send({ from: employer, authWitnesses: [authwit], additionalScopes: [token.address] });
}

async function assertReverts(fn: () => Promise<unknown>, fragment: string): Promise<void> {
  try {
    await fn();
    assert.fail(`Expected a revert containing "${fragment}" but the call succeeded.`);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.startsWith('Expected a revert')) throw err;
    assert.ok(msg.includes(fragment), `Expected "${fragment}" in error, got:\n${msg}`);
  }
}

// ─── Setup ───────────────────────────────────────────────────────────────────

before(async () => {
  const node = createAztecNodeClient(PXE_URL);
  wallet = await EmbeddedWallet.create(node);
  const accounts = await getInitialTestAccountsData();
  [{ address: employer }, { address: bob }, { address: charlie }] = await Promise.all(
    accounts.map(a => wallet.createSchnorrAccount(a.secret, a.salt, a.signingKey)),
  );
});

// ─── NOTE mode ───────────────────────────────────────────────────────────────

describe('NOTE mode', () => {
  it('pay_salary_as_note creates a note for the employee', async () => {
    const { token, payroll } = await deployContracts();
    await payAsNote(payroll, bob, 500n);
    const bal = await noteBalance(payroll, bob);
    assert.equal(bal.total, 500n);
    assert.equal(bal.count, 1n);
    // Employer SAL balance unchanged (notes are not backed by tokens)
    assert.equal(await tokenBalance(token, employer), INITIAL_SUPPLY);
  });

  it('multiple note payments stack independently', async () => {
    const { _token, payroll } = await deployContracts() as any;
    await payAsNote(payroll, bob, 300n);
    await payAsNote(payroll, bob, 200n);
    const bal = await noteBalance(payroll, bob);
    assert.equal(bal.total, 500n);
    assert.equal(bal.count, 2n);
  });

  it('claim_salary nullifies all notes and resets balance to zero', async () => {
    const { _token, payroll } = await deployContracts() as any;
    await payAsNote(payroll, bob, 400n);
    await payAsNote(payroll, bob, 100n);
    await payroll.methods.claim_salary().send({ from: bob });
    const bal = await noteBalance(payroll, bob);
    assert.equal(bal.total, 0n);
    assert.equal(bal.count, 0n);
  });

  it('bob and charlie accumulate notes independently', async () => {
    const { _token, payroll } = await deployContracts() as any;
    await payAsNote(payroll, bob, 600n);
    await payAsNote(payroll, charlie, 400n);
    const bobBal = await noteBalance(payroll, bob);
    const charlieBal = await noteBalance(payroll, charlie);
    assert.equal(bobBal.total, 600n);
    assert.equal(charlieBal.total, 400n);
  });

  it('pay_salary_as_note reverts with amount zero', async () => {
    const { _token, payroll } = await deployContracts() as any;
    await assertReverts(
      () => payroll.methods.pay_salary_as_note(bob, 0n).send({ from: employer }),
      'amount must be positive',
    );
  });

  it('pay_salary_as_note reverts when employee prefers TOKEN', async () => {
    const { _token, payroll } = await deployContracts() as any;
    await payroll.methods.set_preference(true).send({ from: bob });
    await assertReverts(
      () => payAsNote(payroll, bob, 100n),
      'Employee prefers TOKEN',
    );
  });
});

// ─── TOKEN mode ──────────────────────────────────────────────────────────────

describe('TOKEN mode', () => {
  it('pay_salary_as_token transfers SAL to employee immediately', async () => {
    const { token, payroll } = await deployContracts();
    await payroll.methods.set_preference(true).send({ from: bob });
    await payAsToken(token, payroll, bob, 500n);
    assert.equal(await tokenBalance(token, bob), 500n);
    assert.equal(await tokenBalance(token, employer), INITIAL_SUPPLY - 500n);
  });

  it('multiple token payments accumulate in employee token balance', async () => {
    const { token, payroll } = await deployContracts();
    await payroll.methods.set_preference(true).send({ from: bob });
    await payAsToken(token, payroll, bob, 300n);
    await payAsToken(token, payroll, bob, 200n);
    assert.equal(await tokenBalance(token, bob), 500n);
    assert.equal(await tokenBalance(token, employer), INITIAL_SUPPLY - 500n);
  });

  it('token payments do not create salary notes', async () => {
    const { token, payroll } = await deployContracts();
    await payroll.methods.set_preference(true).send({ from: bob });
    await payAsToken(token, payroll, bob, 400n);
    const bal = await noteBalance(payroll, bob);
    assert.equal(bal.total, 0n);
    assert.equal(bal.count, 0n);
  });

  it('pay_salary_as_token reverts with amount zero', async () => {
    const { token, payroll } = await deployContracts();
    await payroll.methods.set_preference(true).send({ from: bob });
    const nonce = Fr.random();
    const action = token.methods.transfer_in_private(employer, bob, 0n, nonce);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const authwit = await wallet.createAuthWit(employer, { caller: payroll.address, action } as any);
    await assertReverts(
      () =>
        payroll.methods
          .pay_salary_as_token(bob, 0n, nonce)
          .send({ from: employer, authWitnesses: [authwit], additionalScopes: [token.address] }),
      'amount must be positive',
    );
  });

  it('pay_salary_as_token reverts when employee prefers NOTE', async () => {
    const { token, payroll } = await deployContracts();
    // Bob default preference is NOTE (false)
    await assertReverts(
      () => payAsToken(token, payroll, bob, 100n),
      'Employee prefers NOTE',
    );
  });
});

// ─── Preference & rate limiting ──────────────────────────────────────────────

describe('Preference & rate limiting', () => {
  it('default preference is NOTE (false)', async () => {
    const { _token, payroll } = await deployContracts() as any;
    const { result } = await payroll.methods.get_preference(bob).simulate({ from: bob });
    assert.equal(result, false);
  });

  it('set_preference switches to TOKEN', async () => {
    const { _token, payroll } = await deployContracts() as any;
    await payroll.methods.set_preference(true).send({ from: bob });
    const { result } = await payroll.methods.get_preference(bob).simulate({ from: bob });
    assert.equal(result, true);
  });

  it('set_preference can toggle back to NOTE', async () => {
    const { _token, payroll } = await deployContracts() as any;
    await payroll.methods.set_preference(true).send({ from: bob });
    await payroll.methods.set_preference(false).send({ from: bob });
    const { result } = await payroll.methods.get_preference(bob).simulate({ from: bob });
    assert.equal(result, false);
  });

  it('change counter increments on each set_preference call', async () => {
    const { _token, payroll } = await deployContracts() as any;
    await payroll.methods.set_preference(true).send({ from: bob });
    await payroll.methods.set_preference(false).send({ from: bob });
    await payroll.methods.set_preference(true).send({ from: bob });
    const { result } = await payroll.methods.get_change_info(bob).simulate({ from: bob });
    assert.equal(Number(result.count), 3);
  });

  it('set_preference reverts after 6 changes in a year', async () => {
    const { _token, payroll } = await deployContracts() as any;
    for (let i = 0; i < 6; i++) {
      await payroll.methods.set_preference(i % 2 === 0).send({ from: bob });
    }
    await assertReverts(
      () => payroll.methods.set_preference(true).send({ from: bob }),
      'Preference change limit reached',
    );
  });

  it('bob and charlie have independent preferences', async () => {
    const { _token, payroll } = await deployContracts() as any;
    await payroll.methods.set_preference(true).send({ from: bob });
    const bobPref = await payroll.methods.get_preference(bob).simulate({ from: bob });
    const charliePref = await payroll.methods.get_preference(charlie).simulate({ from: charlie });
    assert.equal(bobPref.result, true);
    assert.equal(charliePref.result, false);
  });
});

// ─── Deployment & initializer ─────────────────────────────────────────────────

describe('Deployment', () => {
  it('employer starts with the full initial token supply', async () => {
    const { token } = await deployContracts();
    assert.equal(await tokenBalance(token, employer), INITIAL_SUPPLY);
  });

  it('employees start with zero note balance and zero token balance', async () => {
    const { token, payroll } = await deployContracts();
    for (const emp of [bob, charlie]) {
      const nb = await noteBalance(payroll, emp);
      const tb = await tokenBalance(token, emp);
      assert.equal(nb.total, 0n);
      assert.equal(nb.count, 0n);
      assert.equal(tb, 0n);
    }
  });
});
