import type { BoardCell, CityMeta, SpecialCell } from './types';

export const BOARD_SIZE = 100;
export const CITY_COUNT = 50;
export const EVENT_TILE_COUNT = 15;
export const PLAIN_TILE_COUNT = 34;
export const START_TILE_INDEX = 0;
export const START_BONUS_POINTS = 10;
export const ENTRY_TICKET_SOL = 0.03;
export const SEASON_SECONDS = 5 * 24 * 60 * 60;
export const MAX_DESCRIPTION_BYTES = 100;

export const EVENT_TILE_INDICES = new Set<number>([
  7, 13, 19, 25, 31, 37, 43, 49, 55, 61, 67, 73, 79, 85, 93,
]);

export const START_TILE = {
  index: START_TILE_INDEX,
  title: 'Launch Gate',
  subtitle: 'Akita pacing before takeoff',
} as const;

export const worldCities: CityMeta[] = [
  { rank: 1, name: 'Tokyo', country: 'Japan' },
  { rank: 2, name: 'Delhi', country: 'India' },
  { rank: 3, name: 'Shanghai', country: 'China' },
  { rank: 4, name: 'Dhaka', country: 'Bangladesh' },
  { rank: 5, name: 'Sao Paulo', country: 'Brazil' },
  { rank: 6, name: 'Mexico City', country: 'Mexico' },
  { rank: 7, name: 'Cairo', country: 'Egypt' },
  { rank: 8, name: 'Beijing', country: 'China' },
  { rank: 9, name: 'Mumbai', country: 'India' },
  { rank: 10, name: 'Osaka', country: 'Japan' },
  { rank: 11, name: 'Chongqing', country: 'China' },
  { rank: 12, name: 'Karachi', country: 'Pakistan' },
  { rank: 13, name: 'Kinshasa', country: 'DR Congo' },
  { rank: 14, name: 'Lagos', country: 'Nigeria' },
  { rank: 15, name: 'Istanbul', country: 'Turkey' },
  { rank: 16, name: 'Buenos Aires', country: 'Argentina' },
  { rank: 17, name: 'Kolkata', country: 'India' },
  { rank: 18, name: 'Manila', country: 'Philippines' },
  { rank: 19, name: 'Guangzhou', country: 'China' },
  { rank: 20, name: 'Rio de Janeiro', country: 'Brazil' },
  { rank: 21, name: 'Lahore', country: 'Pakistan' },
  { rank: 22, name: 'Bangalore', country: 'India' },
  { rank: 23, name: 'Shenzhen', country: 'China' },
  { rank: 24, name: 'Moscow', country: 'Russia' },
  { rank: 25, name: 'Chennai', country: 'India' },
  { rank: 26, name: 'Bogota', country: 'Colombia' },
  { rank: 27, name: 'Paris', country: 'France' },
  { rank: 28, name: 'Jakarta', country: 'Indonesia' },
  { rank: 29, name: 'Lima', country: 'Peru' },
  { rank: 30, name: 'Bangkok', country: 'Thailand' },
  { rank: 31, name: 'Hyderabad', country: 'India' },
  { rank: 32, name: 'Seoul', country: 'South Korea' },
  { rank: 33, name: 'Nagoya', country: 'Japan' },
  { rank: 34, name: 'London', country: 'United Kingdom' },
  { rank: 35, name: 'Tehran', country: 'Iran' },
  { rank: 36, name: 'Chicago', country: 'United States' },
  { rank: 37, name: 'Chengdu', country: 'China' },
  { rank: 38, name: 'Nanjing', country: 'China' },
  { rank: 39, name: 'Wuhan', country: 'China' },
  { rank: 40, name: 'Ho Chi Minh City', country: 'Vietnam' },
  { rank: 41, name: 'Luanda', country: 'Angola' },
  { rank: 42, name: 'Ahmedabad', country: 'India' },
  { rank: 43, name: 'Kuala Lumpur', country: 'Malaysia' },
  { rank: 44, name: 'Hong Kong', country: 'China' },
  { rank: 45, name: 'Dongguan', country: 'China' },
  { rank: 46, name: 'Hangzhou', country: 'China' },
  { rank: 47, name: 'Foshan', country: 'China' },
  { rank: 48, name: 'Shenyang', country: 'China' },
  { rank: 49, name: 'Riyadh', country: 'Saudi Arabia' },
  { rank: 50, name: 'Baghdad', country: 'Iraq' },
];

