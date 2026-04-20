import type { NextConfig } from 'next';

const config: NextConfig = {
  // Keep all Aztec packages and native modules out of the webpack bundle.
  // @aztec/bb.js spawns worker threads with dynamic paths that webpack mangles.
  serverExternalPackages: [
    'lmdb',
    'classic-level',
    'leveldown',
    '@aztec/accounts',
    '@aztec/aztec.js',
    '@aztec/bb-prover',
    '@aztec/bb.js',
    '@aztec/blob-lib',
    '@aztec/builder',
    '@aztec/constants',
    '@aztec/entrypoints',
    '@aztec/ethereum',
    '@aztec/foundation',
    '@aztec/key-store',
    '@aztec/kv-store',
    '@aztec/merkle-tree',
    '@aztec/native',
    '@aztec/noir-acvm_js',
    '@aztec/noir-noir_codegen',
    '@aztec/noir-noirc_abi',
    '@aztec/noir-protocol-circuits-types',
    '@aztec/noir-types',
    '@aztec/protocol-contracts',
    '@aztec/pxe',
    '@aztec/simulator',
    '@aztec/stdlib',
    '@aztec/telemetry-client',
    '@aztec/validator-ha-signer',
    '@aztec/wallet-sdk',
    '@aztec/wallets',
    '@aztec/world-state',
    '@aztec/noir-contracts.js',
  ],
};

export default config;
