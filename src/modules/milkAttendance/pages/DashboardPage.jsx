import React, { useMemo } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  Droplets,
  IndianRupee,
  Moon,
  Sun,
  TrendingUp,
  Users,
} from 'lucide-react';
import SpatialGlassCard from '../../../components/SpatialGlassCard';
import AnimatedCounter from '../components/AnimatedCounter';
import ThreeSpatialDroplet from '../components/ThreeSpatialDroplet';
import {
  CustomerConsumptionChart,
  DailyCollectionChart,
  MonthlyRevenueChart,
  WeeklyCollectionChart,
} from '../components/SpatialCharts';
import { formatINR, formatLitres, toDateKey } from '../services/milkPricing';

export default function DashboardPage({ db, customerId = null, onNavigateTab }) {
  const isCustomerScoped = Boolean(customerId);
  const todayKey = toDateKey(new Date());
  const currentMonthPrefix = todayKey.slice(0, 7);

  const metrics = useMemo(() => {
    const customers = db.customers || [];
    const records = db.attendanceRecords || [];
    const activeCustomers = customers.filter((c) => c.active);

    let todayMorningL = 0;
    let todayEveningL = 0;
    let todayMorningAmt = 0;
    let todayEveningAmt = 0;
    let morningPresent = 0;
    let eveningPresent = 0;

    let monthlyL = 0;
    let monthlyRev = 0;

    const todayMarkedSet = new Set();

    records.forEach((r) => {
      if (r.date === todayKey) {
        todayMarkedSet.add(`${r.customerId}__${r.session}`);
        if (r.present) {
          if (r.session === 'morning') {
            morningPresent++;
            todayMorningL += Number(r.litres || 0);
            todayMorningAmt += Number(r.price || 0);
          } else {
            eveningPresent++;
            todayEveningL += Number(r.litres || 0);
            todayEveningAmt += Number(r.price || 0);
          }
        }
      }

      if (r.date.startsWith(currentMonthPrefix) && r.present) {
        monthlyL += Number(r.litres || 0);
        monthlyRev += Number(r.price || 0);
      }
    });

    // Pending entries = active customer morning+evening slots without a recorded entry today
    let pendingEntries = 0;
    activeCustomers.forEach((c) => {
      if (!todayMarkedSet.has(`${c.id}__morning`)) pendingEntries++;
      if (!todayMarkedSet.has(`${c.id}__evening`)) pendingEntries++;
    });

    // Last 10 days chart data
    const daysData = [];
    for (let i = 9; i >= 0; i--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const dk = toDateKey(dt);
      const dayRecs = records.filter((r) => r.date === dk && r.present);
      const mL = dayRecs
        .filter((r) => r.session === 'morning')
        .reduce((s, r) => s + Number(r.litres || 0), 0);
      const eL = dayRecs
        .filter((r) => r.session === 'evening')
        .reduce((s, r) => s + Number(r.litres || 0), 0);
      const amt = dayRecs.reduce((s, r) => s + Number(r.price || 0), 0);
      daysData.push({
        dateKey: dk,
        label: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        morningLitres: mL,
        eveningLitres: eL,
        amount: amt,
      });
    }

    // 4-week aggregation for current month
    const weeks = [
      { label: 'Week 1 (Days 1–7)', litres: 0, amount: 0 },
      { label: 'Week 2 (Days 8–14)', litres: 0, amount: 0 },
      { label: 'Week 3 (Days 15–21)', litres: 0, amount: 0 },
      { label: 'Week 4 (Days 22–31)', litres: 0, amount: 0 },
    ];
    records
      .filter((r) => r.date.startsWith(currentMonthPrefix) && r.present)
      .forEach((r) => {
        const dayNum = parseInt(r.date.slice(8, 10), 10);
        const wIdx = Math.min(3, Math.floor((dayNum - 1) / 7));
        weeks[wIdx].litres += Number(r.litres || 0);
        weeks[wIdx].amount += Number(r.price || 0);
      });

    // Customer-wise monthly totals
    const customerTotals = customers
      .map((customer) => {
        const custRecs = records.filter(
          (r) =>
            r.customerId === customer.id &&
            r.date.startsWith(currentMonthPrefix) &&
            r.present
        );
        const totalLitres = custRecs.reduce((s, r) => s + Number(r.litres || 0), 0);
        const totalAmount = custRecs.reduce((s, r) => s + Number(r.price || 0), 0);
        return { customer, totalLitres, totalAmount };
      })
      .sort((a, b) => b.totalLitres - a.totalLitres);

    return {
      totalCustomers: customers.length,
      activeCount: activeCustomers.length,
      todayTotalL: todayMorningL + todayEveningL,
      todayTotalAmt: todayMorningAmt + todayEveningAmt,
      morningPresent,
      todayMorningL,
      eveningPresent,
      todayEveningL,
      monthlyL,
      monthlyRev,
      pendingEntries,
      daysData,
      weeks,
      customerTotals,
    };
  }, [db, todayKey, currentMonthPrefix]);

  const allKpis = [
    ...(!isCustomerScoped
      ? [
          {
            label: 'Total Customers',
            value: metrics.totalCustomers,
            decimals: 0,
            sub: `${metrics.activeCount} active accounts`,
            icon: Users,
          },
        ]
      : []),
    {
      label: isCustomerScoped ? "Today's Milk" : "Today's Milk Collection",
      value: metrics.todayTotalL,
      decimals: 2,
      suffix: ' L',
      sub: `Morning ${formatLitres(metrics.todayMorningL)} · Eve ${formatLitres(metrics.todayEveningL)}`,
      icon: Droplets,
    },
    {
      label: isCustomerScoped ? "Today's Amount" : "Today's Milk Amount",
      value: metrics.todayTotalAmt,
      decimals: 0,
      prefix: '₹',
      sub: 'Auto-calculated daily total',
      icon: IndianRupee,
    },
    {
      label: 'Morning Attendance',
      value: metrics.morningPresent,
      decimals: 0,
      suffix: isCustomerScoped ? '' : ` / ${metrics.activeCount}`,
      sub: `${formatLitres(metrics.todayMorningL)} collected`,
      icon: Sun,
    },
    {
      label: 'Evening Attendance',
      value: metrics.eveningPresent,
      decimals: 0,
      suffix: isCustomerScoped ? '' : ` / ${metrics.activeCount}`,
      sub: `${formatLitres(metrics.todayEveningL)} collected`,
      icon: Moon,
    },
    {
      label: isCustomerScoped ? 'My Monthly Milk' : 'Monthly Milk Collection',
      value: metrics.monthlyL,
      decimals: 1,
      suffix: ' L',
      sub: `Month ${currentMonthPrefix}`,
      icon: CalendarCheck,
    },
    {
      label: isCustomerScoped ? 'My Monthly Bill' : 'Monthly Revenue',
      value: metrics.monthlyRev,
      decimals: 0,
      prefix: '₹',
      sub: 'Accumulated monthly billing',
      icon: TrendingUp,
    },
    {
      label: 'Pending Entries',
      value: metrics.pendingEntries,
      decimals: 0,
      sub: metrics.pendingEntries === 0 ? 'All sessions marked' : 'Unmarked today sessions',
      icon: AlertCircle,
      ...(isCustomerScoped ? {} : { action: () => onNavigateTab('daily') }),
    },
  ];
  const kpis = allKpis;

  return (
    <div className="space-y-7">
      {/* 3D Spatial Hero Banner inside Dashboard */}
      <SpatialGlassCard className="p-6 sm:p-8" tiltStrength={3}>
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
          <div className="md:col-span-8">
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#F2B830]">
              {isCustomerScoped
                ? `My Milk Account · ${customerId} · ${todayKey}`
                : `Live Spatial Overview · ${todayKey}`}
            </p>
            <h2 className="mt-2 font-editorial text-3xl font-bold text-[#FAF6EE] sm:text-4xl">
              {isCustomerScoped
                ? `${db.customers?.[0]?.name || 'Customer'} · Milk Passbook`
                : 'Collection & Attendance Telemetry'}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[#FAF6EE]/75">
              {isCustomerScoped
                ? 'Your personal morning and evening milk deliveries, quantities, and monthly bill — strictly scoped to your Customer ID.'
                : 'Real-time morning and evening milk collection metrics synchronized with your persistent Sambasiva Dairy database.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {!isCustomerScoped && (
                <button
                  onClick={() => onNavigateTab('daily')}
                  className="cursor-pointer rounded-full border border-[#F2B830]/40 bg-gradient-to-b from-[#B31922] to-[#7E1218] px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FAF6EE] shadow-md transition hover:scale-[1.03]"
                >
                  Open Daily Attendance
                </button>
              )}
              <button
                onClick={() => onNavigateTab('reports')}
                className="vision-pill-btn cursor-pointer rounded-full px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FAF6EE] transition hover:bg-white/25"
              >
                {isCustomerScoped ? 'My Monthly Report' : 'Monthly Reports'}
              </button>
              {isCustomerScoped && (
                <button
                  onClick={() => onNavigateTab('history')}
                  className="vision-pill-btn cursor-pointer rounded-full px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FAF6EE] transition hover:bg-white/25"
                >
                  My Delivery History
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-center md:col-span-4">
            <ThreeSpatialDroplet className="h-[190px] w-[240px]" />
          </div>
        </div>
      </SpatialGlassCard>

      {/* 8 Animated 3D Glass KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              onClick={card.action}
              className={card.action ? 'cursor-pointer' : ''}
            >
              <SpatialGlassCard className="h-full p-5 transition-transform hover:-translate-y-1" tiltStrength={6}>
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                    {card.label}
                  </p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-[#F2B830]">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-3 font-editorial text-3xl font-bold text-[#FAF6EE] sm:text-4xl">
                  <AnimatedCounter
                    value={card.value}
                    prefix={card.prefix}
                    suffix={card.suffix}
                    decimals={card.decimals}
                  />
                </p>
                <p className="mt-1.5 text-xs text-[#FAF6EE]/65">{card.sub}</p>
              </SpatialGlassCard>
            </div>
          );
        })}
      </div>

      {/* 4 Interactive Animated Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DailyCollectionChart daysData={metrics.daysData} />
        <MonthlyRevenueChart daysData={metrics.daysData} />
        <WeeklyCollectionChart weeklyData={metrics.weeks} />
        {!isCustomerScoped && <CustomerConsumptionChart customerTotals={metrics.customerTotals} />}
      </div>
    </div>
  );
}
