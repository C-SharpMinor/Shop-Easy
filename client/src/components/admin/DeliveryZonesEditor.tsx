import { isPickupZone } from '@shared/delivery';
import { formatNaira } from '@shared/formatNaira';
import {
  createNextPickupZone,
  createZoneUid,
  type DeliveryZoneDraft,
  MAX_DELIVERY_ZONES,
  moveDeliveryZone,
} from '../../lib/settingsValidation';

interface DeliveryZonesEditorProps {
  zones: DeliveryZoneDraft[];
  zoneErrors: Record<string, string>;
  sectionError?: string;
  disabled?: boolean;
  onChange: (nextZones: DeliveryZoneDraft[]) => void;
}

export function DeliveryZonesEditor({
  zones,
  zoneErrors,
  sectionError,
  disabled = false,
  onChange,
}: DeliveryZonesEditorProps) {
  const canAddMore = zones.length < MAX_DELIVERY_ZONES;

  const handleLabelChange = (uid: string, label: string) => {
    onChange(zones.map((zone) => (zone.uid === uid ? { ...zone, label } : zone)));
  };

  const handleFeeChange = (uid: string, rawFee: string) => {
    const digitsOnly = rawFee.replace(/[^\d]/g, '').slice(0, 8);
    onChange(zones.map((zone) => (zone.uid === uid ? { ...zone, feeText: digitsOnly } : zone)));
  };

  const handleRemove = (uid: string) => {
    onChange(zones.filter((zone) => zone.uid !== uid));
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    onChange(moveDeliveryZone(zones, index, direction));
  };

  const handleAddDeliveryZone = () => {
    if (!canAddMore) {
      return;
    }
    onChange([
      ...zones,
      {
        uid: createZoneUid(),
        label: '',
        feeText: '',
      },
    ]);
  };

  const handleAddPickupZone = () => {
    if (!canAddMore) {
      return;
    }
    onChange([...zones, createNextPickupZone(zones)]);
  };

  return (
    <div className="space-y-3">
      {zones.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-6 text-center">
          <p className="text-sm font-semibold text-stone-800">No delivery zones configured</p>
          <p className="mt-1 text-xs text-stone-500">
            Add Lagos delivery areas or a free Pickup option so buyers see exact fees at checkout.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {zones.map((zone, index) => {
            const pickup = isPickupZone(zone.label);
            const error = zoneErrors[zone.uid];
            const parsedFee = zone.feeText.trim() ? Number.parseInt(zone.feeText, 10) : 0;

            return (
              <div
                key={zone.uid}
                className={`rounded-2xl border p-3.5 transition-colors ${
                  error ? 'border-rose-300 bg-rose-50/30' : 'border-stone-200/90 bg-stone-50/60'
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-price text-[11px] font-bold text-stone-500">
                      #{index + 1}
                    </span>
                    {index === 0 ? (
                      <span className="rounded-full bg-stone-200/80 px-2 py-0.5 text-[10px] font-bold tracking-wide text-stone-700 uppercase">
                        Default
                      </span>
                    ) : null}
                    {pickup ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        Pickup · No address required
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={disabled || index === 0}
                      onClick={() => handleMove(index, 'up')}
                      aria-label={`Move zone ${index + 1} up`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M10 15V5m0 0-4 4m4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      disabled={disabled || index === zones.length - 1}
                      onClick={() => handleMove(index, 'down')}
                      aria-label={`Move zone ${index + 1} down`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M10 5v10m0 0-4-4m4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleRemove(zone.uid)}
                      aria-label={`Remove zone ${zone.label || index + 1}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                    >
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        aria-hidden="true"
                      >
                        <path d="M6 6l8 8M14 6l-8 8" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_9.5rem]">
                  <div>
                    <label
                      htmlFor={`zone-label-${zone.uid}`}
                      className="mb-1 block text-[11px] font-semibold text-stone-600"
                    >
                      Zone Name
                    </label>
                    <input
                      id={`zone-label-${zone.uid}`}
                      type="text"
                      disabled={disabled}
                      value={zone.label}
                      onChange={(event) => handleLabelChange(zone.uid, event.target.value)}
                      placeholder="e.g. Lekki / Ikoyi / VI"
                      className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none sm:text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`zone-fee-${zone.uid}`}
                      className="mb-1 flex items-center justify-between text-[11px] font-semibold text-stone-600"
                    >
                      <span>Fee (₦)</span>
                      <span className="font-price font-medium text-stone-400">
                        {parsedFee === 0 ? 'Free' : formatNaira(parsedFee)}
                      </span>
                    </label>
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-bold text-stone-400"
                      >
                        ₦
                      </span>
                      <input
                        id={`zone-fee-${zone.uid}`}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        disabled={disabled}
                        value={zone.feeText}
                        onChange={(event) => handleFeeChange(zone.uid, event.target.value)}
                        placeholder="0"
                        className="font-price h-11 w-full rounded-xl border border-stone-200 bg-white pr-3 pl-7 text-base font-bold text-stone-950 placeholder:font-normal placeholder:text-stone-400 focus:border-stone-500 focus:outline-none sm:text-sm"
                      />
                    </div>
                  </div>
                </div>

                {error ? (
                  <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
                    {error}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {sectionError ? (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {sectionError}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          id="settings-add-delivery-zone"
          type="button"
          disabled={disabled || !canAddMore}
          onClick={handleAddDeliveryZone}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 text-xs font-bold text-stone-900 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>+ Add Delivery Zone</span>
        </button>

        <button
          id="settings-add-pickup-zone"
          type="button"
          disabled={disabled || !canAddMore}
          onClick={handleAddPickupZone}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>+ Add Pickup (Free)</span>
        </button>
      </div>
    </div>
  );
}
