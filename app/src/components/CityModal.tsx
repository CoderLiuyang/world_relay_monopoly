import { AnimatePresence, motion } from 'framer-motion';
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
  return (
    <AnimatePresence>
      {city ? (
        <motion.div
          key={city.cityId}
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-950/30 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="w-full max-w-xl rounded-[34px] border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(255,232,197,0.92))] p-6 shadow-[0_32px_80px_rgba(33,63,120,0.24)]"
            initial={{ scale: 0.92, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="inline-flex rounded-full bg-[linear-gradient(135deg,#ffd968,#ff8a63)] px-3 py-1 text-[10px] font-black uppercase tracking-[0.28em] text-orange-950">
                  City Tile
                </span>
                <h3 className="mt-3 text-3xl font-black tracking-[-0.05em] text-slate-900">
                  City #{city.cityId + 1}
                </h3>
              </div>
              <button
                type="button"
                className="rounded-full border border-white/80 bg-white/85 px-4 py-2 text-sm font-black text-slate-700 shadow-[0_10px_24px_rgba(21,58,112,0.08)]"
                onClick={onClose}
                disabled={submitting}
              >
                Close
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-[24px] bg-white/80 p-4 shadow-[0_14px_28px_rgba(13,38,76,0.08)]">
                <p className="text-[11px] font-black uppercase tracking-[0.26em] text-slate-500">Owner</p>
                <p className="mt-2 text-sm font-bold text-slate-800 break-all">{city.owner || 'Unowned'}</p>
              </div>
              <div className="rounded-[24px] bg-white/80 p-4 shadow-[0_14px_28px_rgba(13,38,76,0.08)]">
                <p className="text-[11px] font-black uppercase tracking-[0.26em] text-slate-500">House Level</p>
                <p className="mt-2 text-sm font-bold text-slate-800">{city.houseLevel}</p>
              </div>
            </div>

            <div className="mt-4 rounded-[24px] bg-white/80 p-4 shadow-[0_14px_28px_rgba(13,38,76,0.08)]">
              <p className="text-[11px] font-black uppercase tracking-[0.26em] text-slate-500">Current Description</p>
              <p className="mt-2 text-sm font-medium leading-6 text-slate-700">
                {city.description || 'No description yet.'}
              </p>
            </div>

            <div className="mt-5 grid gap-4">
              <label className="grid gap-2">
                <span className="text-[11px] font-black uppercase tracking-[0.26em] text-slate-500">Rent Price</span>
                <input
                  className="rounded-[20px] border border-white/80 bg-white/88 px-4 py-3 text-sm font-semibold text-slate-800 outline-none ring-0 transition placeholder:text-slate-400 focus:border-sky-300"
                  type="number"
                  min="0"
                  value={rentPrice}
                  onChange={(e) => onRentPriceChange(e.target.value)}
                />
              </label>

              <label className="grid gap-2">
                <span className="text-[11px] font-black uppercase tracking-[0.26em] text-slate-500">Payment Type</span>
                <select
                  className="rounded-[20px] border border-white/80 bg-white/88 px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-sky-300"
                  value={paymentKind}
                  onChange={(e) => onPaymentKindChange(Number(e.target.value) as 0 | 1)}
                >
                  <option value={0}>Points</option>
                  <option value={1}>SOL</option>
                </select>
              </label>

              <label className="grid gap-2">
                <span className="text-[11px] font-black uppercase tracking-[0.26em] text-slate-500">
                  Custom Description
                </span>
                <textarea
                  className="min-h-32 rounded-[24px] border border-white/80 bg-white/88 px-4 py-3 text-sm font-medium leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-300 disabled:cursor-not-allowed disabled:bg-slate-100"
                  maxLength={100}
                  placeholder="Write custom description..."
                  value={value}
                  disabled={!canEditDescription}
                  onChange={(e) => onChange(e.target.value)}
                />
              </label>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                className="flex-1 rounded-full border border-white/80 bg-white/85 px-4 py-3 text-sm font-black text-slate-700 shadow-[0_10px_24px_rgba(21,58,112,0.08)] transition hover:-translate-y-0.5"
                onClick={onClose}
                disabled={submitting}
              >
                Back to Board
              </button>
              <button
                type="button"
                className="flex-1 rounded-full border border-fuchsia-200 bg-[linear-gradient(135deg,#ff9bf3,#ff6f8b)] px-4 py-3 text-sm font-black text-fuchsia-950 shadow-[0_14px_28px_rgba(255,111,168,0.22)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={onSubmit}
                disabled={submitting}
              >
                {submitting ? 'Submitting...' : city.owner ? 'Trade / Update City' : 'Mint City'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
