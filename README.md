# Shielded Payroll — Aztec Demo

> **This is a demo project.** It runs on a local Aztec sandbox node with pre-funded test accounts and is not intended for production use.

A private payroll system built on [Aztec](https://aztec.network/) that demonstrates two key ZK features:

- **Encrypted salary notes** — the employer creates private UTXO notes for the employee; only the employee's key can decrypt and claim them
- **Private token transfers** — real SAL token balances move on-chain via auth witnesses, with no third party able to see amounts or participants

---

## What it demonstrates

### Dual payment modes

Employees choose how they want to receive salary:

| Mode | How it works | Employee action |
|------|-------------|-----------------|
| **NOTE** | Employer creates an encrypted note for the employee. Notes accumulate (like UTXOs). The employer's token balance does not change. | Employee must click **Claim All Notes** to convert notes into tokens |
| **TOKEN** | Employer directly transfers SAL tokens to the employee via an auth witness. Tokens land in the employee's private balance immediately. | Nothing — balance updates automatically |

The preference is stored on-chain. The payroll contract enforces it: paying an employee the wrong way will revert.

### Rate-limited preference changes

Employees can switch modes at most **6 times per rolling year**. The contract tracks a change counter and a period start timestamp on-chain and reverts if the limit is exceeded.

### Auth witnesses

The TOKEN path uses Aztec's auth witness mechanism: the employer pre-signs an intent that allows the payroll contract to call `transfer_in_private` on the Token contract on their behalf. No funds are escrowed — the authorisation is single-use and bound to a specific nonce.

---

## Architecture

```
contract/
  src/main.nr      — ShieldedPayroll Aztec.nr contract
  src/types.nr     — SalaryNote, BalanceInfo, ChangeInfo structs

web/
  src/lib/aztec.ts          — wallet setup, contract deployment, read/write helpers
  src/app/api/              — Next.js API routes (accounts, balance, pay, claim, preference)
  src/components/           — React UI (EmployerPanel, EmployeePanel, AztecProvider)
  src/artifacts/            — compiled contract TypeScript bindings

tests/
  payroll.test.ts   — integration test suite (Node.js native test runner)
```

The web app is a Next.js server that holds an `EmbeddedWallet` in memory and proxies all Aztec calls through API routes. The browser never touches the PXE directly.

---

## Accounts

All accounts are loaded from Aztec's deterministic test account set:

| Index | Name | Role |
|-------|------|------|
| 0 | Alice (Employer) | Issues salary, holds initial 10,000 SAL |
| 1 | Bob | Employee |
| 2 | Charlie | Employee |

---

## Demo workflow

### Employer side

1. Select an employee from the dropdown
2. Enter an amount
3. The UI shows whether that employee prefers **NOTE** or **TOKEN** mode
4. Click **Pay** — the employer's SAL balance decreases (TOKEN) or stays the same (NOTE)

### Employee side

1. Switch to the **Employee** tab
2. Select Bob or Charlie
3. Set payment preference (NOTE ↔ TOKEN) — the counter shows how many changes remain this year
4. **NOTE mode**: see pending note balance → click **Claim All Notes** → notes are nullified, SAL tokens arrive in private balance
5. **TOKEN mode**: balance updates immediately after each employer payment, no claim needed

---

## Running locally

### Prerequisites

- Docker
- Node.js 20+
- Aztec sandbox running at `http://localhost:8080` (or set `PXE_URL`)

### Start the Aztec sandbox

```bash
docker run -d --name aztec-dev -p 8080:8080 aztecprotocol/aztec:4.2.0
```

### Start the web app

```bash
cd web
npm install
PXE_URL=http://localhost:8080 npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

On first load the app deploys the Token and ShieldedPayroll contracts and mints the initial supply. This takes ~30 seconds. Contract addresses are saved to `web/.vault-state.json` so subsequent restarts are instant.

### Reset for a fresh demo

Delete the state file and restart the dev server:

```bash
rm web/.vault-state.json
```

The next page load redeploys everything from scratch with zero balances.

### Run integration tests

```bash
cd tests
npm install
PXE_URL=http://localhost:8080 npm test
```

19 tests across NOTE mode, TOKEN mode, preference/rate-limiting, and deployment checks.

---

## Compiling the contract

```bash
docker exec aztec-dev bash -c "cd /work/contract && aztec compile ."
docker exec aztec-dev bash -c "aztec codegen /work/contract/target --outdir /work/web/src/artifacts"
```

---

## Privacy guarantees (demo scope)

- Note amounts and recipients are encrypted for the recipient's key — the employer cannot read back what they issued
- Token balances are private — no on-chain observer can see employee balances
- The preference flag and change counter **are public** (stored in `PublicMutable`) — this is intentional so the payroll contract can enforce the preference in private functions via enqueued public assertions
- The Aztec node operator can see nullifiers (which notes were consumed) but not the amounts or identities behind them
