import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownAZ,
  ArrowUpZA,
  Calendar,
  Edit3,
  History,
  Lock,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import SpatialGlassCard from '../../../components/SpatialGlassCard';
import { formatINR, formatLitres } from '../services/milkPricing';
import {
  buildCustomerViewerEmail,
  sanitizeNumber,
  sanitizePhone,
  sanitizeText,
} from '../../../utils/sanitize';

const EMPTY_FORM = {
  name: '',
  phone: '',
  route: 'Route A · Vijayawada',
  defaultMorningLitres: '1',
  defaultEveningLitres: '0.5',
  pin: '',
  active: true,
};

export default function CustomerManagementPage({
  db,
  isAdmin,
  onCreateCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  notify,
}) {
  const [search, setSearch] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit' | null
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickAddress, setQuickAddress] = useState('');
  const [quickPin, setQuickPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [historyCustomer, setHistoryCustomer] = useState(null);

  const customerStatsMap = useMemo(() => {
    const map = {};
    (db.attendanceRecords || []).forEach((r) => {
      if (!r.present) return;
      if (!map[r.customerId]) {
        map[r.customerId] = { sessions: 0, totalLitres: 0, totalAmount: 0 };
      }
      map[r.customerId].sessions += 1;
      map[r.customerId].totalLitres += Number(r.litres || 0);
      map[r.customerId].totalAmount += Number(r.price || 0);
    });
    return map;
  }, [db.attendanceRecords]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (db.customers || []).filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.route || '').toLowerCase().includes(q)
    );
    list.sort((a, b) => {
      const cmp = a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [db.customers, search, sortAsc]);

  const historyRecords = useMemo(() => {
    if (!historyCustomer) return [];
    return (db.attendanceRecords || [])
      .filter((r) => r.customerId === historyCustomer.id)
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.session === 'evening' ? -1 : 1;
      });
  }, [db.attendanceRecords, historyCustomer]);

  const openAddModal = () => {
    if (!isAdmin) return;
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalMode('add');
  };

  const openEditModal = (customer) => {
    if (!isAdmin) return;
    setEditingId(customer.id);
    setForm({
      name: customer.name || '',
      phone: customer.phone || '',
      route: customer.route || 'Route A · Vijayawada',
      defaultMorningLitres: String(customer.defaultMorningLitres ?? 1),
      defaultEveningLitres: String(customer.defaultEveningLitres ?? 0.5),
      pin: '',
      active: customer.active !== false,
    });
    setModalMode('edit');
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!form.name.trim()) {
      notify?.('error', 'Customer name is required');
      return;
    }

    const cleanPin = String(form.pin || '').trim();
    if (cleanPin && cleanPin.length < 4) {
      notify?.('error', 'Customer Viewer Password / PIN must be at least 4 characters');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: sanitizeText(form.name, 80),
        phone: sanitizePhone(form.phone),
        route: sanitizeText(form.route || 'Route A · Vijayawada', 120),
        defaultMorningLitres: sanitizeNumber(form.defaultMorningLitres, { min: 0, max: 100 }),
        defaultEveningLitres: sanitizeNumber(form.defaultEveningLitres, { min: 0, max: 100 }),
        active: Boolean(form.active),
        ...(cleanPin ? { pin: cleanPin } : {}),
      };

      if (modalMode === 'add') {
        const created = await onCreateCustomer(payload);
        const loginEmail = buildCustomerViewerEmail(created.name, created.id);
        const pinMsg = created._assignedPin ? ` / ${created._assignedPin}` : '';
        notify?.('success', `Customer ${created.name} (${created.id}) created · Login: ${loginEmail}${pinMsg}`);
      } else if (modalMode === 'edit' && editingId) {
        const updated = await onUpdateCustomer(editingId, payload);
        const loginEmail = buildCustomerViewerEmail(updated.name, updated.id);
        notify?.(
          'success',
          `Updated ${updated.name} · Login: ${loginEmail}${cleanPin ? ` / ${cleanPin}` : ''}`
        );
      }
      setModalMode(null);
    } catch (err) {
      notify?.('error', err.message || 'Could not save customer');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !isAdmin) return;
    setSaving(true);
    try {
      await onDeleteCustomer(deleteTarget.id);
      notify?.('success', `Deleted ${deleteTarget.name} and associated records`);
      setDeleteTarget(null);
    } catch (err) {
      notify?.('error', err.message || 'Delete failed');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAddCustomer = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanName = sanitizeText(quickName, 80);
    if (!cleanName || cleanName.length < 2) {
      notify?.('error', 'Valid customer name is required');
      return;
    }
    const cleanQuickPin = String(quickPin || '').trim();
    if (cleanQuickPin && cleanQuickPin.length < 4) {
      notify?.('error', 'Viewer PIN must be at least 4 characters');
      return;
    }
    setSaving(true);
    try {
      const created = await onCreateCustomer({
        name: cleanName,
        phone: sanitizePhone(quickPhone || '0000000000'),
        route: sanitizeText(quickAddress || 'Route A · Vijayawada', 120),
        defaultMorningLitres: 1,
        defaultEveningLitres: 0.5,
        active: true,
        ...(cleanQuickPin ? { pin: cleanQuickPin } : {}),
      });
      setQuickName('');
      setQuickPhone('');
      setQuickAddress('');
      setQuickPin('');
      const loginEmail = buildCustomerViewerEmail(created.name, created.id);
      const pinMsg = created._assignedPin ? ` / ${created._assignedPin}` : '';
      notify?.('success', `Added ${created.name} (${created.id}) · Login: ${loginEmail}${pinMsg}`);
    } catch (err) {
      notify?.('error', err.message || 'Could not add customer');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search, Sort & Add Toolbar */}
      <SpatialGlassCard className="p-5 sm:p-6" interactiveTilt={false}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F2B830]">
              Member Directory
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-bold text-[#FAF6EE]">
              Customer Management ({filteredCustomers.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FAF6EE]/45" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, ID, phone..."
                className="w-full rounded-xl border border-white/15 bg-black/30 py-2 pl-9 pr-3 text-xs font-semibold text-[#FAF6EE] placeholder:text-[#FAF6EE]/40 focus:border-[#F2B830] focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={() => setSortAsc((prev) => !prev)}
              className="vision-pill-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#FAF6EE] transition hover:scale-[1.02] active:scale-[0.98]"
            >
              {sortAsc ? (
                <>
                  <ArrowDownAZ className="h-4 w-4 text-[#F2B830]" />
                  A–Z
                </>
              ) : (
                <>
                  <ArrowUpZA className="h-4 w-4 text-[#F2B830]" />
                  Z–A
                </>
              )}
            </button>

            {isAdmin ? (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F2B830] to-[#DDA224] px-4 py-2 text-xs font-extrabold text-[#1E130D] shadow-[0_10px_24px_rgba(242,184,48,0.28)] transition hover:brightness-110 active:scale-[0.97]"
              >
                <Plus className="h-4 w-4" />
                Add New Customer
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/25 bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-200">
                <Lock className="h-3.5 w-3.5" />
                Read-Only Viewer
              </span>
            )}
          </div>
        </div>
      </SpatialGlassCard>

      {/* Quick Manage Customers Card (matches CustomerManager fast-entry workflow) */}
      {isAdmin && (
        <SpatialGlassCard className="p-5 sm:p-6" interactiveTilt={false}>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
            Quick Customer Entry
          </p>
          <form
            onSubmit={handleQuickAddCustomer}
            className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-12"
          >
            <input
              type="text"
              value={quickName}
              required
              onChange={(e) => setQuickName(e.target.value)}
              placeholder="Customer name *"
              className="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 font-semibold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none sm:col-span-3"
            />
            <input
              type="text"
              value={quickPhone}
              onChange={(e) => setQuickPhone(e.target.value)}
              placeholder="Mobile number"
              className="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 font-semibold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none sm:col-span-2"
            />
            <input
              type="text"
              value={quickAddress}
              onChange={(e) => setQuickAddress(e.target.value)}
              placeholder="Address / Route"
              className="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 font-semibold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none sm:col-span-3"
            />
            <input
              type="text"
              value={quickPin}
              onChange={(e) => setQuickPin(e.target.value)}
              placeholder="Viewer PIN (optional)"
              className="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 font-semibold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none sm:col-span-2"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#8D1319] px-4 py-2.5 font-extrabold text-[#FFFDF8] transition hover:brightness-110 disabled:opacity-60 sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
              Add Customer
            </button>
          </form>
        </SpatialGlassCard>
      )}

      {/* Customer Cards / Table */}
      <SpatialGlassCard className="overflow-hidden" interactiveTilt={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-black/25 text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                <th className="px-5 py-4">Customer</th>
                <th className="px-4 py-4">Phone & Route</th>
                <th className="px-4 py-4">Default AM / PM</th>
                <th className="px-4 py-4">Logged Milk</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#FAF6EE]/60">
                    No customers match your search filter.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((c) => {
                  const stats = customerStatsMap[c.id] || {
                    sessions: 0,
                    totalLitres: 0,
                    totalAmount: 0,
                  };
                  return (
                    <tr
                      key={c.id}
                      className="transition-colors hover:bg-white/[0.04]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 font-bold text-[#F2B830]">
                            {c.name.slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <p className="font-bold text-[#FAF6EE]">{c.name}</p>
                            <p className="text-[11px] text-[#FAF6EE]/55">
                              {c.id} ·{' '}
                              <span className="font-semibold text-[#F2B830]">
                                {buildCustomerViewerEmail(c.name, c.id)}
                              </span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#FAF6EE]/90">{c.phone || '—'}</p>
                        <p className="text-[11px] text-[#FAF6EE]/55">{c.route || 'Default Route'}</p>
                      </td>
                      <td className="px-4 py-3.5 text-[#FAF6EE]/85">
                        <span className="rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-bold">
                          AM {formatLitres(c.defaultMorningLitres)}
                        </span>{' '}
                        <span className="rounded-lg bg-amber-400/15 px-2 py-0.5 text-[11px] font-bold text-[#F2B830]">
                          PM {formatLitres(c.defaultEveningLitres)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#FAF6EE]">{formatLitres(stats.totalLitres)}</p>
                        <p className="text-[11px] text-[#F2B830]">
                          {formatINR(stats.totalAmount)} ({stats.sessions} sessions)
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            c.active !== false
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                              : 'bg-white/10 text-[#FAF6EE]/60 border border-white/15'
                          }`}
                        >
                          <UserCheck className="h-3 w-3" />
                          {c.active !== false ? 'Active' : 'Paused'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setHistoryCustomer(c)}
                            className="vision-pill-btn inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-[#FAF6EE] transition hover:bg-white/15"
                          >
                            <History className="h-3.5 w-3.5 text-[#F2B830]" />
                            History
                          </button>

                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(c)}
                                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-[#FAF6EE]/85 transition hover:border-[#F2B830]/60 hover:text-[#F2B830]"
                                aria-label={`Edit ${c.name}`}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(c)}
                                className="rounded-lg border border-rose-400/25 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/25"
                                aria-label={`Delete ${c.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </SpatialGlassCard>

      {/* Add / Edit Customer Modal */}
      <AnimatePresence>
        {modalMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="w-full max-w-md"
            >
              <SpatialGlassCard className="p-6" interactiveTilt={false}>
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
                      {modalMode === 'add' ? 'New Member' : `Edit ${editingId}`}
                    </p>
                    <h3 className="mt-0.5 font-editorial text-2xl font-bold text-[#FAF6EE]">
                      {modalMode === 'add' ? 'Add Milk Customer' : 'Update Customer Details'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalMode(null)}
                    className="rounded-full bg-white/10 p-2 text-[#FAF6EE]/75 hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleSubmitForm} className="space-y-4 text-xs">
                  <div>
                    <label className="mb-1.5 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                      Customer Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="e.g. Srinivas Rao"
                      className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={form.phone}
                        onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                        placeholder="+91 98480..."
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Route / Zone
                      </label>
                      <input
                        type="text"
                        value={form.route}
                        onChange={(e) => setForm((f) => ({ ...f, route: e.target.value }))}
                        placeholder="Route A · Vijayawada"
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1.5 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Default Morning (L)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        value={form.defaultMorningLitres}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, defaultMorningLitres: e.target.value }))
                        }
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Default Evening (L)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        value={form.defaultEveningLitres}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, defaultEveningLitres: e.target.value }))
                        }
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                      Customer Viewer Password / PIN
                    </label>
                    <input
                      type="text"
                      value={form.pin}
                      onChange={(e) => setForm((f) => ({ ...f, pin: e.target.value }))}
                      placeholder={
                        modalMode === 'add'
                          ? 'Leave blank for default: viewerSD@123'
                          : 'Leave blank to keep current password'
                      }
                      className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                    />
                    <div className="mt-2 rounded-xl border border-[#F2B830]/25 bg-black/25 px-3 py-2 text-[11px] text-[#FAF6EE]/80">
                      <p>
                        <span className="font-bold text-[#F2B830]">Login Mail:</span>{' '}
                        {buildCustomerViewerEmail(form.name, editingId || 'customer')}
                      </p>
                      <p className="mt-0.5">
                        <span className="font-bold text-[#F2B830]">Password:</span>{' '}
                        {form.pin.trim() ||
                          (modalMode === 'add' ? 'viewerSD@123' : 'Current (default: viewerSD@123)')}
                      </p>
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                      className="h-4 w-4 accent-[#F2B830]"
                    />
                    <span className="font-semibold text-[#FAF6EE]">
                      Active customer in daily attendance register
                    </span>
                  </label>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setModalMode(null)}
                      className="vision-pill-btn rounded-xl px-4 py-2 font-bold text-[#FAF6EE]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-gradient-to-r from-[#F2B830] to-[#DDA224] px-5 py-2 font-extrabold text-[#1E130D] transition hover:brightness-110 disabled:opacity-60"
                    >
                      {saving ? 'Saving...' : modalMode === 'add' ? 'Create Customer' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </SpatialGlassCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="w-full max-w-sm"
            >
              <SpatialGlassCard className="p-6" interactiveTilt={false}>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-rose-300">
                  Confirm Removal
                </p>
                <h3 className="mt-1 font-editorial text-xl font-bold text-[#FAF6EE]">
                  Delete {deleteTarget.name}?
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#FAF6EE]/75">
                  This permanently deletes <span className="font-bold">{deleteTarget.id}</span> and
                  all recorded milk attendance entries associated with this customer.
                </p>
                <div className="mt-5 flex justify-end gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    className="vision-pill-btn rounded-xl px-4 py-2 font-bold text-[#FAF6EE]"
                  >
                    Keep Customer
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={confirmDelete}
                    className="rounded-xl bg-rose-500 px-4 py-2 font-extrabold text-white hover:bg-rose-400 disabled:opacity-60"
                  >
                    {saving ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </SpatialGlassCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Individual Customer Attendance History Modal */}
      <AnimatePresence>
        {historyCustomer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              className="w-full max-w-2xl"
            >
              <SpatialGlassCard className="p-6" interactiveTilt={false}>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
                      Attendance History · {historyCustomer.id}
                    </p>
                    <h3 className="mt-0.5 font-editorial text-2xl font-bold text-[#FAF6EE]">
                      {historyCustomer.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHistoryCustomer(null)}
                    className="rounded-full bg-white/10 p-2 text-[#FAF6EE]/75 hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="max-h-[55vh] overflow-y-auto rounded-2xl border border-white/10 bg-black/25">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-[#1B120F]/95 text-[10px] font-bold uppercase tracking-wider text-[#F2B830]">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Session</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Quantity</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {historyRecords.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-[#FAF6EE]/60">
                            No attendance history logged yet for this customer.
                          </td>
                        </tr>
                      ) : (
                        historyRecords.map((rec) => (
                          <tr key={rec.id || `${rec.date}-${rec.session}`}>
                            <td className="px-4 py-2.5 font-semibold text-[#FAF6EE]">
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar className="h-3.5 w-3.5 text-[#F2B830]" />
                                {rec.date}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 capitalize text-[#FAF6EE]/80">
                              {rec.session}
                            </td>
                            <td className="px-4 py-2.5">
                              {rec.present ? (
                                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                  Delivered
                                </span>
                              ) : (
                                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[#FAF6EE]/55">
                                  No Milk
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 font-bold text-[#FAF6EE]">
                              {rec.present ? formatLitres(rec.litres) : '0 L'}
                            </td>
                            <td className="px-4 py-2.5 text-right font-bold text-[#F2B830]">
                              {rec.present ? formatINR(rec.price) : '₹0'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </SpatialGlassCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
