import { AnchorProvider, BN, Program, web3 } from '@coral-xyz/anchor';
import { PublicKey } from '@solana/web3.js';
import idl from '../../../target/idl/world_relay_monopoly.json';
import type { WorldRelayMonopoly } from '../../../target/types/world_relay_monopoly';

const programIdl = idl as WorldRelayMonopoly & { address: string };

export const PROGRAM_ID = new PublicKey(programIdl.address);

export const ACC = {
  globalState: Uint8Array.from([163, 46, 74, 168, 216, 123, 133, 98]),
  gameRoom: Uint8Array.from([201, 210, 56, 115, 19, 56, 27, 69]),
  city: Uint8Array.from([3, 204, 223, 157, 129, 30, 45, 230]),
  player: Uint8Array.from([205, 222, 112, 7, 165, 155, 206, 218]),
};

const encoder = new TextEncoder();

export type AnchorWalletLike = {
  publicKey: PublicKey;
  signTransaction: <T extends web3.Transaction | web3.VersionedTransaction>(tx: T) => Promise<T>;
  signAllTransactions: <T extends web3.Transaction | web3.VersionedTransaction>(txs: T[]) => Promise<T[]>;
};

export function createProvider(connection: web3.Connection, wallet: AnchorWalletLike) {
  return new AnchorProvider(connection, wallet, {
    commitment: 'confirmed',
    preflightCommitment: 'confirmed',
  });
}

export function createProgram(provider: AnchorProvider) {
  return new Program<WorldRelayMonopoly>(programIdl, provider);
}

function encodeU32(value: number) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value, true);
  return bytes;
}

export const pda = {
  globalState: () => PublicKey.findProgramAddressSync([encoder.encode('global-state')], PROGRAM_ID),
  room: (roomId: number) =>
    PublicKey.findProgramAddressSync([encoder.encode('room'), encodeU32(roomId)], PROGRAM_ID),
  city: (cityId: number) =>
    PublicKey.findProgramAddressSync([encoder.encode('city'), encodeU32(cityId)], PROGRAM_ID),
  player: (wallet: PublicKey) =>
    PublicKey.findProgramAddressSync([encoder.encode('player'), wallet.toBytes()], PROGRAM_ID),
};

export function matchesDiscriminator(data: Uint8Array, discriminator: Uint8Array) {
  return discriminator.every((byte, index) => data[index] === byte);
}

export function toBn(value: bigint | number | string) {
  return new BN(value.toString());
}

export function paymentKindVariant(kind: 0 | 1) {
  return kind === 0 ? { points: {} } : { sol: {} };
}
