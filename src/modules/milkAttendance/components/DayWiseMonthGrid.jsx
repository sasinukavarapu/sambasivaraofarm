import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Lock, Moon, Printer, Search, Sun, Trash2, X } from 'lucide-react';
import SpatialGlassCard from '../../../components/SpatialGlassCard';
import {
  calculateMilkPrice,
  formatINR,
  formatLitres,
  getMonthDays,
} from '../services/milkPricing';
import { printCustomerBills } from '../services/printBills';
import { sanitizeNumber } from '../../../utils/sanitize';

export default function DayWiseMonthGrid({
  db,
  isAdmin,
  onSaveRecord,
  onClearDay,
  notify,
  initialMonth,
}) {
  const now = new Date();
  const defaultMonth =
    initialMonth ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [month, setMonth] = useState(defaultMonth);
  const [sessionView, setSessionView] = useState('combined'); // 'combined' | 'morning' | 'evening'
  const [search, setSearch] = useState('');
  const [editCell, setEditCell] = useState(null); // { customer, dateKey, session }
  const [customLitres, setCustomLitres] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [priceOverride, setPriceOverride] = useState(false);
  const [saving, setSaving] = useState(false);

  const [yearNum, monthNum] = useMemo(() => {
    const parts = month.split('-');
    return [Number(parts[0]) || now.getFullYear(), (Number(parts[1]) || 1) - 1];
  }, [month]);

  const monthLabel = useMemo(() => {
    return new Date(yearNum, monthNum, 1).toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });
  }, [yearNum, monthNum]);

  const monthDays = useMemo(() => {
    return getMonthDays(yearNum, monthNum).map((d) => {
      const dt = new Date(yearNum, monthNum, d.day);
      return {
        ...d,
        dayName: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      };
    });
  }, [yearNum, monthNum]);

  const priceTiers = db.settings?.priceTiers || [];
  const baseRate = db.settings?.baseRatePerLiter || 90;

  const customers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (db.customers || [])
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q)
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  }, [db.customers, search]);

  const monthRecords = useMemo(() => {
    return (db.attendanceRecords || []).filter((r) => r.date?.startsWith(month));
  }, [db.attendanceRecords, month]);

  // Lookup: customerId -> dateKey -> { morning, evening }
  const entryLookup = useMemo(() => {
    const map = {};
    monthRecords.forEach((rec) => {
      if (!map[rec.customerId]) map[rec.customerId] = {};
      if (!map[rec.customerId][rec.date]) {
        map[rec.customerId][rec.date] = { morning: null, evening: null };
      }
      map[rec.customerId][rec.date][rec.session] = rec;
    });
    return map;
  }, [monthRecords]);

  // Totals per customer (respecting active sessionView filter)
  const customerTotals = useMemo(() => {
    const map = {};
    customers.forEach((c) => {
      let litres = 0;
      let amount = 0;
      const byDate = entryLookup[c.id] || {};
      Object.values(byDate).forEach((pair) => {
        if (sessionView !== 'evening' && pair.morning?.present) {
          litres += Number(pair.morning.litres || 0);
          amount += Number(pair.morning.price || 0);
        }
        if (sessionView !== 'morning' && pair.evening?.present) {
          litres += Number(pair.evening.litres || 0);
          amount += Number(pair.evening.price || 0);
        }
      });
      map[c.id] = { litres, amount };
    });
    return map;
  }, [customers, entryLookup, sessionView]);

  // Totals per day column & grand total across month
  const { dailyTotals, grandTotal, daysWithEntries } = useMemo(() => {
    const daySums = {};
    const hasEntrySet = new Set();
    let totalL = 0;
    let totalAmt = 0;

    customers.forEach((c) => {
      const t = customerTotals[c.id] || { litres: 0, amount: 0 };
      totalL += t.litres;
      totalAmt += t.amount;
    });

    monthDays.forEach((d) => {
      let dayL = 0;
      customers.forEach((c) => {
        const pair = entryLookup[c.id]?.[d.dateKey];
        if (!pair) return;
        if (sessionView !== 'evening' && pair.morning?.present) {
          dayL += Number(pair.morning.litres || 0);
          hasEntrySet.add(d.dateKey);
        }
        if (sessionView !== 'morning' && pair.evening?.present) {
          dayL += Number(pair.evening.litres || 0);
          hasEntrySet.add(d.dateKey);
        }
      });
      daySums[d.dateKey] = dayL;
    });

    return {
      dailyTotals: daySums,
      grandTotal: { litres: totalL, amount: totalAmt },
      daysWithEntries: hasEntrySet,
    };
  }, [customers, customerTotals, monthDays, entryLookup, sessionView]);

  const openEditDialog = (customer, dateKey, defaultSess) => {
    if (!isAdmin) return;
    const sess = defaultSess || (sessionView === 'evening' ? 'evening' : 'morning');
    const existing = entryLookup[customer.id]?.[dateKey]?.[sess];
    const fallbackL =
      sess === 'morning'
        ? Number(customer.defaultMorningLitres || 1)
        : Number(customer.defaultEveningLitres || 0.5);
    const startL = existing?.present ? Number(existing.litres || 0) : fallbackL;
    const startPrice = existing?.present
      ? Number(existing.price || 0)
      : calculateMilkPrice(startL, priceTiers, baseRate);

    setEditCell({ customer, dateKey, session: sess });
    setCustomLitres(String(startL));
    setCustomPrice(String(startPrice));
    setPriceOverride(Boolean(existing?.customPriceOverride));
  };

  const switchDialogSession = (nextSess) => {
    if (!editCell) return;
    const existing = entryLookup[editCell.customer.id]?.[editCell.dateKey]?.[nextSess];
    const fallbackL =
      nextSess === 'morning'
        ? Number(editCell.customer.defaultMorningLitres || 1)
        : Number(editCell.customer.defaultEveningLitres || 0.5);
    const startL = existing?.present ? Number(existing.litres || 0) : fallbackL;
    const startPrice = existing?.present
      ? Number(existing.price || 0)
      : calculateMilkPrice(startL, priceTiers, baseRate);

    setEditCell({ ...editCell, session: nextSess });
    setCustomLitres(String(startL));
    setCustomPrice(String(startPrice));
    setPriceOverride(Boolean(existing?.customPriceOverride));
  };

  const handleLitresPick = (litresVal) => {
    const qty = sanitizeNumber(litresVal, { min: 0, max: 100 });
    setCustomLitres(String(litresVal));
    setPriceOverride(false);
    setCustomPrice(String(calculateMilkPrice(qty, priceTiers, baseRate)));
  };

  const handleSaveCell = async () => {
    if (!editCell || !isAdmin || !onSaveRecord) return;
    const qty = sanitizeNumber(customLitres, { min: 0, max: 100 });
    const computed = calculateMilkPrice(qty, priceTiers, baseRate);
    const finalPrice = priceOverride
      ? sanitizeNumber(customPrice, { min: 0, max: 100000, decimals: 0 })
      : computed;

    setSaving(true);
    try {
      await onSaveRecord({
        customerId: editCell.customer.id,
        date: editCell.dateKey,
        session: editCell.session,
        present: qty > 0,
        litres: qty,
        price: qty > 0 ? finalPrice : 0,
        customPriceOverride: Boolean(qty > 0 && priceOverride),
        note: qty > 0 ? `Day-wise ${editCell.session} entry` : 'Marked no milk',
      });
      notify?.(
        'success',
        `Saved ${editCell.customer.name} (${editCell.dateKey} · ${editCell.session}): ${formatLitres(qty)}`
      );
      setEditCell(null);
    } catch (err) {
      notify?.('error', err.message || 'Could not save attendance entry');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveCell = async () => {
    if (!editCell || !isAdmin || !onSaveRecord) return;
    setSaving(true);
    try {
      await onSaveRecord({
        customerId: editCell.customer.id,
        date: editCell.dateKey,
        session: editCell.session,
        present: false,
        litres: 0,
        price: 0,
        customPriceOverride: false,
        note: `Cleared ${editCell.session} entry`,
      });
      notify?.(
        'success',
        `Removed ${editCell.customer.name} (${editCell.dateKey} · ${editCell.session})`
      );
      setEditCell(null);
    } catch (err) {
      notify?.('error', err.message || 'Could not clear entry');
    } finally {
      setSaving(false);
    }
  };

  const handleClearEntireDay = async (dateKey) => {
    if (!isAdmin || !onClearDay) return;
    if (!window.confirm(`Clear all attendance entries on ${dateKey}?`)) return;
    try {
      const targetSess = sessionView === 'combined' ? '' : sessionView;
      await onClearDay(dateKey, targetSess);
      notify?.('success', `Cleared entries for ${dateKey}`);
    } catch (err) {
      notify?.('error', err.message || 'Could not clear day');
    }
  };

  const handlePrintAll = () => {
    const printed = printCustomerBills({
      customers,
      monthPrefix: month,
      monthLabel,
      records: db.attendanceRecords || [],
      maskPhones: !isAdmin,
    });
    if (!printed) {
      notify?.('error', 'No supplied entries in this month to print (or popup blocked)');
    }
  };

  const handlePrintOne = (cust) => {
    const printed = printCustomerBills({
      customers: [cust],
      monthPrefix: month,
      monthLabel,
      records: db.attendanceRecords || [],
      maskPhones: !isAdmin,
    });
    if (!printed) {
      notify?.('error', 'Allow popups to print individual customer bill');
    }
  };

  return (
    <div className="space-y-4">
      {/* Month selector, search, session filter & Print All Bills */}
      <SpatialGlassCard className="p-4 sm:p-5" interactiveTilt={false}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-bold text-[#FAF6EE]">
              <CalendarDays className="h-4 w-4 text-[#F2B830]" />
              <input
                type="month"
                aria-label="Select attendance month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="bg-transparent font-bold outline-none [color-scheme:dark]"
              />
            </label>

            <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 font-bold text-[#FAF6EE]">
              {customers.length} customers
            </span>

            {customers.length > 0 && (
              <button
                type="button"
                onClick={handlePrintAll}
                className="vision-pill-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold text-[#FAF6EE] transition hover:scale-[1.02]"
              >
                <Printer className="h-3.5 w-3.5 text-[#F2B830]" />
                Print All Bills
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#FAF6EE]/45" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter customer..."
                className="w-44 rounded-xl border border-white/15 bg-black/30 py-2 pl-8 pr-3 font-semibold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
              />
            </label>

            <div className="inline-flex rounded-xl border border-white/15 bg-black/30 p-1">
              {[
                { id: 'combined', label: 'AM + PM' },
                { id: 'morning', label: 'Morning' },
                { id: 'evening', label: 'Evening' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSessionView(s.id)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    sessionView === s.id
                      ? 'bg-[#8D1319] text-[#FFFDF8]'
                      : 'text-[#FAF6EE]/75 hover:bg-white/10'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!isAdmin && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-[11px] font-bold text-amber-200">
            <Lock className="h-3.5 w-3.5" />
            Read-Only Viewer: Click-to-edit day cells and Clear Day actions are locked.
          </div>
        )}
      </SpatialGlassCard>

      {/* Day-Wise Monthly Sheet with Total L + Total ₹ at End of Month */}
      <SpatialGlassCard className="overflow-hidden" interactiveTilt={false}>
        {customers.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#FAF6EE]/65">
            No customers match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-white/15 bg-black/30 text-[10px] font-bold text-[#F2B830]">
                  <th className="sticky left-0 z-20 min-w-[122px] bg-[#1B120F]/95 px-3 py-3 uppercase tracking-wider sm:min-w-[165px] sm:px-4">
                    Customer
                  </th>
                  {monthDays.map((d) => (
                    <th
                      key={d.dateKey}
                      className="min-w-[54px] px-1.5 py-2.5 text-center align-top"
                    >
                      <div className="text-xs font-extrabold text-[#FAF6EE]">{d.day}</div>
                      <div className="text-[9px] font-semibold uppercase text-[#FAF6EE]/60">
                        {d.dayName}
                      </div>
                      {isAdmin && daysWithEntries.has(d.dateKey) && (
                        <button
                          type="button"
                          onClick={() => handleClearEntireDay(d.dateKey)}
                          className="mt-0.5 cursor-pointer text-[9px] font-bold text-rose-300 hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </th>
                  ))}
                  <th className="min-w-[74px] border-l border-white/15 bg-[#1B120F]/95 px-2.5 py-3 text-center uppercase tracking-wider sm:sticky sm:right-[86px] sm:z-20 sm:min-w-[78px] sm:px-3">
                    Total L
                  </th>
                  <th className="min-w-[82px] border-l border-white/15 bg-[#1B120F]/95 px-2.5 py-3 text-center uppercase tracking-wider sm:sticky sm:right-0 sm:z-20 sm:min-w-[86px] sm:px-3">
                    Total ₹
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-white/10">
                {customers.map((customer) => {
                  const custTotal = customerTotals[customer.id] || { litres: 0, amount: 0 };
                  return (
                    <tr key={customer.id} className="hover:bg-white/[0.03]">
                      <td className="sticky left-0 z-10 max-w-[138px] bg-[#1B120F]/95 px-3 py-2.5 font-bold text-[#FAF6EE] sm:max-w-none sm:whitespace-nowrap sm:px-4">
                        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                          <span className="truncate">{customer.name}</span>
                          <button
                            type="button"
                            onClick={() => handlePrintOne(customer)}
                            title={`Print bill for ${customer.name}`}
                            className="shrink-0 cursor-pointer rounded-md p-1 text-[#F2B830] hover:bg-white/10"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>

                      {monthDays.map((d) => {
                        const pair = entryLookup[customer.id]?.[d.dateKey];
                        const mVal =
                          sessionView !== 'evening' && pair?.morning?.present
                            ? Number(pair.morning.litres || 0)
                            : 0;
                        const eVal =
                          sessionView !== 'morning' && pair?.evening?.present
                            ? Number(pair.evening.litres || 0)
                            : 0;
                        const cellTotal = mVal + eVal;

                        return (
                          <td
                            key={d.dateKey}
                            onClick={() => openEditDialog(customer, d.dateKey)}
                            title={
                              isAdmin
                                ? `Click to edit ${customer.name} on ${d.dateKey}`
                                : `${customer.name} (${d.dateKey}): AM ${mVal}L / PM ${eVal}L`
                            }
                            className={`px-1 py-2 text-center transition ${
                              isAdmin ? 'cursor-pointer hover:bg-amber-400/20' : ''
                            } ${cellTotal > 0 ? 'bg-emerald-500/10' : ''}`}
                          >
                            {cellTotal > 0 ? (
                              <span className="font-extrabold text-emerald-300">
                                {Number.isInteger(cellTotal)
                                  ? cellTotal
                                  : cellTotal.toFixed(2).replace(/\.?0+$/, '')}
                              </span>
                            ) : (
                              <span className="text-[#FAF6EE]/30">—</span>
                            )}
                          </td>
                        );
                      })}

                      <td className="border-l border-white/15 bg-[#1B120F]/95 px-2.5 py-2.5 text-center font-extrabold text-[#FAF6EE] sm:sticky sm:right-[86px] sm:z-10 sm:px-3">
                        {custTotal.litres.toFixed(2)}
                      </td>
                      <td className="border-l border-white/15 bg-[#1B120F]/95 px-2.5 py-2.5 text-center font-extrabold text-[#F2B830] sm:sticky sm:right-0 sm:z-10 sm:px-3">
                        {formatINR(custTotal.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot>
                <tr className="border-t-2 border-white/20 bg-black/30 font-extrabold">
                  <td className="sticky left-0 z-10 bg-[#1B120F]/95 px-3 py-3 text-xs uppercase tracking-wider text-[#FAF6EE] sm:px-4">
                    Grand Total
                  </td>
                  {monthDays.map((d) => {
                    const dayL = dailyTotals[d.dateKey] || 0;
                    return (
                      <td key={d.dateKey} className="px-1 py-3 text-center text-[11px] text-[#FAF6EE]/80">
                        {dayL > 0 ? dayL.toFixed(1).replace(/\.0$/, '') : ''}
                      </td>
                    );
                  })}
                  <td className="border-l border-white/15 bg-[#1B120F]/95 px-2.5 py-3 text-center text-xs text-[#FAF6EE] sm:sticky sm:right-[86px] sm:z-10 sm:px-3">
                    {grandTotal.litres.toFixed(2)} L
                  </td>
                  <td className="border-l border-white/15 bg-[#1B120F]/95 px-2.5 py-3 text-center text-xs text-emerald-300 sm:sticky sm:right-0 sm:z-10 sm:px-3">
                    {formatINR(grandTotal.amount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </SpatialGlassCard>

      {/* Edit Day Cell Modal */}
      <AnimatePresence>
        {editCell && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              className="w-full max-w-sm"
            >
              <SpatialGlassCard className="p-6" interactiveTilt={false}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F2B830]">
                      Day-Wise Entry · {editCell.dateKey}
                    </p>
                    <h3 className="mt-0.5 font-editorial text-xl font-bold text-[#FAF6EE]">
                      {editCell.customer.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditCell(null)}
                    className="rounded-full bg-white/10 p-1.5 text-[#FAF6EE]/75 hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Session Switcher */}
                <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-white/15 bg-black/25 p-1">
                  {[
                    { id: 'morning', label: 'Morning', icon: Sun },
                    { id: 'evening', label: 'Evening', icon: Moon },
                  ].map((s) => {
                    const Icon = s.icon;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => switchDialogSession(s.id)}
                        className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
                          editCell.session === s.id
                            ? 'bg-[#8D1319] text-[#FFFDF8]'
                            : 'text-[#FAF6EE]/75 hover:bg-white/10'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {s.label}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Quantity Pills */}
                <div className="mt-4">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                    Select Milk Quantity
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {priceTiers.map((tier) => {
                      const active =
                        Math.abs(Number(customLitres || 0) - Number(tier.litres)) < 0.001;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => handleLitresPick(tier.litres)}
                          className={`cursor-pointer rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                            active
                              ? 'border-[#8D1319] bg-[#8D1319] text-[#FFFDF8]'
                              : 'border-white/15 bg-white/5 text-[#FAF6EE] hover:border-[#F2B830]'
                          }`}
                        >
                          {tier.label} — ₹{tier.price}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Litres & Editable Price */}
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                      Litres (L)
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      value={customLitres}
                      onChange={(e) => handleLitresPick(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-bold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={customPrice}
                      onChange={(e) => {
                        setCustomPrice(e.target.value);
                        setPriceOverride(true);
                      }}
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-extrabold text-[#F2B830] focus:border-[#F2B830] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-5 flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveCell}
                    className="flex-1 cursor-pointer rounded-xl bg-[#8D1319] py-2.5 font-extrabold text-[#FFFDF8] transition hover:brightness-110 disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleRemoveCell}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 font-bold text-rose-300 hover:bg-rose-500/25 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </SpatialGlassCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
