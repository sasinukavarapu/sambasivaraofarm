import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  Eye,
  LogOut,
  Milk,
  Sparkles,
} from 'lucide-react';
import { GHEE_PLAN_OPTIONS, getMonthDays, toDateKey } from '../../data/attendanceStore';
import SpatialGlassCard from '../SpatialGlassCard';

export default function CustomerPortal({
  member,
  memberAttendance,
  onSignOut,
  onBackToStore,
}) {
  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [selectedDayKey, setSelectedDayKey] = useState(() => toDateKey(today));

  const monthDays = useMemo(() => getMonthDays(calYear, calMonth), [calYear, calMonth]);
  const firstWeekday = monthDays[0]?.weekday || 0;
  const monthLabel = new Date(calYear, calMonth, 1).toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta) => {
    const dt = new Date(calYear, calMonth + delta, 1);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth());
  };

  const summary = useMemo(() => {
    let deliveredDays = 0;
    let pausedDays = 0;
    let absentDays = 0;
    let totalLitres = 0;
    let totalGheePackets = 0;

    monthDays.forEach((d) => {
      const rec = memberAttendance?.[d.dateKey];
      if (!rec) return;
      if (rec.status === 'delivered') {
        deliveredDays++;
        totalLitres += Number(rec.milkLitres || 0);
        totalGheePackets += Number(rec.gheePackets ?? rec.gheeJars ?? 0);
      } else if (rec.status === 'paused') {
        pausedDays++;
      } else if (rec.status === 'absent') {
        absentDays++;
      }
    });

    const gheeOption = GHEE_PLAN_OPTIONS.find(
      (g) =>
        g.label === member.gheePlan ||
        (member.gheePlan === '1 LITRE / Month' && g.label === '1000 ML / Month')
    );
    const gheeUnitPrice = gheeOption?.price || 0;
    const milkCost =
      member.milkLitres > 0
        ? Math.round((totalLitres / member.milkLitres) * (member.milkRate || 0))
        : 0;
    const estimatedTotal = milkCost + totalGheePackets * gheeUnitPrice;

    return {
      deliveredDays,
      pausedDays,
      absentDays,
      totalLitres: totalLitres.toFixed(1),
      totalGheePackets,
      estimatedTotal,
    };
  }, [monthDays, memberAttendance, member]);

  const recentLogs = useMemo(() => {
    return [...monthDays]
      .reverse()
      .map((d) => ({
        ...d,
        rec: memberAttendance?.[d.dateKey],
      }))
      .filter((item) => Boolean(item.rec));
  }, [monthDays, memberAttendance]);

  const selectedRec = memberAttendance?.[selectedDayKey];

  return (
    <div className="min-h-screen w-full text-[#FAF6EE]">
      {/* Floating visionOS Header */}
      <header className="sticky top-4 z-30 px-4 pt-4 md:px-10">
        <div className="vision-ornament mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 rounded-full px-5 py-3">
          <div className="flex items-center gap-4">
            <button
              onClick={onBackToStore}
              className="vision-pill-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FAF6EE] transition hover:bg-white/25"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#F2B830]" />
              <span>Store</span>
            </button>

            <div>
              <div className="flex items-center gap-2">
                <p className="text-[9px] font-bold uppercase tracking-[0.26em] text-[#F2B830]">
                  Customer Portal · {member.id}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#FAF6EE]">
                  <Eye className="h-2.5 w-2.5 text-[#F2B830]" />
                  Read-Only
                </span>
              </div>
              <h1 className="font-editorial text-xl font-bold leading-none sm:text-2xl">
                {member.name}
              </h1>
            </div>
          </div>

          <button
            onClick={onSignOut}
            className="vision-pill-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#FAF6EE] transition hover:bg-white/25"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-6 py-8 md:px-10">
        {/* Subscription Spatial Banner */}
        <SpatialGlassCard className="p-7" tiltStrength={3}>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F2B830]">
                Active Morning Subscription · {member.route}
              </p>
              <h2 className="mt-1.5 font-editorial text-3xl font-bold">
                {member.milkPlan} &amp; Bilona Ghee ({member.gheePlan})
              </h2>
              <p className="mt-1 text-xs text-[#FAF6EE]/75">
                Registered Phone: {member.phone} · Member since {member.joinedAt}
              </p>
            </div>

            <span
              className={`self-start rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] sm:self-auto ${member.active
                  ? 'bg-[#F5EFE4] text-[#7E1218]'
                  : 'bg-[#F2B830] text-[#1C130E]'
                }`}
            >
              {member.active ? 'Status: Active' : 'Status: Paused'}
            </span>
          </div>
        </SpatialGlassCard>

        {/* Read-only Spatial Summary Cards */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="vision-glass rounded-3xl p-5">
            <div className="flex items-center justify-between text-[#F2B830]">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em]">
                Days Delivered
              </p>
              <CalendarCheck className="h-4 w-4" />
            </div>
            <p className="mt-2 font-editorial text-4xl font-bold text-emerald-400">
              {summary.deliveredDays}
            </p>
            <p className="mt-1 text-xs text-[#FAF6EE]/65">
              {summary.pausedDays} paused · {summary.absentDays} missed
            </p>
          </div>

          <div className="vision-glass rounded-3xl p-5">
            <div className="flex items-center justify-between text-[#F2B830]">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em]">
                Milk Received
              </p>
              <Milk className="h-4 w-4" />
            </div>
            <p className="mt-2 font-editorial text-4xl font-bold">
              {summary.totalLitres} L
            </p>
            <p className="mt-1 text-xs text-[#FAF6EE]/65">In {monthLabel}</p>
          </div>

          <div className="vision-glass rounded-3xl p-5">
            <div className="flex items-center justify-between text-[#F2B830]">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em]">
                Bilona Ghee Packets
              </p>
              <Sparkles className="h-4 w-4" />
            </div>
            <p className="mt-2 font-editorial text-4xl font-bold text-[#F2B830]">
              {summary.totalGheePackets}
            </p>
            <p className="mt-1 text-xs text-[#FAF6EE]/65">Plan: {member.gheePlan}</p>
          </div>

          <div className="vision-glass rounded-3xl p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F2B830]">
              Month Total
            </p>
            <p className="mt-2 font-editorial text-4xl font-bold">
              ₹{summary.estimatedTotal}
            </p>
            <p className="mt-1 text-xs text-[#FAF6EE]/65">
              Calculated from delivered days
            </p>
          </div>
        </div>

        {/* Read-Only Spatial Calendar + Chronological Delivery Log */}
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="vision-glass-deep rounded-3xl p-6 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-editorial text-2xl font-bold">
                My Attendance · {monthLabel}
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => shiftMonth(-1)}
                  className="vision-pill-btn cursor-pointer rounded-lg px-3 py-1 text-xs font-bold"
                >
                  Prev
                </button>
                <button
                  onClick={() => shiftMonth(1)}
                  className="vision-pill-btn cursor-pointer rounded-lg px-3 py-1 text-xs font-bold"
                >
                  Next
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-[#FAF6EE]/60">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {monthDays.map((d) => {
                const rec = memberAttendance?.[d.dateKey];
                const st = rec?.status;
                const isSelected = selectedDayKey === d.dateKey;
                const cls =
                  st === 'delivered'
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : st === 'paused'
                      ? 'bg-amber-400/20 border-amber-300/50 text-amber-200'
                      : st === 'absent'
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                        : 'bg-white/5 border-white/10 text-[#FAF6EE]/55';

                return (
                  <button
                    key={d.dateKey}
                    onClick={() => setSelectedDayKey(d.dateKey)}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border py-2.5 text-xs font-bold transition ${cls} ${isSelected ? 'ring-2 ring-[#F2B830]' : ''
                      }`}
                  >
                    <span>{d.day}</span>
                    <span className="mt-0.5 text-[9px] font-semibold">
                      {st === 'delivered'
                        ? `${rec.milkLitres}L${(rec.gheePackets ?? rec.gheeJars) ? '+G' : ''}`
                        : st === 'paused'
                          ? 'Paused'
                          : st === 'absent'
                            ? 'Missed'
                            : '—'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 rounded-xl border border-white/15 bg-black/30 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                Delivery Record · {selectedDayKey}
              </p>
              {selectedRec ? (
                <div className="mt-2 text-sm">
                  <span className="font-bold capitalize">{selectedRec.status}</span> ·{' '}
                  <span>{selectedRec.milkLitres} L Farm Milk</span>
                  {(selectedRec.gheePackets ?? selectedRec.gheeJars) > 0 && (
                    <span>
                      {' '}
                      · {selectedRec.gheePackets ?? selectedRec.gheeJars} Bilona Ghee
                      Packet
                    </span>
                  )}
                  {selectedRec.note && (
                    <p className="mt-1 text-xs text-[#FAF6EE]/65">{selectedRec.note}</p>
                  )}
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-[#FAF6EE]/60">
                  No delivery entry recorded for this date yet.
                </p>
              )}
            </div>
          </div>

          {/* Read-Only Chronological Delivery Log */}
          <div className="vision-glass-deep rounded-3xl p-6 lg:col-span-5">
            <h3 className="font-editorial text-2xl font-bold">Recent Delivery Log</h3>
            <p className="mt-1 text-xs text-[#FAF6EE]/65">
              Verified morning entries managed by Sambasiva Dairy Admin.
            </p>

            <div className="mt-4 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {recentLogs.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#FAF6EE]/60">
                  No entries recorded for {monthLabel}.
                </p>
              ) : (
                recentLogs.map(({ dateKey, rec }) => (
                  <div
                    key={dateKey}
                    className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#FAF6EE]">{dateKey}</p>
                      <p className="text-[#FAF6EE]/60">{rec.note || 'Morning route'}</p>
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${rec.status === 'delivered'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : rec.status === 'paused'
                              ? 'bg-amber-400/20 text-amber-200'
                              : 'bg-rose-500/20 text-rose-200'
                          }`}
                      >
                        {rec.status}
                      </span>
                      <p className="mt-1 font-bold text-[#FAF6EE]">
                        {rec.milkLitres}L
                        {(rec.gheePackets ?? rec.gheeJars)
                          ? ` + ${rec.gheePackets ?? rec.gheeJars} Ghee`
                          : ''}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
