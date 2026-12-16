import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Check, Grid3X3, ListChecks, Lock, Moon, Search, Sun } from 'lucide-react';
import SpatialGlassCard from '../../../components/SpatialGlassCard';
import AnimatedCounter from '../components/AnimatedCounter';
import DayWiseMonthGrid from '../components/DayWiseMonthGrid';
import { calculateMilkPrice, formatINR, formatLitres, toDateKey } from '../services/milkPricing';
import { sanitizeNumber } from '../../../utils/sanitize';

function AnimatedCheckbox({ checked, disabled, onToggle, label }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onToggle}
      aria-label={label}
      className={`group inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-all ${
        disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:scale-105 active:scale-95'
      } ${
        checked
          ? 'border-emerald-400 bg-emerald-500 text-[#052012] shadow-[0_0_12px_rgba(16,185,129,0.45)]'
          : 'border-white/25 bg-black/35 text-transparent hover:border-white/50'
      }`}
    >
      <motion.span
        initial={false}
        animate={{ scale: checked ? 1 : 0.4, opacity: checked ? 1 : 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      >
        <Check className="h-4 w-4 stroke-[3]" />
      </motion.span>
    </button>
  );
}

export default function DailyAttendancePage({
  db,
  isAdmin,
  onSaveRecord,
  onClearDay,
  notify,
}) {
  const [viewMode, setViewMode] = useState('month-grid'); // 'month-grid' | 'day-sheet'
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [activeSession, setActiveSession] = useState('morning');
  const [search, setSearch] = useState('');

  const priceTiers = db.settings?.priceTiers || [];
  const baseRate = db.settings?.baseRatePerLiter || 90;

  const customers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (db.customers || []).filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.route.toLowerCase().includes(q)
    );
  }, [db.customers, search]);

  const recordMap = useMemo(() => {
    const map = {};
    (db.attendanceRecords || [])
      .filter((r) => r.date === selectedDate)
      .forEach((r) => {
        map[`${r.customerId}__${r.session}`] = r;
      });
    return map;
  }, [db.attendanceRecords, selectedDate]);

  // Calculate Morning, Evening, and Complete Daily Collection totals
  const totals = useMemo(() => {
    let morningLitres = 0;
    let morningAmount = 0;
    let morningCount = 0;
    let eveningLitres = 0;
    let eveningAmount = 0;
    let eveningCount = 0;

    (db.customers || []).forEach((c) => {
      const mRec = recordMap[`${c.id}__morning`];
      const eRec = recordMap[`${c.id}__evening`];
      if (mRec?.present) {
        morningCount++;
        morningLitres += Number(mRec.litres || 0);
        morningAmount += Number(mRec.price || 0);
      }
      if (eRec?.present) {
        eveningCount++;
        eveningLitres += Number(eRec.litres || 0);
        eveningAmount += Number(eRec.price || 0);
      }
    });

    return {
      morningCount,
      morningLitres,
      morningAmount,
      eveningCount,
      eveningLitres,
      eveningAmount,
      totalLitres: morningLitres + eveningLitres,
      totalAmount: morningAmount + eveningAmount,
    };
  }, [db.customers, recordMap]);

  const handleTogglePresent = async (customer, sessionName, currentRec) => {
    if (!isAdmin) {
      notify?.('error', 'Read-only Viewer cannot modify attendance.');
      return;
    }
    const nextPresent = !currentRec?.present;
    const defaultQty =
      sessionName === 'morning'
        ? Number(customer.defaultMorningLitres || 1)
        : Number(customer.defaultEveningLitres || 0.5);
    const nextLitres = nextPresent ? Number(currentRec?.litres || defaultQty || 1) : 0;
    const nextPrice = nextPresent
      ? calculateMilkPrice(nextLitres, priceTiers, baseRate)
      : 0;

    await onSaveRecord({
      customerId: customer.id,
      date: selectedDate,
      session: sessionName,
      present: nextPresent,
      litres: nextLitres,
      price: nextPrice,
      customPriceOverride: false,
      note: nextPresent
        ? `Fresh ${sessionName} milk supplied`
        : `No milk supplied (${sessionName})`,
    });
  };

  const handleQtyChange = async (customer, sessionName, litresVal) => {
    if (!isAdmin) return;
    const qty = sanitizeNumber(litresVal, { min: 0, max: 100 });
    const price = calculateMilkPrice(qty, priceTiers, baseRate);
    await onSaveRecord({
      customerId: customer.id,
      date: selectedDate,
      session: sessionName,
      present: qty > 0,
      litres: qty,
      price,
      customPriceOverride: false,
      note: qty > 0 ? `Fresh ${sessionName} milk supplied` : `No milk supplied`,
    });
  };

  const handlePriceOverride = async (customer, sessionName, currentRec, newPrice) => {
    if (!isAdmin) return;
    const price = sanitizeNumber(newPrice, { min: 0, max: 100000, decimals: 0 });
    await onSaveRecord({
      customerId: customer.id,
      date: selectedDate,
      session: sessionName,
      present: true,
      litres: Number(currentRec?.litres || 1),
      price,
      customPriceOverride: true,
      note: currentRec?.note || 'Custom price edited by Admin',
    });
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher: Day-Wise Monthly Grid vs Single-Day Morning/Evening Sheet */}
      <SpatialGlassCard className="p-4 sm:px-6" interactiveTilt={false}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
              Attendance Mode
            </p>
            <h2 className="font-editorial text-xl font-bold text-[#FAF6EE]">
              {viewMode === 'month-grid'
                ? 'Day-Wise Monthly Attendance & Bill Sheet'
                : 'Single-Day Morning & Evening Register'}
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-white/15 bg-black/30 p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('month-grid')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 font-bold transition ${
                viewMode === 'month-grid'
                  ? 'bg-[#8D1319] text-[#FFFDF8]'
                  : 'text-[#FAF6EE]/75 hover:bg-white/10'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              Day-Wise Month Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('day-sheet')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 font-bold transition ${
                viewMode === 'day-sheet'
                  ? 'bg-[#8D1319] text-[#FFFDF8]'
                  : 'text-[#FAF6EE]/75 hover:bg-white/10'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              Single-Day Sheet
            </button>
          </div>
        </div>
      </SpatialGlassCard>

      {viewMode === 'month-grid' ? (
        <DayWiseMonthGrid
          db={db}
          isAdmin={isAdmin}
          onSaveRecord={onSaveRecord}
          onClearDay={onClearDay}
          notify={notify}
        />
      ) : (
        <>
      {/* Top Controls + Session Switcher (Separate Morning & Evening Sections) */}
      <SpatialGlassCard className="p-5" tiltStrength={2}>
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-black/30 px-3.5 py-2">
              <Calendar className="h-4 w-4 text-[#F2B830]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-sm font-semibold text-[#FAF6EE] outline-none [color-scheme:dark]"
              />
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer..."
                className="w-56 rounded-xl border border-white/20 bg-black/30 py-2 pr-3 pl-9 text-sm text-[#FAF6EE] placeholder:text-white/40 outline-none focus:border-[#F2B830]"
              />
            </div>
          </div>

          {/* Morning vs Evening Session Selector */}
          <div className="flex rounded-2xl border border-white/15 bg-black/35 p-1.5">
            <button
              onClick={() => setActiveSession('morning')}
              className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                activeSession === 'morning'
                  ? 'bg-[#F5EFE4] text-[#7E1218]'
                  : 'text-[#FAF6EE]/75 hover:text-white'
              }`}
            >
              <Sun className="h-4 w-4" />
              <span>Morning Session</span>
            </button>
            <button
              onClick={() => setActiveSession('evening')}
              className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                activeSession === 'evening'
                  ? 'bg-[#F2B830] text-[#1C130E]'
                  : 'text-[#FAF6EE]/75 hover:text-white'
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>Evening Session</span>
            </button>
          </div>
        </div>

        {!isAdmin && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#F2B830]/35 bg-[#F2B830]/10 px-4 py-2.5 text-xs font-semibold text-[#FFE08A]">
            <Lock className="h-4 w-4" />
            <span>
              Viewer Mode (Read-Only): You can inspect all Morning &amp; Evening records,
              but modifications are blocked by the backend database.
            </span>
          </div>
        )}
      </SpatialGlassCard>

      {/* Morning, Evening & Complete Daily Collection Summary Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SpatialGlassCard className="p-5" tiltStrength={4}>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F2B830]">
            Morning Total ({totals.morningCount} Present)
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-editorial text-3xl font-bold">
              <AnimatedCounter value={totals.morningLitres} decimals={2} suffix=" L" />
            </span>
            <span className="text-lg font-extrabold text-[#F2B830]">
              <AnimatedCounter value={totals.morningAmount} prefix="₹" />
            </span>
          </div>
        </SpatialGlassCard>

        <SpatialGlassCard className="p-5" tiltStrength={4}>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F2B830]">
            Evening Total ({totals.eveningCount} Present)
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-editorial text-3xl font-bold">
              <AnimatedCounter value={totals.eveningLitres} decimals={2} suffix=" L" />
            </span>
            <span className="text-lg font-extrabold text-[#F2B830]">
              <AnimatedCounter value={totals.eveningAmount} prefix="₹" />
            </span>
          </div>
        </SpatialGlassCard>

        <SpatialGlassCard className="p-5" tiltStrength={4}>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-400">
            Complete Daily Collection
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-editorial text-3xl font-bold text-emerald-300">
              <AnimatedCounter value={totals.totalLitres} decimals={2} suffix=" L" />
            </span>
            <span className="text-xl font-extrabold text-emerald-300">
              <AnimatedCounter value={totals.totalAmount} prefix="₹" />
            </span>
          </div>
        </SpatialGlassCard>
      </div>

      {/* Organized Customer Attendance Table for Active Session + Daily Totals */}
      <div className="vision-glass-deep overflow-hidden rounded-3xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-black/25 px-6 py-4">
          <div className="flex items-center gap-2.5">
            {activeSession === 'morning' ? (
              <Sun className="h-5 w-5 text-[#F5EFE4]" />
            ) : (
              <Moon className="h-5 w-5 text-[#F2B830]" />
            )}
            <h3 className="font-editorial text-2xl font-bold capitalize">
              {activeSession} Attendance Sheet · {selectedDate}
            </h3>
          </div>
          <span className="text-xs text-[#FAF6EE]/65">
            {activeSession === 'morning'
              ? db.settings?.morningWindow
              : db.settings?.eveningWindow}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="border-b border-white/10 bg-black/20 text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
              <tr>
                <th className="px-5 py-4">Customer Name</th>
                <th className="px-4 py-4">Morning</th>
                <th className="px-4 py-4">Evening</th>
                <th className="px-4 py-4 capitalize">{activeSession} Milk Quantity</th>
                <th className="px-4 py-4 capitalize">{activeSession} Price (₹)</th>
                <th className="px-5 py-4 text-right">Total Daily Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {customers.map((customer) => {
                const mRec = recordMap[`${customer.id}__morning`];
                const eRec = recordMap[`${customer.id}__evening`];
                const activeRec = activeSession === 'morning' ? mRec : eRec;
                const isChecked = Boolean(activeRec?.present);
                const dailyTotal =
                  Number(mRec?.present ? mRec.price : 0) +
                  Number(eRec?.present ? eRec.price : 0);
                const dailyLitres =
                  Number(mRec?.present ? mRec.litres : 0) +
                  Number(eRec?.present ? eRec.litres : 0);

                return (
                  <tr key={customer.id} className="transition hover:bg-white/5">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2.5">
                        <span className="rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[11px] font-bold text-[#F2B830]">
                          {customer.id}
                        </span>
                        <div>
                          <p className="font-bold text-[#FAF6EE]">{customer.name}</p>
                          <p className="text-xs text-[#FAF6EE]/55">{customer.route}</p>
                        </div>
                      </div>
                    </td>

                    {/* Morning Checkbox + Quick Indicator */}
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2.5">
                        <AnimatedCheckbox
                          checked={Boolean(mRec?.present)}
                          disabled={!isAdmin}
                          label={`Morning attendance for ${customer.name}`}
                          onToggle={() => handleTogglePresent(customer, 'morning', mRec)}
                        />
                        <span className="text-xs text-[#FAF6EE]/75">
                          {mRec?.present ? formatLitres(mRec.litres) : 'No milk'}
                        </span>
                      </div>
                    </td>

                    {/* Evening Checkbox + Quick Indicator */}
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2.5">
                        <AnimatedCheckbox
                          checked={Boolean(eRec?.present)}
                          disabled={!isAdmin}
                          label={`Evening attendance for ${customer.name}`}
                          onToggle={() => handleTogglePresent(customer, 'evening', eRec)}
                        />
                        <span className="text-xs text-[#FAF6EE]/75">
                          {eRec?.present ? formatLitres(eRec.litres) : 'No milk'}
                        </span>
                      </div>
                    </td>

                    {/* Active Session Predefined Quantity Pills + Custom Quantity Input */}
                    <td className="px-4 py-4">
                      {isChecked ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1">
                            {priceTiers.map((tier) => {
                              const selected =
                                Math.abs(Number(activeRec?.litres || 0) - tier.litres) < 0.001;
                              return (
                                <button
                                  key={tier.id}
                                  type="button"
                                  disabled={!isAdmin}
                                  onClick={() =>
                                    handleQtyChange(customer, activeSession, tier.litres)
                                  }
                                  className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                                    selected
                                      ? 'border-[#F2B830] bg-[#F2B830] text-[#1C130E]'
                                      : 'border-white/15 bg-white/5 text-[#FAF6EE]/80 hover:border-white/40'
                                  } ${!isAdmin ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                                >
                                  {tier.label}
                                </button>
                              );
                            })}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] uppercase tracking-wider text-white/55">
                              Custom L:
                            </span>
                            <input
                              type="number"
                              step="0.05"
                              min="0"
                              disabled={!isAdmin}
                              value={activeRec?.litres ?? 0}
                              onChange={(e) =>
                                handleQtyChange(customer, activeSession, e.target.value)
                              }
                              className="w-20 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs font-bold text-[#FAF6EE] outline-none focus:border-[#F2B830] disabled:opacity-60"
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="inline-block rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-[#FAF6EE]/55">
                          No milk supplied ({activeSession})
                        </span>
                      )}
                    </td>

                    {/* Active Session Price (Auto-calculated + Editable by Admin) */}
                    <td className="px-4 py-4">
                      {isChecked ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#F2B830]">₹</span>
                          <input
                            type="number"
                            min="0"
                            disabled={!isAdmin}
                            value={activeRec?.price ?? 0}
                            onChange={(e) =>
                              handlePriceOverride(
                                customer,
                                activeSession,
                                activeRec,
                                e.target.value
                              )
                            }
                            className="w-20 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-sm font-extrabold text-[#F2B830] outline-none focus:border-[#F2B830] disabled:opacity-65"
                          />
                        </div>
                      ) : (
                        <span className="text-xs text-[#FAF6EE]/45">₹0</span>
                      )}
                    </td>

                    {/* Combined Total Daily Amount */}
                    <td className="px-5 py-4 text-right">
                      <p className="font-editorial text-xl font-bold text-emerald-300">
                        {formatINR(dailyTotal)}
                      </p>
                      <p className="text-[11px] text-[#FAF6EE]/60">
                        {formatLitres(dailyLitres)} total
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