export const specialCells: SpecialCell[] = [
  { id: 0, title: 'Lucky Souvenir', subtitle: 'Star draw: +80 points', kind: 'reward' },
  { id: 1, title: 'Lost Luggage', subtitle: 'Star draw: -60 points', kind: 'penalty' },
  { id: 2, title: 'Mileage Windfall', subtitle: 'Star draw: +120 points', kind: 'bonus' },
  { id: 3, title: 'Passport Expired', subtitle: 'Star draw: -90 points', kind: 'fine' },
  { id: 4, title: 'Travel Vlog Hit', subtitle: 'Star draw: +70 points', kind: 'reward' },
  { id: 5, title: 'Jet Lag Crash', subtitle: 'Star draw: -45 points', kind: 'penalty' },
  { id: 6, title: 'Street Food Jackpot', subtitle: 'Star draw: +100 points', kind: 'bonus' },
  { id: 7, title: 'Taxi Scam', subtitle: 'Star draw: -75 points', kind: 'fine' },
  { id: 8, title: 'Aurora Night', subtitle: 'Star draw: +60 points', kind: 'reward' },
  { id: 9, title: 'Museum Queue', subtitle: 'Star draw: -30 points', kind: 'penalty' },
  { id: 10, title: 'Festival Stamp', subtitle: 'Star draw: +110 points', kind: 'bonus' },
  { id: 11, title: 'Heatwave Walk', subtitle: 'Star draw: -50 points', kind: 'fine' },
  { id: 12, title: 'Temple Fortune', subtitle: 'Star draw: +90 points', kind: 'reward' },
  { id: 13, title: 'Crowded Metro', subtitle: 'Star draw: -40 points', kind: 'penalty' },
  { id: 14, title: 'Harbor Fireworks', subtitle: 'Star draw: +130 points', kind: 'bonus' },
];

const plainTitles = [
  'Open Boulevard',
  'Cloud Avenue',
  'Relay Lane',
  'Sunny Crosswalk',
  'Ticket Plaza',
  'Map Turn',
  'Transit Stop',
  'Clover Corner',
  'Windy Causeway',
  'Neon Sidewalk',
  'Ribbon Street',
  'Comet Lane',
  'Puzzle Walk',
  'Bubble Pier',
  'Wish Road',
  'Spark Steps',
  'Compass Path',
  'Candy Terrace',
  'Lucky Block',
  'Moonlit Path',
  'Parade Turn',
  'Story Avenue',
  'Golden Walk',
  'Postcard Bend',
  'Skylight Lane',
  'Carousel Road',
  'Drift Plaza',
  'Mosaic Way',
  'Ribbon Gate',
  'Harbor Steps',
  'Garden Curve',
  'Festival Lane',
  'Dream Ramp',
  'Sunset Walk',
];

export const plainCells = plainTitles.map((title, index) => ({
  id: index,
  title,
  subtitle: 'No event. Just keep walking.',
}));

export type BoardLayout = {
  cells: BoardCell[];
  cityIndexByBoardIndex: number[];
  eventIndexByBoardIndex: number[];
  plainIndexByBoardIndex: number[];
  boardIndexByCityId: number[];
};

function seedToU32(seed: number | bigint) {
  const value = Number(seed) >>> 0;
  return value === 0 ? 0x9e3779b9 : value;
}

function makeRng(seed: number | bigint) {
  let state = seedToU32(seed);
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state >>>= 0;
    state ^= state << 5;
    state >>>= 0;
    return state;
  };
}

function shuffleWithSeed<T>(items: readonly T[], seed: number | bigint) {
  const next = [...items];
  const rng = makeRng(seed);
  for (let index = next.length - 1; index > 0; index -= 1) {
    const randomIndex = rng() % (index + 1);
    [next[index], next[randomIndex]] = [next[randomIndex], next[index]];
  }
  return next;
}

