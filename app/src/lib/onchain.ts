// 链上交互核心工具：从IDL动态加载Program ID，并提供PDA计算、Provider与Program工厂函数
import { AnchorProvider, BN, Program, web3 } from '@coral-xyz/anchor';
import { PublicKey } from '@solana/web3.js';
import idl from '../../../target/idl/world_relay_monopoly.json';
import type { WorldRelayMonopoly } from '../../../target/types/world_relay_monopoly';

const programIdl = idl as WorldRelayMonopoly & { address: string };

// 从IDL中动态读取的程序ID（若IDL未更新可能与链上实际地址不一致）
export const PROGRAM_ID = new PublicKey(programIdl.address);

// 各账户类型的Anchor discriminator前8字节，用于手动解析账户数据时匹配类型
export const ACC = {
  globalState: Uint8Array.from([163, 46, 74, 168, 216, 123, 133, 98]),
  gameRoom: Uint8Array.from([201, 210, 56, 115, 19, 56, 27, 69]),
  city: Uint8Array.from([3, 204, 223, 157, 129, 30, 45, 230]),
  player: Uint8Array.from([205, 222, 112, 7, 165, 155, 206, 218]),
};

const encoder = new TextEncoder();

// 兼容Solana钱包适配器的最小钱包接口
export type AnchorWalletLike = {
  publicKey: PublicKey;
  signTransaction: <T extends web3.Transaction | web3.VersionedTransaction>(tx: T) => Promise<T>;
  signAllTransactions: <T extends web3.Transaction | web3.VersionedTransaction>(txs: T[]) => Promise<T[]>;
};

// 创建Anchor Provider，使用confirmed级别提交
export function createProvider(connection: web3.Connection, wallet: AnchorWalletLike) {
  return new AnchorProvider(connection, wallet, {
    commitment: 'confirmed',
    preflightCommitment: 'confirmed',
  });
}

// 基于Provider和IDL创建已类型化的Program实例
export function createProgram(provider: AnchorProvider) {
  return new Program<WorldRelayMonopoly>(programIdl, provider);
}

// 将无符号32位整数编码为小端序4字节Uint8Array
function encodeU32(value: number) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value, true);
  return bytes;
}

// PDA（程序派生地址）计算工具：根据种子和程序ID生成确定性地址
export const pda = {
  globalState: () => PublicKey.findProgramAddressSync([encoder.encode('global-state')], PROGRAM_ID),
  room: (roomId: number) =>
    PublicKey.findProgramAddressSync([encoder.encode('room'), encodeU32(roomId)], PROGRAM_ID),
  city: (cityId: number) =>
    PublicKey.findProgramAddressSync([encoder.encode('city'), encodeU32(cityId)], PROGRAM_ID),
  player: (wallet: PublicKey) =>
    PublicKey.findProgramAddressSync([encoder.encode('player'), wallet.toBytes()], PROGRAM_ID),
};

// 判断账户数据的前8字节是否与指定discriminator匹配
export function matchesDiscriminator(data: Uint8Array, discriminator: Uint8Array) {
  return discriminator.every((byte, index) => data[index] === byte);
}

// 将bigint/number/string转换为Anchor BN类型
export function toBn(value: bigint | number | string) {
  return new BN(value.toString());
}

// 将0/1转换为Anchor枚举对象：0=Points(点数支付)，1=Sol(SOL支付)
export function paymentKindVariant(kind: 0 | 1) {
  return kind === 0 ? { points: {} } : { sol: {} };
}
