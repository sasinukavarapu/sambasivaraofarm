import React, { useMemo, useState } from 'react';
import { Calendar, Clock, Filter, Moon, Search, Sun } from 'lucide-react';
import SpatialGlassCard from '../../../components/SpatialGlassCard';
import AnimatedCounter from '../components/AnimatedCounter';
import { formatINR, formatLitres } from '../services/milkPricing';

export default function CollectionHistoryPage({ db }) {
  const [search, setSearch] = useState('');
  const [sessionFilter, setSessionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const customerMap = useMemo(() => {
    const map = {};
    (db.customers || []).forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [db.customers]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (db.attendanceRecords || [])
      .filter((r) => {
        if (sessionFilter !== 'ALL' && r.session !== sessionFilter) return false;
        if (statusFilter === 'present' && !r.present) return false;
        if (statusFilter === 'absent' && r.present) return false;
        if (customerFilter !== 'ALL' && r.customerId !== customerFilter) return false;
        if (fromDate && r.date < fromDate) return false;
        if (toDate && r.date > toDate) return false;

        if (q) {
          const cust = customerMap[r.customerId];
          const hay = `${r.customerId} ${cust?.name || ''} ${cust?.route || ''} ${r.date} ${r.note || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        if (a.session !== b.session) return a.session === 'evening' ? -1 : 1;
        return a.customerId.localeCompare(b.customerId);
      });
  }, [
    db.attendanceRecords,
    customerMap,
    sessionFilter,
    statusFilter,
    customerFilter,
    fromDate,
    toDate,
    search,
  ]);

  const summary = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => {
        if (r.present) {
          acc.deliveredCount += 1;
          acc.totalLitres += Number(r.litres || 0);
          acc.totalAmount += Number(r.price || 0);
        } else {
          acc.absentCount += 1;
        }
        return acc;
      },
      { deliveredCount: 0, absentCount: 0, totalLitres: 0, totalAmount: 0 }
    );
  }, [filteredRecords]);

  const resetFilters = () => {
    setSearch('');
    setSessionFilter('ALL');
    setStatusFilter('ALL');
    setCustomerFilter('ALL');
    setFromDate('');
    setToDate('');
  };

  return (
    <div className="space-y-6">
      <SpatialGlassCard className="p-5 sm:p-6" interactiveTilt={false}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F2B830]">
              Permanent Audit Trail
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-bold text-[#FAF6EE]">
              Collection History ({filteredRecords.length} entries)
            </h2>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="vision-pill-btn self-start rounded-xl px-3.5 py-2 text-xs font-bold text-[#FAF6EE] lg:self-auto"
          >
            Reset Filters
          </button>
        </div>

        {/* Multi-criteria Filter Bar */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 text-xs">
          <label className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FAF6EE]/45" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, route, note..."
              className="w-full rounded-xl border border-white/15 bg-black/30 py-2 pl-9 pr-3 font-semibold text-[#FAF6EE] placeholder:text-[#FAF6EE]/40 focus:border-[#F2B830] focus:outline-none"
            />
          </label>

          <select
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
            aria-label="Filter by customer"
            className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-semibold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
          >
            <option value="ALL" className="bg-[#1C120E]">
              All Customers
            </option>
            {(db.customers || []).map((c) => (
              <option key={c.id} value={c.id} className="bg-[#1C120E]">
                {c.name} ({c.id})
              </option>
            ))}
          </select>

          <select
            value={sessionFilter}
            onChange={(e) => setSessionFilter(e.target.value)}
            aria-label="Filter by session"
            className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-semibold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
          >
            <option value="ALL" className="bg-[#1C120E]">
              All Sessions
            </option>
            <option value="morning" className="bg-[#1C120E]">
              Morning Only
            </option>
            <option value="evening" className="bg-[#1C120E]">
              Evening Only
            </option>
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
            className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-semibold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
          />

          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
            className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-semibold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
          />
        </div>

        {/* Quick Status Filter + Totals */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs">
          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-[#F2B830]" />
            {[
              { id: 'ALL', label: 'All Records' },
              { id: 'present', label: 'Milk Supplied' },
              { id: 'absent', label: 'No Milk' },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                className={`rounded-lg px-3 py-1 font-bold transition ${
                  statusFilter === chip.id
                    ? 'bg-[#F2B830] text-[#1E130D]'
                    : 'bg-white/5 text-[#FAF6EE]/75 hover:bg-white/10'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-5 font-bold">
            <span className="text-[#FAF6EE]/80">
              Delivered: <span className="text-emerald-300">{summary.deliveredCount}</span>
            </span>
            <span className="text-[#FAF6EE]/80">
              Volume:{' '}
              <span className="text-[#FAF6EE]">
                <AnimatedCounter value={summary.totalLitres} decimals={2} suffix=" L" />
              </span>
            </span>
            <span className="text-[#FAF6EE]/80">
              Revenue:{' '}
              <span className="text-[#F2B830]">
                <AnimatedCounter value={summary.totalAmount} prefix="₹" decimals={0} />
              </span>
            </span>
          </div>
        </div>
      </SpatialGlassCard>

      {/* Historical Log Table */}
      <SpatialGlassCard className="overflow-hidden" interactiveTilt={false}>
        <div className="max-h-[60vh] overflow-x-auto overflow-y-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#1B120F]/95 text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
              <tr className="border-b border-white/10">
                <th className="px-5 py-3.5">Date</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Session</th>
                <th className="px-4 py-3.5">Attendance</th>
                <th className="px-4 py-3.5">Quantity</th>
                <th className="px-4 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Updated / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-[#FAF6EE]/60">
                    No collection records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.slice(0, 200).map((rec) => {
                  const cust = customerMap[rec.customerId];
                  return (
                    <tr key={rec.id || `${rec.date}-${rec.customerId}-${rec.session}`} className="hover:bg-white/[0.04]">
                      <td className="px-5 py-3 font-semibold text-[#FAF6EE]">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#F2B830]" />
                          {rec.date}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#FAF6EE]">{cust?.name || rec.customerId}</p>
                        <p className="text-[11px] text-[#FAF6EE]/50">{rec.customerId}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            rec.session === 'morning'
                              ? 'bg-amber-200/15 text-amber-100'
                              : 'bg-indigo-400/15 text-indigo-200'
                          }`}
                        >
                          {rec.session === 'morning' ? (
                            <Sun className="h-3 w-3 text-[#F2B830]" />
                          ) : (
                            <Moon className="h-3 w-3 text-indigo-300" />
                          )}
                          {rec.session}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {rec.present ? (
                          <span className="rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            Supplied
                          </span>
                        ) : (
                          <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-bold text-[#FAF6EE]/55">
                            No Milk
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-bold text-[#FAF6EE]">
                        {rec.present ? formatLitres(rec.litres) : '0 L'}
                      </td>
                      <td className="px-4 py-3 font-bold text-[#F2B830]">
                        {rec.present ? formatINR(rec.price) : '₹0'}
                        {rec.customPriceOverride && (
                          <span className="ml-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-[#FAF6EE]/75">
                            Custom
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-[11px] text-[#FAF6EE]/65">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 opacity-60" />
                          {rec.updatedAt ? new Date(rec.updatedAt).toLocaleString('en-IN') : 'Saved'}
                        </span>
                        {rec.note ? ` · ${rec.note}` : ''}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </SpatialGlassCard>
    </div>
  );
}
