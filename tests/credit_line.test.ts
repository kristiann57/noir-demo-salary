import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { createAztecNodeClient } from '@aztec/aztec.js/node';
import { EmbeddedWallet } from '@aztec/wallets/embedded';
import { getInitialTestAccountsData } from '@aztec/accounts/testing';
import { Fr } from '@aztec/aztec.js/fields';
import type { AztecAddress } from '@aztec/aztec.js/addresses';
import { ShieldedCreditLineContract } from './artifacts/ShieldedCreditLine.js';

const PXE_URL = process.env.PXE_URL ?? 'http://localhost:8080';

let wallet: EmbeddedWallet;
let alice: { address: AztecAddress };
let bob: { address: AztecAddress };

async function deployFresh(from: AztecAddress): Promise<ShieldedCreditLineContract> {
  const { contract } = await ShieldedCreditLineContract.deploy(wallet)
    .send({ from, contractAddressSalt: Fr.random() });
  return contract;
}

async function getNote(c: ShieldedCreditLineContract, owner: AztecAddress) {
  return (await c.methods.get_current_credit(owner).simulate({ from: owner })).result;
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

describe('ShieldedCreditLine', () => {
  before(async () => {
    const node = createAztecNodeClient(PXE_URL);
    wallet = await EmbeddedWallet.create(node);
    const accounts = await getInitialTestAccountsData();
    [alice, bob] = await Promise.all(
      accounts.slice(0, 2).map(acct =>
        wallet.createSchnorrAccount(acct.secret, acct.salt, acct.signingKey),
      ),
    );
  });

  // ── Happy path ───────────────────────────────────────────────────────────

  it('initialize_credit sets both limit and remaining', async () => {
    const c = await deployFresh(alice.address);
    await c.methods.initialize_credit(1000n).send({ from: alice.address });
    const note = await getNote(c, alice.address);
    assert.equal(note.limit, 1000n);
    assert.equal(note.remaining, 1000n);
  });

  it('spend_credit reduces remaining while preserving limit', async () => {
    const c = await deployFresh(alice.address);
    await c.methods.initialize_credit(500n).send({ from: alice.address });
    await c.methods.spend_credit(200n).send({ from: alice.address });
    const note = await getNote(c, alice.address);
    assert.equal(note.limit, 500n);
    assert.equal(note.remaining, 300n);
  });

  it('multiple sequential spends accumulate correctly', async () => {
    const c = await deployFresh(alice.address);
    await c.methods.initialize_credit(900n).send({ from: alice.address });
    await c.methods.spend_credit(100n).send({ from: alice.address });
    await c.methods.spend_credit(200n).send({ from: alice.address });
    await c.methods.spend_credit(300n).send({ from: alice.address });
    const note = await getNote(c, alice.address);
    assert.equal(note.remaining, 300n);
  });

  it('spending the full balance leaves remaining at 0', async () => {
    const c = await deployFresh(alice.address);
    await c.methods.initialize_credit(750n).send({ from: alice.address });
    await c.methods.spend_credit(750n).send({ from: alice.address });
    const note = await getNote(c, alice.address);
    assert.equal(note.remaining, 0n);
  });

  it('re-initializing resets both limit and remaining to the new value', async () => {
    const c = await deployFresh(alice.address);
    await c.methods.initialize_credit(100n).send({ from: alice.address });
    await c.methods.spend_credit(50n).send({ from: alice.address });
    await c.methods.initialize_credit(2000n).send({ from: alice.address });
    const note = await getNote(c, alice.address);
    assert.equal(note.limit, 2000n);
    assert.equal(note.remaining, 2000n);
  });

  it('alice and bob have independent credit slots on the same contract', async () => {
    const c = await deployFresh(alice.address);
    await c.methods.initialize_credit(1000n).send({ from: alice.address });
    await c.methods.initialize_credit(500n).send({ from: bob.address });
    await c.methods.spend_credit(400n).send({ from: alice.address });
    const aliceNote = await getNote(c, alice.address);
    const bobNote = await getNote(c, bob.address);
    assert.equal(aliceNote.remaining, 600n);
    assert.equal(bobNote.remaining, 500n);
  });

  // ── Error cases ──────────────────────────────────────────────────────────

  it('spend_credit reverts when amount exceeds remaining', async () => {
    const c = await deployFresh(alice.address);
    await c.methods.initialize_credit(100n).send({ from: alice.address });
    await assertReverts(
      () => c.methods.spend_credit(101n).send({ from: alice.address }),
      'insufficient credit',
    );
  });

  it('spend_credit reverts when remaining is fully depleted', async () => {
    const c = await deployFresh(alice.address);
    await c.methods.initialize_credit(50n).send({ from: alice.address });
    await c.methods.spend_credit(50n).send({ from: alice.address });
    await assertReverts(
      () => c.methods.spend_credit(1n).send({ from: alice.address }),
      'insufficient credit',
    );
  });

  it('initialize_credit reverts with a zero limit', async () => {
    const c = await deployFresh(alice.address);
    await assertReverts(
      () => c.methods.initialize_credit(0n).send({ from: alice.address }),
      'limit must be positive',
    );
  });

  it('spend_credit reverts with a zero amount', async () => {
    const c = await deployFresh(alice.address);
    await c.methods.initialize_credit(100n).send({ from: alice.address });
    await assertReverts(
      () => c.methods.spend_credit(0n).send({ from: alice.address }),
      'amount must be positive',
    );
  });

  it('spend_credit reverts when called before initialize', async () => {
    const c = await deployFresh(alice.address);
    try {
      await c.methods.spend_credit(1n).send({ from: alice.address });
      assert.fail('Expected a revert but the call succeeded.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      assert.ok(!msg.startsWith('Expected a revert'), msg);
    }
  });
});
