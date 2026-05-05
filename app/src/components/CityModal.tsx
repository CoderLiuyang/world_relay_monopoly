import type { City } from '../lib/types';

type Props = {
  city: City | null;
  value: string;
  rentPrice: string;
  paymentKind: 0 | 1;
  onClose: () => void;
  onChange: (description: string) => void;
  onRentPriceChange: (value: string) => void;
  onPaymentKindChange: (value: 0 | 1) => void;
  onSubmit: () => void;
  submitting: boolean;
  canEditDescription: boolean;
};

export function CityModal({
  city,
  value,
  rentPrice,
  paymentKind,
  onClose,
  onChange,
  onRentPriceChange,
  onPaymentKindChange,
  onSubmit,
  submitting,
  canEditDescription,
}: Props) {
  if (!city) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h3>City #{city.cityId + 1}</h3>
        <p className="city-owner">Owner: {city.owner || 'Unowned'}</p>
        <p className="city-desc">{city.description}</p>

        <label className="field-label">
          <span>Rent Price</span>
          <input
            type="number"
            min="0"
            value={rentPrice}
            onChange={(e) => onRentPriceChange(e.target.value)}
          />
        </label>

        <label className="field-label">
          <span>Payment Type</span>
          <select
            value={paymentKind}
            onChange={(e) => onPaymentKindChange(Number(e.target.value) as 0 | 1)}
          >
            <option value={0}>Points</option>
            <option value={1}>SOL</option>
          </select>
        </label>

        <label className="field-label">
          <span>Custom Description</span>
          <textarea
            maxLength={100}
            placeholder="Write custom description..."
            value={value}
            disabled={!canEditDescription}
            onChange={(e) => onChange(e.target.value)}
          />
        </label>

        <div className="modal-actions">
          <button onClick={onClose} disabled={submitting}>
            Close
          </button>
          <button onClick={onSubmit} disabled={submitting}>
            {submitting ? 'Submitting...' : city.owner ? 'Trade / Update City' : 'Mint City'}
          </button>
        </div>
      </div>
    </div>
  );
}
