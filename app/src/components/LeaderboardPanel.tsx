import type { ActiveRoomRow, LeaderboardRow } from '../lib/types';

function truncateMiddle(value: string, leading = 4, trailing = 4) {
  if (value.length <= leading + trailing + 1) return value;
  return `${value.slice(0, leading)}...${value.slice(-trailing)}`;
}

type Props = {
  rows: LeaderboardRow[];
  activeRooms: ActiveRoomRow[];
  countdown: string;
  playerPoints: string;
  connectedLabel: string;
  leaderSummary: string | null;
};

export function LeaderboardPanel({
  rows,
  activeRooms,
  countdown,
  playerPoints,
  connectedLabel,
  leaderSummary,
}: Props) {
  return (
    <section className="flex h-full flex-col overflow-hidden rounded-[34px] border border-white/70 bg-white/35 p-5 shadow-[0_30px_80px_rgba(26,73,148,0.14)] backdrop-blur-3xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.32em] text-cyan-700">Glass Panel</p>
          <h2 className="mt-2 text-3xl font-black tracking-[-0.05em] text-slate-900">
            Global Leaderboard
          </h2>
        </div>
        <span className="rounded-full bg-white/75 px-3 py-1 text-[10px] font-black uppercase tracking-[0.24em] text-slate-600 shadow-[0_10px_20px_rgba(13,38,76,0.08)]">
          Live
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <div className="rounded-[24px] border border-white/70 bg-white/78 p-4 shadow-[0_14px_28px_rgba(13,38,76,0.08)]">
          <p className="text-[11px] font-black uppercase tracking-[0.26em] text-slate-500">Wallet</p>
          <strong className="mt-2 block break-words text-lg font-black leading-6 text-slate-900">
            {connectedLabel}
          </strong>
        </div>
        <div className="rounded-[24px] border border-white/70 bg-white/78 p-4 shadow-[0_14px_28px_rgba(13,38,76,0.08)]">
          <p className="text-[11px] font-black uppercase tracking-[0.26em] text-slate-500">Your Points</p>
          <strong className="mt-2 block text-lg font-black text-slate-900">{playerPoints}</strong>
        </div>
        <div className="rounded-[24px] border border-white/70 bg-white/78 p-4 shadow-[0_14px_28px_rgba(13,38,76,0.08)]">
          <p className="text-[11px] font-black uppercase tracking-[0.26em] text-slate-500">Season Ends</p>
          <strong className="mt-2 block text-lg font-black text-slate-900">{countdown}</strong>
        </div>
      </div>

      <div className="mt-5 rounded-[24px] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(219,248,255,0.82))] p-4 shadow-[0_14px_28px_rgba(13,38,76,0.08)]">
        <p className="text-[11px] font-black uppercase tracking-[0.26em] text-cyan-700">Broadcast</p>
        <p className="mt-2 break-words text-sm font-semibold leading-6 text-slate-700">
          {leaderSummary ?? 'Waiting for leaderboard events to land on-chain.'}
        </p>
      </div>

      <div className="mt-5 min-h-0 flex-1 overflow-hidden">
        <div className="glass-scroll h-full space-y-3 overflow-y-auto pr-1">
          {rows.length ? (
            rows.map((row, index) => (
              <article
                key={`${row.player}-${index}`}
                className="rounded-[24px] border border-white/70 bg-white/76 p-4 shadow-[0_14px_28px_rgba(13,38,76,0.08)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-full bg-[linear-gradient(135deg,#ffd968,#ff8a63)] px-3 py-1 text-[10px] font-black uppercase tracking-[0.24em] text-orange-950">
                    #{index + 1}
                  </span>
                  <strong className="text-lg font-black tracking-[-0.04em] text-slate-900">
                    {row.points.toString()}
                  </strong>
                </div>
                <p className="mt-3 text-sm font-bold text-slate-800">
                  {truncateMiddle(row.player, 6, 5)}
                </p>
                <p className="mt-1 text-xs font-black uppercase tracking-[0.22em] text-slate-500">
                  room {row.roomId}
                </p>
              </article>
            ))
          ) : (
            <div className="rounded-[24px] border border-dashed border-white/80 bg-white/60 p-5 text-sm font-semibold leading-6 text-slate-600">
              No ranked wallets yet. Initialize the season or buy the first ticket to populate the board.
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 rounded-[24px] border border-white/70 bg-white/70 p-4 shadow-[0_14px_28px_rgba(13,38,76,0.08)]">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-black uppercase tracking-[0.26em] text-slate-500">Active Rooms</p>
          <span className="text-xs font-black uppercase tracking-[0.22em] text-slate-500">
            {activeRooms.length}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {activeRooms.length ? (
            activeRooms.map((room) => (
              <span
                key={room.roomId}
                className="rounded-full bg-[linear-gradient(135deg,#d7ff7a,#7be37b)] px-3 py-2 text-[11px] font-black uppercase tracking-[0.18em] text-lime-950"
              >
                room {room.roomId} · {room.playerCount}
              </span>
            ))
          ) : (
            <span className="rounded-full bg-white/85 px-3 py-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
              no rooms yet
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
