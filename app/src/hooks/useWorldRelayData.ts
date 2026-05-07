import { useEffect, useMemo, useState } from 'react';
import { PublicKey } from '@solana/web3.js';
import type { Program } from '@coral-xyz/anchor';
import type { ActiveRoomRow, City, GameRoom, GlobalState, LeaderboardRow, Player } from '../lib/types';
import { pda } from '../lib/onchain';
import type { WorldRelayMonopoly } from '../../../target/types/world_relay_monopoly';

type Data = {
  walletRoomId: number | null;
  globalState: GlobalState | null;
  room: GameRoom | null;
  player: Player | null;
  cities: City[];
  leaderboard: LeaderboardRow[];
  activeRooms: ActiveRoomRow[];
  loading: boolean;
  error: string | null;
};

const emptyCities: City[] = Array.from({ length: 50 }, (_, index) => ({
  cityId: index,
  owner: '',
  rentPrice: 0n,
  baseRentPrice: 0n,
  houseLevel: 0,
  description: `Open city slot #${index + 1}`,
  bump: 0,
  ownerPlayer: null,
}));

function normalizePlayer(raw: any): Player {
  const hasPurchased =
    typeof raw.hasPurchased === 'boolean'
      ? raw.hasPurchased
      : raw.authority?.toBase58?.() !== '11111111111111111111111111111111';
  return {
    authority: raw.authority.toBase58(),
    points: BigInt(raw.points.toString()),
    roomId: raw.roomId,
    lastMoveTimestamp: BigInt(raw.lastMoveTimestamp.toString()),
    seasonId: BigInt(raw.seasonId?.toString?.() ?? '1'),
    hasPurchased,
    bump: raw.bump,
  };
}

function normalizeRoom(raw: any): GameRoom {
  return {
    roomId: raw.roomId,
    currentLocationIndex: raw.currentLocationIndex,
    playerCount: raw.playerCount,
    startTime: BigInt(raw.startTime.toString()),
    endTime: BigInt(raw.endTime.toString()),
    prizePool: BigInt(raw.prizePool.toString()),
    bump: raw.bump,
  };
}

function normalizeGlobalState(raw: any): GlobalState {
  return {
    authority: raw.authority.toBase58(),
    totalRooms: raw.totalRooms,
    leaderPubkey: raw.leaderPubkey.toBase58(),
    leaderPoints: BigInt(raw.leaderPoints.toString()),
    globalLeaderboardSummary: raw.globalLeaderboardSummary,
    seasonId: BigInt(raw.seasonId?.toString?.() ?? '1'),
    bump: raw.bump,
  };
}

function normalizeCity(raw: any): City {
  return {
    cityId: raw.cityId,
    owner: raw.owner.toBase58(),
    rentPrice: BigInt(raw.rentPrice.toString()),
    baseRentPrice: BigInt(raw.baseRentPrice.toString()),
    houseLevel: raw.houseLevel,
    description: raw.description,
    bump: raw.bump,
    ownerPlayer: null,
  };
}

export function useWorldRelayData(
  program: Program<WorldRelayMonopoly> | null,
  walletAddress?: PublicKey | null,
) {
  const [nonce, setNonce] = useState(0);
  const [data, setData] = useState<Data>({
    walletRoomId: null,
    globalState: null,
    room: null,
    player: null,
    cities: emptyCities,
    leaderboard: [],
    activeRooms: [],
    loading: false,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!program) {
        setData((prev) => ({
          ...prev,
          walletRoomId: null,
          globalState: null,
          room: null,
          player: null,
          leaderboard: [],
          activeRooms: [],
          cities: emptyCities,
        }));
        return;
      }

      setData((prev) => ({ ...prev, loading: true, error: null }));

      try {
        const accounts = program.account as Record<string, any>;
        const [globalStateKey] = pda.globalState();
        const [playerKey] = walletAddress ? pda.player(walletAddress) : [null];

        const [globalRaw, playerRaw, allPlayers, allCities, allRooms] = await Promise.all([
          accounts.globalState.fetchNullable(globalStateKey),
          playerKey ? accounts.player.fetchNullable(playerKey) : Promise.resolve(null),
          accounts.player.all(),
          accounts.city.all(),
          accounts.gameRoom.all(),
        ]);

        const globalState = globalRaw ? normalizeGlobalState(globalRaw) : null;
        const player = playerRaw ? normalizePlayer(playerRaw) : null;
        const roomId = player?.roomId ?? 0;
        const [roomKey] = pda.room(roomId);
        const roomRaw = await accounts.gameRoom.fetchNullable(roomKey);
        const room = roomRaw ? normalizeRoom(roomRaw) : null;

        const playerByAuthority = new Map<string, Player>();
        const leaderboard = allPlayers
          .map(({ account }: any) => normalizePlayer(account))
          .map((entry: Player) => {
            playerByAuthority.set(entry.authority, entry);
            return {
              roomId: entry.roomId,
              player: entry.authority,
              points: entry.points,
            };
          })
          .sort((a: LeaderboardRow, b: LeaderboardRow) => Number(b.points - a.points))
          .slice(0, 10);

        const cities = [...emptyCities];
        const activeRooms = (allRooms as any[])
          .map(({ account }) => normalizeRoom(account))
          .filter((entry) => entry.playerCount > 0)
          .map((entry) => ({
            roomId: entry.roomId,
            playerCount: entry.playerCount,
            prizePool: entry.prizePool,
            currentLocationIndex: entry.currentLocationIndex,
          }))
          .sort((a, b) => a.roomId - b.roomId);

        for (const { account } of allCities as any[]) {
          const city = normalizeCity(account);
          if (city.cityId >= 0 && city.cityId < cities.length) {
            city.ownerPlayer = playerByAuthority.get(city.owner) ?? null;
            cities[city.cityId] = city;
          }
        }

        if (!cancelled) {
          setData({
            walletRoomId: player?.roomId ?? null,
            globalState,
            room,
            player,
            cities,
            leaderboard,
            activeRooms,
            loading: false,
            error: null,
          });
        }
      } catch (error) {
        if (!cancelled) {
          setData((prev) => ({
            ...prev,
            loading: false,
            error: error instanceof Error ? error.message : 'Failed to load chain state',
          }));
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [program, walletAddress, nonce]);

  return useMemo(
    () => ({
      ...data,
      reload: () => setNonce((value) => value + 1),
    }),
    [data],
  );
}
