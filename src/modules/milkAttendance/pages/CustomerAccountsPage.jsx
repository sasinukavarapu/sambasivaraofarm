import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Ban,
  CheckCircle2,
  Eye,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import SpatialGlassCard from '../../../components/SpatialGlassCard';
import {
  createPayment,
  deletePayment,
  fetchAdminAccounts,
  updateAdminAccount,
} from '../services/milkAttendanceApi';
import {
  computeCustomerMonthlyBilling,
  formatINR,
  toDateKey,
} from '../services/milkPricing';
import { buildCustomerViewerEmail, sanitizeNumber, sanitizePhone, sanitizeText } from '../../../utils/sanitize';
import CustomerPrivatePortalPage from './CustomerPrivatePortalPage';

export default function CustomerAccountsPage({
  session,
  db,
  onCreateCustomer,
  onRefreshState,
  notify,
}) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | blocked

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    phone: '',
    route: 'Dawn Route A · Vijayawada',
    defaultMorningLitres: '1',
    defaultEveningLitres: '0.5',
    username: '',
    pin: '',
  });

  const [editingAccount, setEditingAccount] = useState(null);
  const [editUsername, setEditUsername] = useState('');
  const [editPin, setEditPin] = useState('');

  const [paymentTarget, setPaymentTarget] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentDate: toDateKey(new Date()),
    paymentMethod: 'UPI',
    transactionReference: '',
    note: '',
  });

  const [previewCustomerId, setPreviewCustomerId] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadAccounts = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      const res = await fetchAdminAccounts(session);
      setAccounts(Array.isArray(res?.accounts) ? res.accounts : []);
    } catch (err) {
      notify?.('error', err.message || 'Could not load customer accounts');
    } finally {
      setLoading(false);
    }
  }, [session, notify]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const now = new Date();
  const billingByCustomer = useMemo(() => {
    const map = {};
    accounts.forEach((acc) => {
      map[acc.customerId] = computeCustomerMonthlyBilling({
        customerId: acc.customerId,
        attendanceRecords: db.attendanceRecords || [],
        payments: db.payments || [],
        year: now.getFullYear(),
        monthIndex: now.getMonth(),
      });
    });
    return map;
  }, [accounts, db.attendanceRecords, db.payments]);

  const summary = useMemo(() => {
    let active = 0;
    let blocked = 0;
    let totalDue = 0;
    accounts.forEach((acc) => {
      if (acc.accountStatus === 'blocked') blocked += 1;
      else active += 1;
      totalDue += billingByCustomer[acc.customerId]?.remainingBalance || 0;
    });
    return { total: accounts.length, active, blocked, totalDue };
  }, [accounts, billingByCustomer]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (statusFilter === 'active' && acc.accountStatus === 'blocked') return false;
      if (statusFilter === 'blocked' && acc.accountStatus !== 'blocked') return false;
      if (!q) return true;
      return (
        acc.customerName.toLowerCase().includes(q) ||
        acc.customerId.toLowerCase().includes(q) ||
        (acc.username || '').toLowerCase().includes(q) ||
        (acc.phone || '').toLowerCase().includes(q) ||
        (acc.address || '').toLowerCase().includes(q)
      );
    });
  }, [accounts, search, statusFilter]);

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    const cleanName = sanitizeText(createForm.name, 80);
    if (!cleanName || cleanName.length < 2) {
      notify?.('error', 'Customer name is required');
      return;
    }
    const cleanPin = String(createForm.pin || '').trim();
    if (cleanPin && cleanPin.length < 4) {
      notify?.('error', 'Password must be at least 4 characters');
      return;
    }

    setSaving(true);
    try {
      const created = await onCreateCustomer({
        name: cleanName,
        phone: sanitizePhone(createForm.phone || '0000000000'),
        route: sanitizeText(createForm.route || 'Dawn Route A', 120),
        defaultMorningLitres: sanitizeNumber(createForm.defaultMorningLitres, { min: 0, max: 100 }),
        defaultEveningLitres: sanitizeNumber(createForm.defaultEveningLitres, { min: 0, max: 100 }),
        active: true,
        ...(createForm.username.trim() ? { username: createForm.username.trim() } : {}),
        ...(cleanPin ? { pin: cleanPin } : {}),
      });
      setShowCreateModal(false);
      setCreateForm({
        name: '',
        phone: '',
        route: 'Dawn Route A · Vijayawada',
        defaultMorningLitres: '1',
        defaultEveningLitres: '0.5',
        username: '',
        pin: '',
      });
      await loadAccounts();
      const loginUser = createForm.username.trim() || buildCustomerViewerEmail(created.name, created.id);
      notify?.(
        'success',
        `Account created: ${created.id} · Username: ${loginUser} · Password: ${created._assignedPin || 'viewerSD@123'}`
      );
    } catch (err) {
      notify?.('error', err.message || 'Could not create customer account');
    } finally {
      setSaving(false);
    }
  };

  const openEditAccount = (acc) => {
    setEditingAccount(acc);
    setEditUsername(acc.username || '');
    setEditPin('');
  };

  const handleSaveAccountCreds = async (e) => {
    e.preventDefault();
    if (!editingAccount) return;
    const cleanPin = editPin.trim();
    if (cleanPin && cleanPin.length < 4) {
      notify?.('error', 'New password must be at least 4 characters');
      return;
    }
    setSaving(true);
    try {
      const res = await updateAdminAccount(session, editingAccount.customerId, {
        username: editUsername.trim(),
        ...(cleanPin ? { pin: cleanPin } : {}),
      });
      if (res?.account) {
        setAccounts((prev) =>
          prev.map((a) => (a.customerId === editingAccount.customerId ? { ...a, ...res.account } : a))
        );
      }
      setEditingAccount(null);
      notify?.('success', `Updated credentials for ${editingAccount.customerName} (${editingAccount.customerId})`);
    } catch (err) {
      notify?.('error', err.message || 'Failed to update customer credentials');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBlock = async (acc) => {
    const nextStatus = acc.accountStatus === 'blocked' ? 'active' : 'blocked';
    try {
      const res = await updateAdminAccount(session, acc.customerId, { accountStatus: nextStatus });
      if (res?.account) {
        setAccounts((prev) =>
          prev.map((a) => (a.customerId === acc.customerId ? { ...a, ...res.account } : a))
        );
      }
      notify?.(
        nextStatus === 'blocked' ? 'error' : 'success',
        `${acc.customerName} (${acc.customerId}) is now ${nextStatus.toUpperCase()}`
      );
    } catch (err) {
      notify?.('error', err.message || 'Could not update account status');
    }
  };

  const openPaymentModal = (acc) => {
    const due = billingByCustomer[acc.customerId]?.remainingBalance || 0;
    setPaymentTarget(acc);
    setPaymentForm({
      amount: due > 0 ? String(due) : '',
      paymentDate: toDateKey(new Date()),
      paymentMethod: 'UPI',
      transactionReference: '',
      note: '',
    });
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!paymentTarget) return;
    const amt = Number(paymentForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      notify?.('error', 'Enter a valid positive payment amount');
      return;
    }
    setSaving(true);
    try {
      await createPayment(session, {
        customerId: paymentTarget.customerId,
        amount: amt,
        paymentDate: paymentForm.paymentDate,
        paymentMethod: paymentForm.paymentMethod,
        transactionReference: paymentForm.transactionReference,
        note: paymentForm.note,
      });
      await onRefreshState?.();
      notify?.('success', `Recorded ${formatINR(amt)} payment for ${paymentTarget.customerName}`);
      setPaymentForm((f) => ({ ...f, amount: '', transactionReference: '', note: '' }));
    } catch (err) {
      notify?.('error', err.message || 'Could not record payment');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePayment = async (paymentId) => {
    try {
      await deletePayment(session, paymentId);
      await onRefreshState?.();
      notify?.('success', 'Payment entry removed');
    } catch (err) {
      notify?.('error', err.message || 'Could not delete payment');
    }
  };

  const previewCustomer = useMemo(() => {
    if (!previewCustomerId) return null;
    const fromDb = (db.customers || []).find((c) => c.id === previewCustomerId);
    if (fromDb) return fromDb;
    const fromAcc = accounts.find((a) => a.customerId === previewCustomerId);
    if (!fromAcc) return null;
    return {
      id: fromAcc.customerId,
      name: fromAcc.customerName,
      phone: fromAcc.phone,
      route: fromAcc.address,
    };
  }, [previewCustomerId, db.customers, accounts]);

  const targetPayments = useMemo(() => {
    if (!paymentTarget) return [];
    return (db.payments || [])
      .filter((p) => p.customerId === paymentTarget.customerId)
      .sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''));
  }, [paymentTarget, db.payments]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SpatialGlassCard className="p-5" interactiveTilt={false}>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
            Customer Accounts
          </p>
          <p className="mt-2 font-editorial text-3xl font-bold text-[#FAF6EE]">{summary.total}</p>
          <p className="mt-1 text-xs text-[#FAF6EE]/65">Linked to unique IDs</p>
        </SpatialGlassCard>
        <SpatialGlassCard className="p-5" interactiveTilt={false}>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300">
            Active Logins
          </p>
          <p className="mt-2 font-editorial text-3xl font-bold text-emerald-300">{summary.active}</p>
          <p className="mt-1 text-xs text-[#FAF6EE]/65">Can sign in privately</p>
        </SpatialGlassCard>
        <SpatialGlassCard className="p-5" interactiveTilt={false}>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-rose-300">
            Blocked Accounts
          </p>
          <p className="mt-2 font-editorial text-3xl font-bold text-rose-300">{summary.blocked}</p>
          <p className="mt-1 text-xs text-[#FAF6EE]/65">Login access suspended</p>
        </SpatialGlassCard>
        <SpatialGlassCard className="p-5" interactiveTilt={false}>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
            Month Outstanding
          </p>
          <p className="mt-2 font-editorial text-3xl font-bold text-[#F2B830]">
            {formatINR(summary.totalDue)}
          </p>
          <p className="mt-1 text-xs text-[#FAF6EE]/65">Across all customer accounts</p>
        </SpatialGlassCard>
      </div>

      {/* Toolbar */}
      <SpatialGlassCard className="p-5 sm:p-6" interactiveTilt={false}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
              Access Control &amp; Payment Ledger
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-bold text-[#FAF6EE]">
              Customer Accounts ({filteredAccounts.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#FAF6EE]/45" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, name, username..."
                className="w-full rounded-xl border border-white/15 bg-black/30 py-2 pr-3 pl-9 text-xs font-semibold text-[#FAF6EE] placeholder:text-[#FAF6EE]/40 focus:border-[#F2B830] focus:outline-none"
              />
            </label>

            <select
              aria-label="Filter account status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-bold text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
            >
              <option value="all" className="bg-[#1B0C10]">All Accounts</option>
              <option value="active" className="bg-[#1B0C10]">Active Only</option>
              <option value="blocked" className="bg-[#1B0C10]">Blocked Only</option>
            </select>

            <button
              type="button"
              onClick={loadAccounts}
              className="vision-pill-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-bold text-[#FAF6EE]"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#F2B830] ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F2B830] to-[#DDA224] px-4 py-2 font-extrabold text-[#1E130D] shadow-[0_10px_24px_rgba(242,184,48,0.28)] transition hover:brightness-110"
            >
              <UserPlus className="h-4 w-4" />
              Create Customer Account
            </button>
          </div>
        </div>
      </SpatialGlassCard>

      {/* Accounts Table */}
      <SpatialGlassCard className="overflow-hidden" interactiveTilt={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-black/25 text-[10px] font-bold uppercase tracking-[0.18em] text-[#F2B830]">
                <th className="px-5 py-4">Customer &amp; ID</th>
                <th className="px-4 py-4">Login Username</th>
                <th className="px-4 py-4">Account Status</th>
                <th className="px-4 py-4">Last Login</th>
                <th className="px-4 py-4">Month Balance</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#FAF6EE]/60">
                    No customer accounts match your filter.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const bill = billingByCustomer[acc.customerId] || {
                    totalPayable: 0,
                    monthPaid: 0,
                    remainingBalance: 0,
                  };
                  const isBlocked = acc.accountStatus === 'blocked';
                  return (
                    <tr key={acc.customerId} className="hover:bg-white/[0.04]">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-[#FAF6EE]">{acc.customerName}</p>
                        <p className="text-[11px] text-[#FAF6EE]/60">
                          <span className="font-bold text-[#F2B830]">{acc.customerId}</span>
                          {acc.phone ? ` · ${acc.phone}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#F2B830]">{acc.username}</p>
                        <p className="text-[10px] text-[#FAF6EE]/55">
                          {acc.usesDefaultPin ? 'Default password active' : 'Custom password set'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            isBlocked
                              ? 'border-rose-400/35 bg-rose-500/15 text-rose-300'
                              : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {isBlocked ? <ShieldAlert className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
                          {isBlocked ? 'Blocked' : 'Active'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[#FAF6EE]/75">
                        {acc.lastLogin
                          ? new Date(acc.lastLogin).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Never signed in'}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#FAF6EE]">
                          Due:{' '}
                          <span className={bill.remainingBalance > 0 ? 'text-rose-300' : 'text-emerald-300'}>
                            {formatINR(bill.remainingBalance)}
                          </span>
                        </p>
                        <p className="text-[10px] text-[#FAF6EE]/60">
                          Payable {formatINR(bill.totalPayable)} · Paid {formatINR(bill.monthPaid)}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewCustomerId(acc.customerId)}
                            title="View Customer Dashboard"
                            className="vision-pill-btn inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-[#FAF6EE]"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#F2B830]" />
                            Dashboard
                          </button>
                          <button
                            type="button"
                            onClick={() => openPaymentModal(acc)}
                            title="Record Customer Payment"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            Payment
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditAccount(acc)}
                            title="Edit Username / Reset Password"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-[#FAF6EE] hover:border-[#F2B830]/50"
                          >
                            <KeyRound className="h-3.5 w-3.5 text-[#F2B830]" />
                            Reset PW
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleBlock(acc)}
                            title={isBlocked ? 'Unblock Account' : 'Block Account'}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                              isBlocked
                                ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                                : 'border-rose-400/35 bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {isBlocked ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                            {isBlocked ? 'Unblock' : 'Block'}
                          </button>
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

      {/* Create Customer Account Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="w-full max-w-md"
            >
              <SpatialGlassCard className="p-6" interactiveTilt={false}>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
                      New Private Customer Login
                    </p>
                    <h3 className="font-editorial text-2xl font-bold text-[#FAF6EE]">
                      Create Customer Account
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="rounded-full bg-white/10 p-2 text-[#FAF6EE]/75 hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleCreateAccount} className="space-y-3.5 text-xs">
                  <div>
                    <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                      Customer Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={createForm.name}
                      onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="e.g. Karthik Reddy"
                      className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Phone
                      </label>
                      <input
                        type="text"
                        value={createForm.phone}
                        onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))}
                        placeholder="98480..."
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Address / Route
                      </label>
                      <input
                        type="text"
                        value={createForm.route}
                        onChange={(e) => setCreateForm((f) => ({ ...f, route: e.target.value }))}
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Morning (L)
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={createForm.defaultMorningLitres}
                        onChange={(e) => setCreateForm((f) => ({ ...f, defaultMorningLitres: e.target.value }))}
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Evening (L)
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={createForm.defaultEveningLitres}
                        onChange={(e) => setCreateForm((f) => ({ ...f, defaultEveningLitres: e.target.value }))}
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                      Login Username (Optional)
                    </label>
                    <input
                      type="text"
                      value={createForm.username}
                      onChange={(e) => setCreateForm((f) => ({ ...f, username: e.target.value }))}
                      placeholder={buildCustomerViewerEmail(createForm.name || 'name')}
                      className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                      Temporary Password
                    </label>
                    <input
                      type="text"
                      value={createForm.pin}
                      onChange={(e) => setCreateForm((f) => ({ ...f, pin: e.target.value }))}
                      placeholder="Leave blank for viewerSD@123"
                      className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(false)}
                      className="vision-pill-btn rounded-xl px-4 py-2 font-bold text-[#FAF6EE]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F2B830] to-[#DDA224] px-5 py-2 font-extrabold text-[#1E130D]"
                    >
                      <Plus className="h-4 w-4" />
                      {saving ? 'Creating...' : 'Create Account'}
                    </button>
                  </div>
                </form>
              </SpatialGlassCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Username / Reset Password Modal */}
      <AnimatePresence>
        {editingAccount && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="w-full max-w-md"
            >
              <SpatialGlassCard className="p-6" interactiveTilt={false}>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
                      {editingAccount.customerId} · Credentials
                    </p>
                    <h3 className="font-editorial text-2xl font-bold text-[#FAF6EE]">
                      {editingAccount.customerName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingAccount(null)}
                    className="rounded-full bg-white/10 p-2 text-[#FAF6EE]/75 hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveAccountCreds} className="space-y-4 text-xs">
                  <div>
                    <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                      Customer Login Username
                    </label>
                    <input
                      type="text"
                      value={editUsername}
                      onChange={(e) => setEditUsername(e.target.value)}
                      placeholder={buildCustomerViewerEmail(editingAccount.customerName, editingAccount.customerId)}
                      className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-[#FAF6EE]/55">
                      Clear this field to auto-reset to {buildCustomerViewerEmail(editingAccount.customerName, editingAccount.customerId)}.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                      New Password (Reset)
                    </label>
                    <input
                      type="text"
                      value={editPin}
                      onChange={(e) => setEditPin(e.target.value)}
                      placeholder="Leave blank to keep existing password"
                      className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE] focus:border-[#F2B830] focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingAccount(null)}
                      className="vision-pill-btn rounded-xl px-4 py-2 font-bold text-[#FAF6EE]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-gradient-to-r from-[#F2B830] to-[#DDA224] px-5 py-2 font-extrabold text-[#1E130D]"
                    >
                      {saving ? 'Saving...' : 'Save Credentials'}
                    </button>
                  </div>
                </form>
              </SpatialGlassCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Record Payment Modal */}
      <AnimatePresence>
        {paymentTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="w-full max-w-lg"
            >
              <SpatialGlassCard className="p-6" interactiveTilt={false}>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F2B830]">
                      Payment Ledger · {paymentTarget.customerId}
                    </p>
                    <h3 className="font-editorial text-2xl font-bold text-[#FAF6EE]">
                      {paymentTarget.customerName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPaymentTarget(null)}
                    className="rounded-full bg-white/10 p-2 text-[#FAF6EE]/75 hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Amount (₹) *
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        step="0.01"
                        value={paymentForm.amount}
                        onChange={(e) => setPaymentForm((f) => ({ ...f, amount: e.target.value }))}
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm font-bold text-[#F2B830]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Payment Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={paymentForm.paymentDate}
                        onChange={(e) => setPaymentForm((f) => ({ ...f, paymentDate: e.target.value }))}
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Method
                      </label>
                      <select
                        value={paymentForm.paymentMethod}
                        onChange={(e) => setPaymentForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                        className="w-full rounded-xl border border-white/15 bg-[#1B0C10] px-3.5 py-2.5 text-sm text-[#FAF6EE]"
                      >
                        <option value="UPI">UPI</option>
                        <option value="Cash">Cash</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Card">Card</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-bold uppercase tracking-wider text-[#FAF6EE]/70">
                        Transaction Ref
                      </label>
                      <input
                        type="text"
                        value={paymentForm.transactionReference}
                        onChange={(e) =>
                          setPaymentForm((f) => ({ ...f, transactionReference: e.target.value }))
                        }
                        placeholder="UTR / Receipt #"
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-[#FAF6EE]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#F2B830] to-[#DDA224] py-2.5 font-extrabold text-[#1E130D]"
                  >
                    {saving ? 'Recording...' : 'Record Payment'}
                  </button>
                </form>

                {/* Recent Payments for this Customer */}
                <div className="mt-5 border-t border-white/10 pt-4">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                    Recorded Payments ({targetPayments.length})
                  </p>
                  <div className="max-h-48 space-y-2 overflow-y-auto">
                    {targetPayments.length === 0 ? (
                      <p className="text-xs text-[#FAF6EE]/60">No payments recorded yet.</p>
                    ) : (
                      targetPayments.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#FAF6EE]">
                              {formatINR(p.amount)} · {p.paymentMethod}
                            </p>
                            <p className="text-[10px] text-[#FAF6EE]/60">
                              {p.paymentDate}
                              {p.transactionReference ? ` · Ref: ${p.transactionReference}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeletePayment(p.id)}
                            className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/30"
                            title="Delete Payment"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </SpatialGlassCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Admin Preview of Individual Customer Dashboard */}
      <AnimatePresence>
        {previewCustomer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 overflow-y-auto bg-black/80 p-4 backdrop-blur-md sm:p-8"
          >
            <div className="mx-auto max-w-6xl">
              <div className="mb-4 flex items-center justify-between rounded-2xl border border-[#F2B830]/40 bg-[#14110F] px-5 py-3 text-[#FFFDF8]">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                  Admin Preview — {previewCustomer.name} ({previewCustomer.id})
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewCustomerId(null)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-xs font-bold text-[#FFFDF8] hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                  Close Preview
                </button>
              </div>
              <CustomerPrivatePortalPage
                customer={previewCustomer}
                attendanceRecords={db.attendanceRecords || []}
                payments={db.payments || []}
                dairyName={db.settings?.dairyName || 'Sambasiva Dairy'}
                notify={notify}
                isAdminPreview
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
