import { motion } from 'framer-motion';
import { boardCells } from '../lib/constants';
import type { City } from '../lib/types';

const EMPTY_OWNER = '11111111111111111111111111111111';

function specialTone(kind: string) {
  switch (kind) {
    case 'reward':
      return 'border-cyan-200 bg-[linear-gradient(180deg,#8df5ff,#54c7ff)] text-cyan-950';
    case 'penalty':
      return 'border-rose-200 bg-[linear-gradient(180deg,#ffafbd,#ff7b81)] text-rose-950';
    case 'skip':
      return 'border-violet-200 bg-[linear-gradient(180deg,#e2c3ff,#b08cff)] text-violet-950';
    case 'reroll':
      return 'border-lime-200 bg-[linear-gradient(180deg,#eeff9e,#9ff46b)] text-lime-950';
    case 'fine':
      return 'border-orange-200 bg-[linear-gradient(180deg,#ffd2a0,#ff9d66)] text-orange-950';
    case 'bonus':
      return 'border-fuchsia-200 bg-[linear-gradient(180deg,#ffc5f3,#ff8fdc)] text-fuchsia-950';
    default:
      return 'border-slate-200 bg-white text-slate-900';
  }
}

type Props = {
  currentIndex: number;
  cities: City[];
  playerIndex: number;
  onCityClick?: (city: City) => void;
};

export function BoardGrid({ currentIndex, cities, playerIndex, onCityClick }: Props) {
  return (
    <div className="overflow-x-auto pb-2">
      <div className="relative mx-auto min-w-[880px] max-w-[1180px]">
        <div className="grid grid-cols-10 gap-2 rounded-[34px] bg-white/35 p-2 shadow-[inset_0_2px_0_rgba(255,255,255,0.85)]">
          {boardCells.map((cell, visualIndex) => {
            const active = cell.index === currentIndex;
            const city = cell.type === 'city' ? cities[cell.cityIndex] : null;
            const owned = !!city?.owner && city.owner !== EMPTY_OWNER;
            const baseTone =
              cell.type === 'city'
                ? owned
                  ? 'border-fuchsia-200 bg-[linear-gradient(180deg,#ffb1f2,#ff77c4)] text-fuchsia-950'
                  : 'border-amber-200 bg-[linear-gradient(180deg,#ffe07d,#ffbb6b)] text-amber-950'
                : cell.type === 'event'
                  ? specialTone(cell.event.kind)
                  : cell.type === 'start'
                    ? 'border-white/80 bg-[linear-gradient(180deg,#fff1a8,#ffbf75)] text-orange-950'
                    : 'border-white/60 bg-white/75 text-slate-900';

            return (
              <motion.button
                key={`${cell.index}-${visualIndex}`}
                type="button"
                className={[
                  'board-grid-cell',
                  'relative aspect-square overflow-hidden rounded-[22px] border-2 p-2 text-left shadow-[0_12px_20px_rgba(24,31,70,0.12)]',
                  baseTone,
                  active ? 'ring-4 ring-white ring-offset-2 ring-offset-orange-300' : '',
                  cell.type === 'city' ? 'cursor-pointer' : 'cursor-default',
                ].join(' ')}
                initial={{ scale: 0, opacity: 0, rotate: -8 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                transition={{ delay: visualIndex * 0.004, type: 'spring', stiffness: 220, damping: 18 }}
                onClick={() => {
                  if (cell.type === 'city' && city && onCityClick) {
                    onCityClick(city);
                  }
                }}
              >
                <div className="relative z-10 flex h-full flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-[0.16em] text-slate-900">
                      {cell.type === 'city' ? 'City' : cell.type === 'event' ? 'Star' : cell.type === 'start' ? 'Start' : 'Plain'}
                    </span>
                    <span className="text-[10px] font-black opacity-70">{String(cell.index + 1).padStart(2, '0')}</span>
                  </div>

                  <div className="mt-auto pr-1">
                    <p className="min-h-[2.2rem] text-[11px] font-black leading-tight sm:text-xs">
                      {cell.type === 'city' ? cell.city.name : cell.type === 'event' ? cell.event.title : cell.type === 'start' ? cell.title : cell.title}
                    </p>
                    <p className="mt-1 text-[10px] font-semibold leading-tight opacity-80">
                      {cell.type === 'city'
                        ? city?.owner && city.owner !== EMPTY_OWNER
                          ? `Rent ${city.rentPrice.toString()} pts`
                          : 'Open city'
                        : cell.type === 'event'
                          ? cell.event.subtitle
                          : cell.type === 'start'
                            ? cell.subtitle
                            : cell.subtitle}
                    </p>
                  </div>

                  {cell.type === 'city' && owned && city ? (
                    <span className="mt-2 inline-flex w-fit rounded-full bg-white/72 px-2 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-slate-900">
                      {city.houseLevel > 0 ? `Lv ${city.houseLevel}` : 'Owned'}
                    </span>
                  ) : null}

                  {cell.type === 'event' ? (
                    <span className="event-star absolute right-2 top-2 text-lg">★</span>
                  ) : null}

                  {cell.type === 'start' ? (
                    <span className="launch-rider absolute bottom-2 right-2 text-xl">🐶</span>
                  ) : null}

                  {active ? (
                    <span className="absolute inset-x-2 bottom-2 rounded-full bg-white/88 px-2 py-1 text-center text-[10px] font-black uppercase tracking-[0.16em] text-fuchsia-700">
                      {cell.type === 'start' ? 'Launch here' : 'Relay here'}
                    </span>
                  ) : null}

                  {playerIndex === cell.index ? (
                    <span className="player-token absolute left-2 top-7 text-2xl">🧍</span>
                  ) : null}
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
