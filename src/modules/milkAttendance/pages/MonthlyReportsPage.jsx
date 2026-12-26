import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarRange,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Lock,
  Sparkles,
} from 'lucide-react';
import SpatialGlassCard from '../../../components/SpatialGlassCard';
import AnimatedCounter from '../components/AnimatedCounter';
import DayWiseMonthGrid from '../components/DayWiseMonthGrid';
import {
  CustomerConsumptionChart,
  DailyCollectionChart,
} from '../components/SpatialCharts';
import {
  computeCustomerMonthlyBilling,
  formatINR,
  formatLitres,
  getMonthDays,
} from '../services/milkPricing';
import {
  exportCustomerStatementPdf,
  exportMonthlyReportExcel,
  exportMonthlyReportPdf,
} from '../services/reportExport';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export default function MonthlyReportsPage({
  db,
  isAdmin,
  allowCustomerPdf = false,
  onSaveRecord,
  onClearDay,
  notify,
}) {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedCustomerId, setSelectedCustomerId] = useState('ALL');

  const monthPrefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const monthLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;

  const yearOptions = useMemo(() => {
    const years = new Set([now.getFullYear(), now.getFullYear() - 1, now.getFullYear() + 1]);
    (db.attendanceRecords || []).forEach((r) => {
      const y = Number(r.date?.slice(0, 4));
      if (Number.isFinite(y) && y > 2000) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [db.attendanceRecords]);

  const monthDays = useMemo(
    () => getMonthDays(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  );

  const monthRecords = useMemo(() => {
    return (db.attendanceRecords || []).filter(
      (r) =>
        r.date?.startsWith(monthPrefix) &&
        (selectedCustomerId === 'ALL' || r.customerId === selectedCustomerId)
    );
  }, [db.attendanceRecords, monthPrefix, selectedCustomerId]);

  const customerMap = useMemo(() => {
    const map = {};
    (db.customers || []).forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [db.customers]);

  const { customerRows, totals } = useMemo(() => {
    const targetCustomers =
      selectedCustomerId === 'ALL'
        ? db.customers || []
        : (db.customers || []).filter((c) => c.id === selectedCustomerId);

    const rows = targetCustomers.map((customer) => {
      let morningDays = 0;
      let eveningDays = 0;
      let morningLitres = 0;
      let eveningLitres = 0;
      let morningAmount = 0;
      let eveningAmount = 0;
      const dailyByDate = {};

      monthRecords
        .filter((r) => r.customerId === customer.id)
        .forEach((rec) => {
          if (!dailyByDate[rec.date]) {
            dailyByDate[rec.date] = { morning: null, evening: null };
          }
          dailyByDate[rec.date][rec.session] = rec;

          if (rec.present) {
            const qty = Number(rec.litres || 0);
            const amt = Number(rec.price || 0);
            if (rec.session === 'morning') {
              morningDays += 1;
              morningLitres += qty;
              morningAmount += amt;
            } else {
              eveningDays += 1;
              eveningLitres += qty;
              eveningAmount += amt;
            }
          }
        });

      return {
        customer,
        morningDays,
        eveningDays,
        morningLitres,
        eveningLitres,
        morningAmount,
        eveningAmount,
        totalLitres: morningLitres + eveningLitres,
        totalAmount: morningAmount + eveningAmount,
        dailyByDate,
      };
    });

    const agg = rows.reduce(
      (acc, r) => ({
        morningDays: acc.morningDays + r.morningDays,
        eveningDays: acc.eveningDays + r.eveningDays,
        morningLitres: acc.morningLitres + r.morningLitres,
        eveningLitres: acc.eveningLitres + r.eveningLitres,
        totalLitres: acc.totalLitres + r.totalLitres,
        totalAmount: acc.totalAmount + r.totalAmount,
      }),
      {
        morningDays: 0,
        eveningDays: 0,
        morningLitres: 0,
        eveningLitres: 0,
        totalLitres: 0,
        totalAmount: 0,
      }
    );

    return {
      customerRows: rows.sort((a, b) => b.totalLitres - a.totalLitres),
      totals: agg,
    };
  }, [db.customers, monthRecords, selectedCustomerId]);

  const dailyChartData = useMemo(() => {
    const byDate = {};
    monthDays.forEach((d) => {
      byDate[d.dateKey] = {
        dateKey: d.dateKey,
        label: String(d.day),
        morningLitres: 0,
        eveningLitres: 0,
        amount: 0,
      };
    });

    monthRecords.forEach((rec) => {
      if (!rec.present || !byDate[rec.date]) return;
      if (rec.session === 'morning') {
        byDate[rec.date].morningLitres += Number(rec.litres || 0);
      } else {
        byDate[rec.date].eveningLitres += Number(rec.litres || 0);
      }
      byDate[rec.date].amount += Number(rec.price || 0);
    });

    const allDays = Object.values(byDate);
    // Keep chart compact & scannable (up to last 15 active/current days)
    const active = allDays.filter((d) => d.morningLitres > 0 || d.eveningLitres > 0);
    return (active.length > 0 ? active : allDays).slice(-14);
  }, [monthDays, monthRecords]);

  const dailyExportRows = useMemo(() => {
    return [...monthRecords]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((rec) => ({
        ...rec,
        customerName: customerMap[rec.customerId]?.name || rec.customerId,
      }));
  }, [monthRecords, customerMap]);

  const handleExportPdf = () => {
    if (!isAdmin && !allowCustomerPdf) return;
    try {
      if (allowCustomerPdf && db.customers?.[0]) {
        const cust = db.customers[0];
        const billing = computeCustomerMonthlyBilling({
          customerId: cust.id,
          attendanceRecords: db.attendanceRecords || [],
          payments: db.payments || [],
          year: selectedYear,
          monthIndex: selectedMonth,
        });
        exportCustomerStatementPdf({
          customer: cust,
          monthLabel,
          billing,
          dairyName: db.settings?.dairyName || 'Sambasiva Dairy',
        });
        notify?.('success', `Downloaded statement PDF for ${monthLabel}`);
        return;
      }
      exportMonthlyReportPdf({
        monthLabel:
          selectedCustomerId === 'ALL'
            ? monthLabel
            : `${monthLabel} (${customerMap[selectedCustomerId]?.name || selectedCustomerId})`,
        customerRows,
        totals,
      });
      notify?.('success', `Downloaded PDF report for ${monthLabel}`);
    } catch (err) {
      notify?.('error', err.message || 'Failed to generate PDF');
    }
  };

  const handleExportExcel = () => {
    if (!isAdmin) return;
    try {
      exportMonthlyReportExcel({
        monthLabel,
        customerRows,
        dailyRows: dailyExportRows,
      });
      notify?.('success', `Downloaded Excel workbook for ${monthLabel}`);
    } catch (err) {
      notify?.('error', err.message || 'Failed to generate Excel');
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter & Export Controls */}
      <SpatialGlassCard className="p-5 sm:p-6" interactiveTilt={false}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F2B830]">
              Monthly Analytics & Billing
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-bold text-[#FAF6EE]">
              Monthly Attendance Reports — {monthLabel}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 py-2">
              <CalendarRange className="h-4 w-4 text-[#F2B830]" />
              <select
                aria-label="Select Month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="bg-transparent font-bold text-[#FAF6EE] focus:outline-none"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx} className="bg-[#1C120E] text-[#FAF6EE]">
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <select
              aria-label="Select Year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-bold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y} className="bg-[#1C120E] text-[#FAF6EE]">
                  {y}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 py-2">
              <Filter className="h-3.5 w-3.5 text-[#F2B830]" />
              <select
                aria-label="Filter Customer"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="max-w-[160px] bg-transparent font-bold text-[#FAF6EE] focus:outline-none"
              >
                <option value="ALL" className="bg-[#1C120E] text-[#FAF6EE]">
                  All Customers
                </option>
                {(db.customers || []).map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#1C120E] text-[#FAF6EE]">
                    {c.name} ({c.id})
                  </option>
                ))}
              </select>
            </div>

            {(isAdmin || allowCustomerPdf) ? (
              <>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F2B830]/40 bg-[#F2B830]/15 px-3.5 py-2 font-bold text-[#FFE396] transition hover:bg-[#F2B830]/25"
                >
                  <FileText className="h-4 w-4" />
                  Export PDF
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F2B830] to-[#DDA224] px-3.5 py-2 font-extrabold text-[#1E130D] transition hover:brightness-110"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    Export Excel
                  </button>
                )}
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[11px] font-bold text-[#FAF6EE]/75">
                <Lock className="h-3.5 w-3.5 text-[#F2B830]" />
                View-Only Report Access
              </span>
            )}
          </div>
        </div>
      </SpatialGlassCard>

      {/* Monthly Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Monthly Milk Collection',
            value: totals.totalLitres,
            decimals: 2,
            suffix: ' L',
            sub: `${customerRows.length} active customer(s) in report`,
          },
          {
            label: 'Monthly Payable Amount',
            value: totals.totalAmount,
            prefix: '₹',
            decimals: 0,
            sub: 'Computed from saved daily prices',
          },
          {
            label: 'Morning Session Total',
            value: totals.morningLitres,
            decimals: 2,
            suffix: ' L',
            sub: `${totals.morningDays} morning deliveries`,
          },
          {
            label: 'Evening Session Total',
            value: totals.eveningLitres,
            decimals: 2,
            suffix: ' L',
            sub: `${totals.eveningDays} evening deliveries`,
          },
        ].map((card, idx) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: idx * 0.06 }}
          >
            <SpatialGlassCard className="p-5" tiltStrength={5}>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                  {card.label}
                </span>
                <Sparkles className="h-4 w-4 text-[#F2B830]/70" />
              </div>
              <p className="mt-3 font-editorial text-3xl font-bold text-[#FAF6EE]">
                <AnimatedCounter
                  value={card.value}
                  prefix={card.prefix || ''}
                  suffix={card.suffix || ''}
                  decimals={card.decimals}
                />
              </p>
              <p className="mt-1.5 text-[11px] text-[#FAF6EE]/65">{card.sub}</p>
            </SpatialGlassCard>
          </motion.div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <DailyCollectionChart daysData={dailyChartData} />
        <CustomerConsumptionChart customerTotals={customerRows} />
      </div>

      {/* Customer Monthly Billing Summary Table */}
      <SpatialGlassCard className="overflow-hidden" interactiveTilt={false}>
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
              Customer-Wise Summary
            </p>
            <h3 className="mt-0.5 font-editorial text-xl font-bold text-[#FAF6EE]">
              Morning, Evening & Monthly Payable Breakdown
            </h3>
          </div>
          {isAdmin && (
            <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-[#FAF6EE]/65 sm:inline-flex">
              <Download className="h-3.5 w-3.5 text-[#F2B830]" />
              PDF & Excel Ready
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-black/25 text-[10px] font-bold uppercase tracking-[0.18em] text-[#F2B830]">
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Morning (Days / Qty)</th>
                <th className="px-4 py-3.5">Evening (Days / Qty)</th>
                <th className="px-4 py-3.5">Monthly Milk</th>
                <th className="px-5 py-3.5 text-right">Monthly Payable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {customerRows.map((row) => (
                <tr key={row.customer.id} className="hover:bg-white/[0.04]">
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-[#FAF6EE]">{row.customer.name}</p>
                    <p className="text-[11px] text-[#FAF6EE]/55">
                      {row.customer.id} · {row.customer.route}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-[#FAF6EE]/90">
                    <span className="font-bold">{row.morningDays}d</span> ·{' '}
                    {formatLitres(row.morningLitres)}
                  </td>
                  <td className="px-4 py-3.5 text-[#FAF6EE]/90">
                    <span className="font-bold">{row.eveningDays}d</span> ·{' '}
                    {formatLitres(row.eveningLitres)}
                  </td>
                  <td className="px-4 py-3.5 font-extrabold text-[#FAF6EE]">
                    {formatLitres(row.totalLitres)}
                  </td>
                  <td className="px-5 py-3.5 text-right text-sm font-extrabold text-[#F2B830]">
                    {formatINR(row.totalAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SpatialGlassCard>

      {/* Interactive Day-Wise Monthly Attendance Grid with Total L + Total ₹ Bill Column at End */}
      <DayWiseMonthGrid
        key={monthPrefix}
        db={db}
        isAdmin={isAdmin}
        onSaveRecord={onSaveRecord}
        onClearDay={onClearDay}
        notify={notify}
        initialMonth={monthPrefix}
      />
    </div>
  );
}
