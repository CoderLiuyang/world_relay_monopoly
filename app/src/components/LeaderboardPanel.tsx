import type { LeaderboardRow } from '../lib/types';

type Props = {
  rows: LeaderboardRow[];
};

export function LeaderboardPanel({ rows }: Props) {
  return (
    <section className="panel leaderboard">
      <h2>Global Leaderboard</h2>
      <ol>
        {rows.map((row, index) => (
          <li key={`${row.player}-${index}`}>
            <span>#{index + 1}</span>
            <span>{row.player} · room {row.roomId}</span>
            <strong>{row.points.toString()}</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}
