import { worldCities } from '../lib/constants';
import type { City } from '../lib/types';

type Props = {
  currentIndex: number;
  cities: City[];
  onCityClick: (city: City) => void;
};

export function WheelMap({ currentIndex, cities, onCityClick }: Props) {
  const purchasePrice = 120n;

  return (
    <div className="wheel-map">
      {worldCities.map((meta, index) => {
        const city = cities[index];
        const active = index * 2 === currentIndex;
        const hasOwner = city?.owner && city.owner !== '11111111111111111111111111111111';
        const tooltip = hasOwner
          ? `Owner: ${city.owner}\nRent: ${city.rentPrice.toString()} pts\nBase Rent: ${city.baseRentPrice.toString()} pts\nHouse Lv: ${city.houseLevel}\nIntro: ${city.description || 'No city intro yet'}`
          : `Buy Price: ${purchasePrice.toString()} pts\nBase Rent: ${city.baseRentPrice.toString()} pts`;
        return (
          <button
            key={meta.name}
            className={[
              'wheel-tile',
              active ? 'active' : '',
            ].join(' ')}
            onClick={() => city && onCityClick(city)}
            data-tooltip={tooltip}
          >
            {hasOwner ? (
              <span className="tile-avatar" aria-hidden>
                {city.owner.slice(0, 2).toUpperCase()}
              </span>
            ) : null}
            <span className="tile-index">{index + 1}</span>
            <span className="tile-label">{meta.name}</span>
            <span className="tile-sub">{meta.country}</span>
            <span className="tile-owner">{hasOwner ? city.owner.slice(0, 6) : 'open'}</span>
          </button>
        );
      })}
    </div>
  );
}
