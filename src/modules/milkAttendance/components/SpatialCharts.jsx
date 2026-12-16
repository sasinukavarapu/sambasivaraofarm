import React, { useState } from 'react';
import { motion } from 'framer-motion';
import SpatialGlassCard from '../../../components/SpatialGlassCard';
import { formatINR, formatLitres } from '../services/milkPricing';

export function DailyCollectionChart({ daysData }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(
    1,
    ...daysData.map((d) => d.morningLitres + d.eveningLitres)
  );

  return (
    <SpatialGlassCard className="p-6" tiltStrength={4}>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
            Daily Collection
          </p>
          <h3 className="mt-1 font-editorial text-2xl font-bold text-[#FAF6EE]">
            Morning vs Evening Litres
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-wider">
          <span className="flex items-center gap-1.5 text-[#FAF6EE]/80">
            <span className="spatial-legend-morning h-2.5 w-2.5 rounded-full bg-[#F5EFE4]" />
            Morning
          </span>
          <span className="flex items-center gap-1.5 text-[#F2B830]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F2B830]" />
            Evening
          </span>
        </div>
      </div>

      <div className="relative flex h-48 items-end gap-2 pt-6">
        {daysData.map((d, idx) => {
          const total = d.morningLitres + d.eveningLitres;
          const mH = (d.morningLitres / maxVal) * 100;
          const eH = (d.eveningLitres / maxVal) * 100;
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={d.dateKey}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="group relative flex h-full flex-1 flex-col items-center justify-end"
            >
              {isHovered && (
                <div className="vision-glass-deep pointer-events-none absolute -top-4 z-20 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[10px] font-bold text-[#FAF6EE]">
                  {d.label}: {formatLitres(total)} ({formatINR(d.amount)})
                </div>
              )}

              <div className="flex h-[135px] w-full max-w-[30px] flex-col justify-end gap-0.5 rounded-t-lg bg-white/5 p-0.5">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${eH}%` }}
                  transition={{ duration: 0.6, delay: idx * 0.04 }}
                  className="w-full rounded-sm bg-gradient-to-t from-[#D48B1B] to-[#FFE07D]"
                />
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${mH}%` }}
                  transition={{ duration: 0.6, delay: idx * 0.04 }}
                  className="spatial-bar-morning w-full rounded-sm bg-gradient-to-t from-[#DFD3BE] to-[#FFFDF8]"
                />
              </div>
              <span className="mt-2 text-[9px] font-semibold text-[#FAF6EE]/60">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </SpatialGlassCard>
  );
}

export function WeeklyCollectionChart({ weeklyData }) {
  const maxL = Math.max(1, ...weeklyData.map((w) => w.litres));

  return (
    <SpatialGlassCard className="p-6" tiltStrength={4}>
      <div className="mb-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
          Weekly Volume
        </p>
        <h3 className="mt-1 font-editorial text-2xl font-bold text-[#FAF6EE]">
          Weekly Milk Collection
        </h3>
      </div>

      <div className="space-y-4">
        {weeklyData.map((w, idx) => {
          const pct = (w.litres / maxL) * 100;
          return (
            <div key={w.label}>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-bold text-[#FAF6EE]">{w.label}</span>
                <span className="font-bold text-[#F2B830]">
                  {formatLitres(w.litres)} · {formatINR(w.amount)}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.75, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full bg-gradient-to-r from-[#8D1319] via-[#D86C26] to-[#F2B830]"
                />
              </div>
            </div>
          );
        })}
      </div>
    </SpatialGlassCard>
  );
}

export function MonthlyRevenueChart({ daysData }) {
  const maxRev = Math.max(1, ...daysData.map((d) => d.amount));
  const w = 440;
  const h = 150;
  const padX = 12;
  const padY = 16;

  const pts = daysData.map((d, idx) => {
    const x =
      daysData.length === 1
        ? w / 2
        : padX + (idx / (daysData.length - 1)) * (w - padX * 2);
    const y = h - padY - (d.amount / maxRev) * (h - padY * 2);
    return { x, y, ...d };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath =
    pts.length > 0
      ? `${linePath} L ${pts[pts.length - 1].x} ${h - padY} L ${pts[0].x} ${h - padY} Z`
      : '';

  return (
    <SpatialGlassCard className="p-6" tiltStrength={4}>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
            Revenue Trajectory
          </p>
          <h3 className="mt-1 font-editorial text-2xl font-bold text-[#FAF6EE]">
            Monthly Revenue Flow
          </h3>
        </div>
        <span className="rounded-full border border-[#F2B830]/35 bg-[#F2B830]/15 px-3 py-1 text-xs font-bold text-[#F2B830]">
          {formatINR(daysData.reduce((s, d) => s + d.amount, 0))}
        </span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="h-44 w-full overflow-visible">
        <defs>
          <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F2B830" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#8D1319" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {areaPath && (
          <motion.path
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7 }}
            d={areaPath}
            fill="url(#revAreaGrad)"
          />
        )}
        {linePath && (
          <motion.path
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            d={linePath}
            fill="none"
            stroke="#F2B830"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {pts.map((p) => (
          <g key={p.dateKey}>
            <circle cx={p.x} cy={p.y} r="4" fill="#FFF8EC" stroke="#8D1319" strokeWidth="2" />
          </g>
        ))}
      </svg>
    </SpatialGlassCard>
  );
}

export function CustomerConsumptionChart({ customerTotals }) {
  const topList = customerTotals.slice(0, 6);
  const maxL = Math.max(1, ...topList.map((c) => c.totalLitres));

  return (
    <SpatialGlassCard className="p-6" tiltStrength={4}>
      <div className="mb-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
          Member Consumption
        </p>
        <h3 className="mt-1 font-editorial text-2xl font-bold text-[#FAF6EE]">
          Customer-Wise Milk Volume
        </h3>
      </div>

      <div className="space-y-3.5">
        {topList.map((row, idx) => {
          const pct = (row.totalLitres / maxL) * 100;
          return (
            <div key={row.customer.id}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#FAF6EE]">
                  {row.customer.name}{' '}
                  <span className="text-[10px] text-[#FAF6EE]/50">({row.customer.id})</span>
                </span>
                <span className="font-bold text-[#FAF6EE]">
                  {formatLitres(row.totalLitres)} ·{' '}
                  <span className="text-[#F2B830]">{formatINR(row.totalAmount)}</span>
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.7, delay: idx * 0.06 }}
                  className="h-full rounded-full bg-gradient-to-r from-[#9E141C] to-[#F2B830]"
                />
              </div>
            </div>
          );
        })}
      </div>
    </SpatialGlassCard>
  );
}
