import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  Droplets,
  FileDown,
  IndianRupee,
  Moon,
  Receipt,
  Sun,
  Wallet,
} from 'lucide-react';
import { assetUrl } from '../../../utils/assetUrl';
import {
  computeCustomerMonthlyBilling,
  formatINR,
  formatLitres,
  toDateKey,
} from '../services/milkPricing';
import { exportCustomerStatementPdf } from '../services/reportExport';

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

const PAYMENT_BADGE = {
  paid: {
    label: 'Paid',
    dot: 'bg-emerald-500',
    pill: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    cell: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-900',
  },
  pending: {
    label: 'Pending',
    dot: 'bg-rose-500',
    pill: 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300',
    cell: 'border-rose-500/45 bg-rose-500/15 text-rose-900',
  },
  none: {
    label: 'No Delivery',
    dot: 'bg-neutral-400',
    pill: 'border-neutral-400/35 bg-neutral-500/10 text-neutral-600',
    cell: 'border-black/10 bg-white/75 text-neutral-500',
  },
};

export default function CustomerPrivatePortalPage({
  customer,
  attendanceRecords = [],
  payments = [],
  dairyName = 'Sambasiva Dairy',
  initialView = 'dashboard', // 'dashboard' | 'attendance'
  notify,
  isAdminPreview = false,
}) {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(() => toDateKey(now));
  const [viewMode, setViewMode] = useState(initialView);

  const monthLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;

  const yearOptions = useMemo(() => {
    const set = new Set([now.getFullYear(), now.getFullYear() - 1]);
    attendanceRecords.forEach((r) => {
      const y = Number(r.date?.slice(0, 4));
      if (Number.isFinite(y) && y > 2000) set.add(y);
    });
    payments.forEach((p) => {
      const y = Number(p.paymentDate?.slice(0, 4));
      if (Number.isFinite(y) && y > 2000) set.add(y);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [attendanceRecords, payments]);

  const billing = useMemo(() => {
    if (!customer?.id) {
      return {
        monthLitres: 0,
        monthMorningLitres: 0,
        monthEveningLitres: 0,
        monthMilkCost: 0,
        previousBalance: 0,
        totalPayable: 0,
        monthPaid: 0,
        remainingBalance: 0,
        deliveredDays: 0,
        dailyRows: [],
        monthPayments: [],
      };
    }
    return computeCustomerMonthlyBilling({
      customerId: customer.id,
      attendanceRecords,
      payments,
      year: selectedYear,
      monthIndex: selectedMonth,
    });
  }, [customer?.id, attendanceRecords, payments, selectedYear, selectedMonth]);

  const firstWeekday = billing.dailyRows[0]?.weekday ?? 0;

  const selectedDay = useMemo(() => {
    return (
      billing.dailyRows.find((d) => d.date === selectedDateKey) ||
      billing.dailyRows[billing.dailyRows.length - 1] ||
      null
    );
  }, [billing.dailyRows, selectedDateKey]);

  const shiftMonth = (delta) => {
    const next = new Date(selectedYear, selectedMonth + delta, 1);
    setSelectedYear(next.getFullYear());
    setSelectedMonth(next.getMonth());
    setSelectedDateKey(toDateKey(next));
  };

  const handleDownloadPdf = () => {
    if (!customer) return;
    try {
      exportCustomerStatementPdf({
        customer,
        monthLabel,
        billing,
        dairyName,
      });
      notify?.('success', `Downloaded ${monthLabel} PDF statement for ${customer.name}`);
    } catch (err) {
      notify?.('error', err.message || 'Could not export PDF statement');
    }
  };

  if (!customer) {
    return (
      <div className="rounded-3xl border border-[#F2B830]/35 bg-[#14110F] p-8 text-center text-[#FFFDF8]">
        <p className="font-editorial text-2xl font-bold">Customer Profile Unavailable</p>
        <p className="mt-2 text-sm text-[#FFFDF8]/70">
          No customer record was linked to this session. Please contact Sambasiva Dairy admin.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Branded Black, White & Golden-Yellow Customer Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="overflow-hidden rounded-[2rem] border border-[#F2B830]/40 bg-gradient-to-br from-[#14110F] via-[#1B1612] to-[#0D0B09] p-6 text-[#FFFDF8] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.5)] sm:p-8"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <img
              src={assetUrl('assets/sambasiva-icon.jpg')}
              alt="Sambasiva Dairy"
              className="h-14 w-14 shrink-0 rounded-2xl border-2 border-[#F2B830] object-cover object-top shadow-lg"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#F2B830] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#14110F]">
                  {customer.id}
                </span>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFFDF8]/90">
                  {monthLabel}
                </span>
                {isAdminPreview && (
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                    Admin Customer View
                  </span>
                )}
              </div>
              <h2 className="mt-2 font-editorial text-2xl font-bold tracking-tight text-[#FFFDF8] sm:text-3xl">
                Welcome, {customer.name}
              </h2>
              <p className="mt-1 text-xs text-[#FFFDF8]/70 sm:text-sm">
                {customer.route || 'Sambasiva Dawn Delivery'}
                {customer.phone ? ` · ${customer.phone}` : ''}
              </p>
            </div>
          </div>

          {/* Month Selector & Download PDF */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-xl border border-[#F2B830]/35 bg-white/5 p-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="cursor-pointer rounded-lg p-2 text-[#FFFDF8]/80 transition hover:bg-white/10 hover:text-[#F2B830]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <select
                aria-label="Select Month"
                value={selectedMonth}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setSelectedMonth(m);
                  setSelectedDateKey(`${selectedYear}-${String(m + 1).padStart(2, '0')}-01`);
                }}
                className="bg-transparent px-2 py-1 text-xs font-bold text-[#FFFDF8] focus:outline-none"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx} className="bg-[#14110F] text-[#FFFDF8]">
                    {m}
                  </option>
                ))}
              </select>
              <select
                aria-label="Select Year"
                value={selectedYear}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  setSelectedYear(y);
                  setSelectedDateKey(`${y}-${String(selectedMonth + 1).padStart(2, '0')}-01`);
                }}
                className="bg-transparent px-2 py-1 text-xs font-bold text-[#F2B830] focus:outline-none"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y} className="bg-[#14110F] text-[#FFFDF8]">
                    {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="cursor-pointer rounded-lg p-2 text-[#FFFDF8]/80 transition hover:bg-white/10 hover:text-[#F2B830]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#F2B830] px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.12em] text-[#14110F] shadow-[0_10px_24px_rgba(242,184,48,0.3)] transition hover:brightness-110 active:scale-[0.98]"
            >
              <FileDown className="h-4 w-4" />
              <span>Download Bill PDF</span>
            </button>
          </div>
        </div>

        {/* Sub-view switcher for mobile-friendly simplicity */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          {[
            { id: 'dashboard', label: 'Billing Summary & Calendar' },
            { id: 'attendance', label: 'Daily Attendance Table' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition ${
                viewMode === tab.id
                  ? 'bg-[#FFFDF8] text-[#14110F]'
                  : 'border border-white/20 bg-white/5 text-[#FFFDF8]/80 hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* 4 Key Monthly Billing & Milk KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl border border-[#F2B830]/35 bg-[#FFFDF8] p-5 text-[#14110F] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#9A5B06]">
              Milk Received ({monthLabel})
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#14110F] text-[#F2B830]">
              <Droplets className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-editorial text-3xl font-bold">{formatLitres(billing.monthLitres)}</p>
          <p className="mt-1 text-xs text-neutral-600">
            Morning {formatLitres(billing.monthMorningLitres)} · Evening {formatLitres(billing.monthEveningLitres)} ({billing.deliveredDays} days)
          </p>
        </div>

        <div className="rounded-3xl border border-[#F2B830]/35 bg-[#FFFDF8] p-5 text-[#14110F] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#9A5B06]">
              Total Amount Payable
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#14110F] text-[#F2B830]">
              <IndianRupee className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-editorial text-3xl font-bold">{formatINR(billing.totalPayable)}</p>
          <p className="mt-1 text-xs text-neutral-600">
            Month milk {formatINR(billing.monthMilkCost)}
            {billing.previousBalance > 0 ? ` + Prev due ${formatINR(billing.previousBalance)}` : ''}
          </p>
        </div>

        <div className="rounded-3xl border border-emerald-500/35 bg-[#FFFDF8] p-5 text-[#14110F] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-emerald-700">
              Total Amount Paid
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-editorial text-3xl font-bold text-emerald-700">
            {formatINR(billing.monthPaid)}
          </p>
          <p className="mt-1 text-xs text-neutral-600">
            {billing.monthPayments.length} payment(s) recorded in {MONTH_NAMES[selectedMonth]}
          </p>
        </div>

        <div
          className={`rounded-3xl border p-5 shadow-sm ${
            billing.remainingBalance === 0
              ? 'border-emerald-500/40 bg-emerald-50/70 text-emerald-950'
              : 'border-rose-500/40 bg-[#FFFDF8] text-[#14110F]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[10px] font-extrabold uppercase tracking-[0.2em] ${
                billing.remainingBalance === 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              Remaining Balance
            </span>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full text-white ${
                billing.remainingBalance === 0 ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`mt-3 font-editorial text-3xl font-bold ${
              billing.remainingBalance === 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatINR(billing.remainingBalance)}
          </p>
          <p className="mt-1 text-xs text-neutral-600">
            {billing.remainingBalance === 0 ? 'All dues cleared for this month' : 'Pending settlement'}
          </p>
        </div>
      </div>

      {/* Interactive Monthly Calendar + Day Detail + Payment Receipts */}
      {viewMode === 'dashboard' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-[#F2B830]/35 bg-[#FFFDF8] p-6 text-[#14110F] shadow-sm lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#9A5B06]">
                  Interactive Attendance Calendar
                </p>
                <h3 className="font-editorial text-2xl font-bold">{monthLabel}</h3>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Paid
                </span>
                <span className="inline-flex items-center gap-1.5 text-rose-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Pending
                </span>
                <span className="inline-flex items-center gap-1.5 text-neutral-500">
                  <span className="h-2.5 w-2.5 rounded-full bg-neutral-400" />
                  No Delivery
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-extrabold uppercase tracking-wider text-neutral-500">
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
              {billing.dailyRows.map((d) => {
                const st = PAYMENT_BADGE[d.paymentStatus] || PAYMENT_BADGE.none;
                const isSelected = selectedDay?.date === d.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSelectedDateKey(d.date)}
                    className={`flex min-h-[58px] cursor-pointer flex-col items-center justify-between rounded-xl border p-1.5 text-xs transition sm:min-h-[66px] ${
                      st.cell
                    } ${isSelected ? 'ring-2 ring-[#14110F] ring-offset-1' : 'hover:brightness-95'}`}
                  >
                    <span className="font-extrabold">{d.day}</span>
                    {d.delivered ? (
                      <span className="text-[10px] font-bold leading-tight">
                        {formatLitres(d.totalLitres)}
                      </span>
                    ) : (
                      <span className="text-[9px] opacity-65">—</span>
                    )}
                    <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Breakdown + Payments */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-3xl border border-[#F2B830]/40 bg-[#14110F] p-6 text-[#FFFDF8] shadow-sm">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#F2B830]">
                Day Details
              </p>
              <h3 className="mt-1 font-editorial text-2xl font-bold">
                {selectedDay ? selectedDay.date : monthLabel}
              </h3>

              {selectedDay ? (
                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                    <span className="inline-flex items-center gap-2 text-[#FFFDF8]/80">
                      <Sun className="h-4 w-4 text-[#F2B830]" />
                      Morning Milk
                    </span>
                    <span className="font-extrabold">
                      {formatLitres(selectedDay.morningLitres)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                    <span className="inline-flex items-center gap-2 text-[#FFFDF8]/80">
                      <Moon className="h-4 w-4 text-[#F2B830]" />
                      Evening Milk
                    </span>
                    <span className="font-extrabold">
                      {formatLitres(selectedDay.eveningLitres)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                    <span className="inline-flex items-center gap-2 text-[#FFFDF8]/80">
                      <CalendarCheck2 className="h-4 w-4 text-[#F2B830]" />
                      Daily Total &amp; Cost
                    </span>
                    <span className="font-extrabold text-[#F2B830]">
                      {formatLitres(selectedDay.totalLitres)} · {formatINR(selectedDay.amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                    <span className="inline-flex items-center gap-2 text-[#FFFDF8]/80">
                      <Clock3 className="h-4 w-4 text-[#F2B830]" />
                      Payment Status
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-bold ${
                        (PAYMENT_BADGE[selectedDay.paymentStatus] || PAYMENT_BADGE.none).pill
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          (PAYMENT_BADGE[selectedDay.paymentStatus] || PAYMENT_BADGE.none).dot
                        }`}
                      />
                      {(PAYMENT_BADGE[selectedDay.paymentStatus] || PAYMENT_BADGE.none).label}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Payment Receipts for the Selected Month */}
            <div className="rounded-3xl border border-[#F2B830]/35 bg-[#FFFDF8] p-6 text-[#14110F] shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#9A5B06]">
                    Payment Ledger
                  </p>
                  <h3 className="font-editorial text-xl font-bold">
                    Payments in {MONTH_NAMES[selectedMonth]}
                  </h3>
                </div>
                <Receipt className="h-5 w-5 text-[#9A5B06]" />
              </div>

              {billing.monthPayments.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-5 text-center text-xs text-neutral-600">
                  No payments recorded in {monthLabel} yet.
                </p>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {billing.monthPayments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-2xl border border-emerald-500/25 bg-emerald-50/50 px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#14110F]">
                          {p.paymentDate} ·{' '}
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CreditCard className="h-3 w-3" />
                            {p.paymentMethod}
                          </span>
                        </p>
                        {p.transactionReference && (
                          <p className="text-[11px] text-neutral-600">
                            Ref: {p.transactionReference}
                          </p>
                        )}
                      </div>
                      <span className="text-sm font-extrabold text-emerald-700">
                        {formatINR(p.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clean Daily Attendance & Payment Table (shown in both views or dedicated table tab) */}
      <div className="overflow-hidden rounded-3xl border border-[#F2B830]/35 bg-[#FFFDF8] text-[#14110F] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-[#14110F] px-6 py-4 text-[#FFFDF8]">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#F2B830]">
              Daily Milk &amp; Payment Statement
            </p>
            <h3 className="font-editorial text-xl font-bold">
              {customer.name} ({customer.id}) · {monthLabel}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              Paid
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              Pending
            </span>
            <span className="inline-flex items-center gap-1.5 text-neutral-300">
              <span className="h-2.5 w-2.5 rounded-full bg-neutral-400" />
              No Delivery
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 bg-amber-50/70 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#7A4704]">
                <th className="px-5 py-3.5">Date</th>
                <th className="px-4 py-3.5">Morning (L)</th>
                <th className="px-4 py-3.5">Evening (L)</th>
                <th className="px-4 py-3.5">Total Qty</th>
                <th className="px-4 py-3.5">Daily Amount</th>
                <th className="px-5 py-3.5 text-right">Payment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {billing.dailyRows.map((row) => {
                const badge = PAYMENT_BADGE[row.paymentStatus] || PAYMENT_BADGE.none;
                return (
                  <tr key={row.date} className="hover:bg-amber-50/35">
                    <td className="px-5 py-3 font-bold text-[#14110F]">
                      {row.date}{' '}
                      <span className="ml-1 text-[11px] font-normal text-neutral-500">
                        ({row.shortLabel})
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-neutral-800">
                      {row.delivered ? formatLitres(row.morningLitres) : '—'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-neutral-800">
                      {row.delivered ? formatLitres(row.eveningLitres) : '—'}
                    </td>
                    <td className="px-4 py-3 font-extrabold text-[#14110F]">
                      {row.delivered ? formatLitres(row.totalLitres) : '0 L'}
                    </td>
                    <td className="px-4 py-3 font-extrabold text-[#9A5B06]">
                      {row.delivered ? formatINR(row.amount) : '₹0'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${badge.pill}`}
                      >
                        <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
