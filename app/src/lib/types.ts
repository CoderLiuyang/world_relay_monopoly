export type GlobalState = {
  authority: string;
  totalRooms: number;
  leaderPubkey: string;
  leaderPoints: bigint;
  globalLeaderboardSummary: string;
  seasonId: bigint;
  bump: number;
};

export type GameRoom = {
  roomId: number;
  currentLocationIndex: number;
  playerCount: number;
  startTime: bigint;
  endTime: bigint;
  prizePool: bigint;
  bump: number;
};

export type City = {
  cityId: number;
  owner: string;
  rentPrice: bigint;
  baseRentPrice: bigint;
  houseLevel: number;
  description: string;
  bump: number;
  ownerPlayer?: Player | null;
};

export type Player = {
  authority: string;
  points: bigint;
  roomId: number;
  lastMoveTimestamp: bigint;
  seasonId: bigint;
  hasPurchased: boolean;
  bump: number;
};

export type LeaderboardRow = {
  roomId: number;
  player: string;
  points: bigint;
};

export type ActiveRoomRow = {
  roomId: number;
  playerCount: number;
  prizePool: bigint;
  currentLocationIndex: number;
};

export type CityMeta = {
  rank: number;
  name: string;
  country: string;
};

export type SpecialCellKind =
  | 'reward'
  | 'penalty'
  | 'skip'
  | 'reroll'
  | 'fine'
  | 'bonus';

export type SpecialCell = {
  id: number;
  title: string;
  subtitle: string;
  kind: SpecialCellKind;
};

export type BoardCell =
  | {
      index: number;
      type: 'start';
      title: string;
      subtitle: string;
    }
  | {
      index: number;
      type: 'city';
      cityIndex: number;
      city: CityMeta;
    }
  | {
      index: number;
      type: 'plain';
      plainIndex: number;
      title: string;
      subtitle: string;
    }
  | {
      index: number;
      type: 'event';
      eventIndex: number;
      event: SpecialCell;
    };

export type WalletContext = {
  walletAddress: string;
  roomId: number;
  points: bigint;
};

export type MarketForm = {
  rentPrice: bigint;
  description: string;
  paymentKind: 0 | 1;
  seller?: string | null;
};