export function buildBoardLayout(seed: number | bigint = 0): BoardLayout {
  const openIndices = Array.from({ length: BOARD_SIZE - 1 }, (_, index) => index + 1);
  const shuffledSlots = shuffleWithSeed(openIndices, seed);
  const citySlots = shuffledSlots.slice(0, CITY_COUNT);
  const eventSlots = shuffledSlots.slice(CITY_COUNT, CITY_COUNT + EVENT_TILE_COUNT);
  const plainSlots = shuffledSlots.slice(CITY_COUNT + EVENT_TILE_COUNT);

  const cityIds = shuffleWithSeed(Array.from({ length: CITY_COUNT }, (_, index) => index), seedToU32(seed) + 11);
  const eventIds = shuffleWithSeed(Array.from({ length: EVENT_TILE_COUNT }, (_, index) => index), seedToU32(seed) + 23);
  const plainIds = shuffleWithSeed(Array.from({ length: PLAIN_TILE_COUNT }, (_, index) => index), seedToU32(seed) + 37);

  const cityIndexByBoardIndex = Array(BOARD_SIZE).fill(-1);
  const eventIndexByBoardIndex = Array(BOARD_SIZE).fill(-1);
  const plainIndexByBoardIndex = Array(BOARD_SIZE).fill(-1);
  const boardIndexByCityId = Array(CITY_COUNT).fill(-1);

  const cells: BoardCell[] = Array.from({ length: BOARD_SIZE }, (_, index) => ({
    index,
    type: 'plain' as const,
    plainIndex: 0,
    title: plainCells[0].title,
    subtitle: plainCells[0].subtitle,
  }));

  cells[START_TILE_INDEX] = {
    index: START_TILE_INDEX,
    type: 'start',
    title: START_TILE.title,
    subtitle: START_TILE.subtitle,
  };

  citySlots.forEach((boardIndex, slot) => {
    const cityId = cityIds[slot];
    cityIndexByBoardIndex[boardIndex] = cityId;
    boardIndexByCityId[cityId] = boardIndex;
    cells[boardIndex] = {
      index: boardIndex,
      type: 'city',
      cityIndex: cityId,
      city: worldCities[cityId],
    };
  });

  eventSlots.forEach((boardIndex, slot) => {
    const eventId = eventIds[slot];
    eventIndexByBoardIndex[boardIndex] = eventId;
    cells[boardIndex] = {
      index: boardIndex,
      type: 'event',
      eventIndex: eventId,
      event: specialCells[eventId],
    };
  });

  plainSlots.forEach((boardIndex, slot) => {
    const plainId = plainIds[slot];
    plainIndexByBoardIndex[boardIndex] = plainId;
    cells[boardIndex] = {
      index: boardIndex,
      type: 'plain',
      plainIndex: plainId,
      title: plainCells[plainId].title,
      subtitle: plainCells[plainId].subtitle,
    };
  });

  return {
    cells,
    cityIndexByBoardIndex,
    eventIndexByBoardIndex,
    plainIndexByBoardIndex,
    boardIndexByCityId,
  };
}

export function cityIdFromBoardIndex(boardIndex: number, seed: number | bigint = 0) {
  return buildBoardLayout(seed).cityIndexByBoardIndex[boardIndex] ?? -1;
}

export function boardIndexFromCityId(cityId: number, seed: number | bigint = 0) {
  return buildBoardLayout(seed).boardIndexByCityId[cityId] ?? -1;
}

export function isEventTile(boardIndex: number, seed: number | bigint = 0) {
  return buildBoardLayout(seed).eventIndexByBoardIndex[boardIndex] >= 0;
}

export function isStartTile(boardIndex: number) {
  return boardIndex === START_TILE_INDEX;
}

export function isCityTile(boardIndex: number, seed: number | bigint = 0) {
  return buildBoardLayout(seed).cityIndexByBoardIndex[boardIndex] >= 0;
}

export function eventIndexFromBoardIndex(boardIndex: number, seed: number | bigint = 0) {
  return buildBoardLayout(seed).eventIndexByBoardIndex[boardIndex] ?? -1;
}

export const boardCells: BoardCell[] = buildBoardLayout(20260507).cells;
