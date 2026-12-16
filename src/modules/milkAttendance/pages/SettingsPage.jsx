import React, { useEffect, useState } from 'react';
import { Lock, RotateCcw, Save, SlidersHorizontal } from 'lucide-react';
import SpatialGlassCard from '../../../components/SpatialGlassCard';
import { DEFAULT_PRICE_TIERS } from '../services/milkPricing';
import { sanitizeNumber, sanitizeText } from '../../../utils/sanitize';

export default function SettingsPage({ db, isAdmin, onSaveSettings, notify }) {
  const [priceTiers, setPriceTiers] = useState(
    () => db.settings?.priceTiers || DEFAULT_PRICE_TIERS
  );
  const [baseRatePerLiter, setBaseRatePerLiter] = useState(
    () => String(db.settings?.baseRatePerLiter ?? 90)
  );
  const [morningWindow, setMorningWindow] = useState(
    () => db.settings?.morningWindow || '05:30 AM – 09:00 AM'
  );
  const [eveningWindow, setEveningWindow] = useState(
    () => db.settings?.eveningWindow || '05:30 PM – 08:30 PM'
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPriceTiers(db.settings?.priceTiers || DEFAULT_PRICE_TIERS);
    setBaseRatePerLiter(String(db.settings?.baseRatePerLiter ?? 90));
    setMorningWindow(db.settings?.morningWindow || '05:30 AM – 09:00 AM');
    setEveningWindow(db.settings?.eveningWindow || '05:30 PM – 08:30 PM');
  }, [db.settings]);

  const handleTierChange = (idx, field, value) => {
    if (!isAdmin) return;
    setPriceTiers((prev) =>
      prev.map((tier, i) =>
        i === idx
          ? {
              ...tier,
              [field]: field === 'label' ? value : Number(value),
            }
          : tier
      )
    );
  };

  const handleResetDefaults = () => {
    if (!isAdmin) return;
    setPriceTiers(DEFAULT_PRICE_TIERS.map((t) => ({ ...t })));
    setBaseRatePerLiter('90');
    setMorningWindow('05:30 AM – 09:00 AM');
    setEveningWindow('05:30 PM – 08:30 PM');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      await onSaveSettings({
        priceTiers: priceTiers.map((t) => ({
          id: sanitizeText(t.id, 24),
          label: sanitizeText(t.label, 32),
          litres: sanitizeNumber(t.litres, { min: 0.05, max: 50 }),
          price: sanitizeNumber(t.price, { min: 0, max: 100000, decimals: 0 }),
        })),
        baseRatePerLiter: sanitizeNumber(baseRatePerLiter, { min: 1, max: 5000, decimals: 0, fallback: 90 }),
        morningWindow: sanitizeText(morningWindow, 48),
        eveningWindow: sanitizeText(eveningWindow, 48),
      });
      notify?.('success', 'Milk pricing tiers & session settings saved');
    } catch (err) {
      notify?.('error', err.message || 'Could not update settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <SpatialGlassCard className="p-6" interactiveTilt={false}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F2B830]">
              Pricing & Session Rules
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-bold text-[#FAF6EE]">
              Milk Quantity & Price Configuration
            </h2>
          </div>

          {!isAdmin && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/25 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-200">
              <Lock className="h-3.5 w-3.5" />
              Viewer Mode — Settings Locked
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* Base Custom Rate & Session Windows */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
            <div>
              <label className="mb-1.5 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                Custom Quantity Base Rate (₹ / Liter)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                disabled={!isAdmin}
                value={baseRatePerLiter}
                onChange={(e) => setBaseRatePerLiter(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm font-bold text-[#F2B830] focus:border-[#F2B830] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                Morning Session Window
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={morningWindow}
                onChange={(e) => setMorningWindow(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                Evening Session Window
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={eveningWindow}
                onChange={(e) => setEveningWindow(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          {/* Predefined Pricing Tiers Table */}
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-black/25">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F2B830]">
                <SlidersHorizontal className="h-4 w-4" />
                Predefined Quantity & Automatic Price Table
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-[#FAF6EE]/80 hover:bg-white/20"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Default Rates
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-[10px] font-bold uppercase tracking-[0.18em] text-[#FAF6EE]/65">
                    <th className="px-4 py-3">Tier Label</th>
                    <th className="px-4 py-3">Volume (Liters)</th>
                    <th className="px-4 py-3">Price (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {priceTiers.map((tier, idx) => (
                    <tr key={tier.id}>
                      <td className="px-4 py-2.5">
                        <input
                          type="text"
                          disabled={!isAdmin}
                          value={tier.label}
                          onChange={(e) => handleTierChange(idx, 'label', e.target.value)}
                          className="w-36 rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 font-bold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none disabled:opacity-65"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          step="0.05"
                          min="0.05"
                          disabled={!isAdmin}
                          value={tier.litres}
                          onChange={(e) => handleTierChange(idx, 'litres', e.target.value)}
                          className="w-28 rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 font-bold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none disabled:opacity-65"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          step="1"
                          min="0"
                          disabled={!isAdmin}
                          value={tier.price}
                          onChange={(e) => handleTierChange(idx, 'price', e.target.value)}
                          className="w-28 rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 font-bold text-[#F2B830] focus:border-[#F2B830] focus:outline-none disabled:opacity-65"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {isAdmin && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F2B830] to-[#DDA224] px-5 py-2.5 text-xs font-extrabold text-[#1E130D] shadow-[0_12px_28px_rgba(242,184,48,0.28)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving Settings...' : 'Save Pricing & Session Settings'}
              </button>
            </div>
          )}
        </form>
      </SpatialGlassCard>
    </div>
  );
}
