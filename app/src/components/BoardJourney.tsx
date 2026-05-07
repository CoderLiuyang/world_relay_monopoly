import { boardCells } from '../lib/constants';
import type { BoardCell, City } from '../lib/types';

type Props = {
  currentIndex: number;
  cities: City[];
  lastRoll: number | null;
  onClose: () => void;
  canBuildHouse: boolean;
  onBuildHouse: () => void;
  building: boolean;
};

function renderCellLabel(cell: BoardCell) {
  if (cell.type === 'city') {
    return cell.city.name;
  }
  if (cell.type === 'event') {
    return cell.event.title;
  }
  return cell.title;
}

function renderCellSub(cell: BoardCell) {
  if (cell.type === 'city') {
    return cell.city.country;
  }
  if (cell.type === 'event') {
    return cell.event.subtitle;
  }
  return cell.subtitle;
}

export function BoardJourney({
  currentIndex,
  cities,
  lastRoll,
  onClose,
  canBuildHouse,
  onBuildHouse,
  building,
}: Props) {
  const radius = 42;
  return (
    <section className="journey-screen">
      <div className="journey-header">
        <div>
          <span className="badge">Travel Route</span>
          <h2>Full World Ring</h2>
          <p>{lastRoll ? `You rolled a ${lastRoll}. Your Akita guide keeps moving.` : 'Board preview mode.'}</p>
        </div>
        <button className="journey-back" onClick={onClose}>
          Back to Poster
        </button>
      </div>

      <div className="journey-orbit">
        {boardCells.map((cell) => {
          const active = cell.index === currentIndex;
          const owned =
            cell.type === 'city' &&
            cities[cell.cityIndex]?.owner &&
            cities[cell.cityIndex].owner !== '11111111111111111111111111111111';

          return (
            <article
              key={cell.index}
              className={[
                'journey-cell',
                active ? 'active' : '',
                cell.type === 'event' ? `special ${cell.event.kind}` : cell.type,
              ].join(' ')}
              style={{
                transform: `rotate(${cell.index * (360 / boardCells.length)}deg) translate(${radius}vw) rotate(${-cell.index * (360 / boardCells.length)}deg)`,
              }}
            >
              {owned ? (
                <span className="journey-owner">
                  {cities[cell.cityIndex].owner.slice(0, 2).toUpperCase()}
                </span>
              ) : null}
              <span className="journey-index">{cell.index + 1}</span>
              <strong>{renderCellLabel(cell)}</strong>
              <span>{renderCellSub(cell)}</span>
            </article>
          );
        })}
      </div>
      {canBuildHouse ? (
        <div className="journey-upgrade">
          <button className="roll-button claim" disabled={building} onClick={onBuildHouse}>
            {building ? 'Upgrading...' : 'Upgrade Building?'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
