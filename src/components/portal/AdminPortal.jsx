import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Edit3,
  LogOut,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  GHEE_PLAN_OPTIONS,
  MILK_PLAN_OPTIONS,
  generateNextMemberId,
  getMonthDays,
  hashMemberPin,
  toDateKey,
} from '../../data/attendanceStore';
import {
  buildCustomerViewerEmail,
  sanitizePhone,
  sanitizeText,
} from '../../utils/sanitize';

const STATUS_BADGE = {
  delivered: {
    label: 'Delivered',
    activeBtn: 'bg-emerald-500 text-[#071F12] border-emerald-400 shadow-[0_0_14px_rgba(16,185,129,0.45)]',
  },
  paused: {
    label: 'Paused',
    activeBtn: 'bg-amber-400 text-[#241602] border-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.45)]',
  },
  absent: {
    label: 'Absent',
    activeBtn: 'bg-rose-500 text-white border-rose-400 shadow-[0_0_14px_rgba(244,63,94,0.45)]',
  },
};

export default function AdminPortal({
  session,
  data,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onSetAttendance,
  onMarkAllDelivered,
  onSignOut,
  onBackToStore,
}) {
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [newlyCreatedBanner, setNewlyCreatedBanner] = useState(null);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRoute, setNewRoute] = useState('Dawn Route A');
  const [newMilkIdx, setNewMilkIdx] = useState(2);
  const [newGheeIdx, setNewGheeIdx] = useState(0);
  const [newPin, setNewPin] = useState('');

  const todayDate = new Date();
  const [calYear, setCalYear] = useState(todayDate.getFullYear());
  const [calMonth, setCalMonth] = useState(todayDate.getMonth());
  const [selectedCalDateKey, setSelectedCalDateKey] = useState(() => toDateKey(new Date()));

  const members = data.members;
  const attendance = data.attendance;

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (filterMode === 'active' && !m.active) return false;
      if (filterMode === 'ghee' && m.gheePlan === 'None') return false;
      if (filterMode === 'milk' && m.milkLitres <= 0) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        m.route.toLowerCase().includes(q)
      );
    });
  }, [members, search, filterMode]);

  const stats = useMemo(() => {
    let deliveredCount = 0;
    let totalMilk = 0;
    let totalGhee = 0;
    let activeCount = 0;

    members.forEach((m) => {
      if (m.active) activeCount++;
      const rec = attendance[m.id]?.[selectedDate];
      if (rec?.status === 'delivered') {
        deliveredCount++;
        totalMilk += Number(rec.milkLitres || 0);
        totalGhee += Number(rec.gheePackets ?? rec.gheeJars ?? 0);
      }
    });

    return {
      totalMembers: members.length,
      activeCount,
      deliveredCount,
      totalMilk: totalMilk.toFixed(1),
      totalGhee,
    };
  }, [members, attendance, selectedDate]);

  const handleCreateMember = async (e) => {
    e.preventDefault();
    const milkOpt = MILK_PLAN_OPTIONS[newMilkIdx] || MILK_PLAN_OPTIONS[2] || MILK_PLAN_OPTIONS[0];
    const gheeOpt = GHEE_PLAN_OPTIONS[newGheeIdx] || GHEE_PLAN_OPTIONS[0];
    const cleanPhone = sanitizePhone(newPhone);
    const autoPin = newPin.trim() || 'viewerSD@123';
    if (!autoPin || autoPin.length < 4) return;
    const pinHash = await hashMemberPin(autoPin);
    const nextId = generateNextMemberId(members);

    const member = {
      id: nextId,
      name: sanitizeText(newName, 80),
      phone: cleanPhone,
      pinHash,
      route: sanitizeText(newRoute || 'Dawn Route A', 120),
      milkPlan: milkOpt.label,
      milkLitres: milkOpt.litres,
      milkRate: milkOpt.ratePerDay,
      gheePlan: gheeOpt.label,
      active: true,
      joinedAt: toDateKey(new Date()),
    };

    onAddMember(member, autoPin);
    setNewlyCreatedBanner({
      ...member,
      loginEmail: buildCustomerViewerEmail(member.name, member.id),
      pin: autoPin,
    });
    setNewName('');
    setNewPhone('');
    setNewRoute('Dawn Route A');
    setNewMilkIdx(2);
    setNewGheeIdx(0);
    setNewPin('');
    setShowAddModal(false);
  };

  const editingMember = useMemo(
    () => members.find((m) => m.id === editingMemberId) || null,
    [members, editingMemberId]
  );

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

  return (
    <div className="min-h-screen w-full text-[#FAF6EE]">
      {/* Floating visionOS Admin Ornament Header */}
      <header className="sticky top-4 z-30 px-4 pt-4 md:px-10">
        <div className="vision-ornament mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 rounded-full px-5 py-3">
          <div className="flex items-center gap-4">
            <button
              onClick={onBackToStore}
              className="vision-pill-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FAF6EE] transition hover:bg-white/25"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#F2B830]" />
              <span>Store</span>
            </button>

            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.26em] text-[#F2B830]">
                Admin Attendance Control
              </p>
              <h1 className="font-editorial text-xl font-bold leading-none sm:text-2xl">
                Sambasiva Dairy Ledger
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="hidden rounded-full border border-white/15 bg-black/25 px-3.5 py-1.5 text-xs font-semibold text-[#FAF6EE]/80 sm:inline-block">
              {session.name}
            </span>

            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#F2B830]/40 bg-gradient-to-b from-[#B31922] to-[#7E1218] px-5 py-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FAF6EE] shadow-md transition hover:brightness-110"
            >
              <UserPlus className="h-4 w-4 text-[#F2B830]" />
              <span>New Member Entry</span>
            </button>

            <button
              onClick={onSignOut}
              className="vision-pill-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#FAF6EE] transition hover:bg-white/25"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-6 py-8 md:px-10">
        {/* New Member Created Credential Banner */}
        <AnimatePresence>
          {newlyCreatedBanner && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-400/35 bg-emerald-950/60 px-5 py-4 text-emerald-100 backdrop-blur-xl"
            >
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <div className="text-sm">
                  <span className="font-bold">{newlyCreatedBanner.name}</span> added to
                  roster! Customer Sign-In — Mail:{' '}
                  <code className="rounded bg-white/15 px-2 py-0.5 font-bold">
                    {newlyCreatedBanner.loginEmail}
                  </code>{' '}
                  (or ID:{' '}
                  <code className="rounded bg-white/15 px-2 py-0.5 font-bold">
                    {newlyCreatedBanner.id}
                  </code>
                  ) · Password:{' '}
                  <code className="rounded bg-white/15 px-2 py-0.5 font-bold">
                    {newlyCreatedBanner.pin}
                  </code>
                </div>
              </div>
              <button
                onClick={() => setNewlyCreatedBanner(null)}
                className="cursor-pointer rounded-full p-1 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Spatial Glass KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="vision-glass rounded-3xl p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F2B830]">
              Total Members
            </p>
            <p className="mt-2 font-editorial text-4xl font-bold">{stats.totalMembers}</p>
            <p className="mt-1 text-xs text-[#FAF6EE]/65">
              {stats.activeCount} active subscriptions
            </p>
          </div>

          <div className="vision-glass rounded-3xl p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F2B830]">
              Delivered on Date
            </p>
            <p className="mt-2 font-editorial text-4xl font-bold text-emerald-400">
              {stats.deliveredCount}
            </p>
            <p className="mt-1 text-xs text-[#FAF6EE]/65">Date: {selectedDate}</p>
          </div>

          <div className="vision-glass rounded-3xl p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F2B830]">
              Pure Farm Milk
            </p>
            <p className="mt-2 font-editorial text-4xl font-bold">{stats.totalMilk} L</p>
            <p className="mt-1 text-xs text-[#FAF6EE]/65">Morning packet dispatch</p>
          </div>

          <div className="vision-glass rounded-3xl p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F2B830]">
              Bilona Ghee Packets
            </p>
            <p className="mt-2 font-editorial text-4xl font-bold text-[#F2B830]">
              {stats.totalGhee}
            </p>
            <p className="mt-1 text-xs text-[#FAF6EE]/65">Packets marked on {selectedDate}</p>
          </div>
        </div>

        {/* Spatial Toolbar */}
        <div className="vision-glass mt-7 flex flex-col justify-between gap-4 rounded-3xl p-5 lg:flex-row lg:items-center">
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
                placeholder="Search name, ID, phone, route..."
                className="w-64 rounded-xl border border-white/20 bg-black/30 py-2 pr-3 pl-9 text-sm text-[#FAF6EE] placeholder:text-white/40 outline-none focus:border-[#F2B830]"
              />
            </div>

            <div className="flex rounded-xl border border-white/15 bg-black/30 p-1">
              {[
                { id: 'all', label: 'All' },
                { id: 'milk', label: 'Milk' },
                { id: 'ghee', label: 'Ghee' },
                { id: 'active', label: 'Active' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFilterMode(tab.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                    filterMode === tab.id
                      ? 'bg-[#F5EFE4] text-[#7E1218]'
                      : 'text-[#FAF6EE]/75 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => onMarkAllDelivered(selectedDate)}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-500/90 px-5 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#052012] shadow-md transition hover:bg-emerald-400"
          >
            <Check className="h-4 w-4" />
            <span>Mark All Active Delivered</span>
          </button>
        </div>

        {/* All Members Spatial Attendance Table */}
        <div className="vision-glass-deep mt-5 overflow-hidden rounded-3xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="border-b border-white/15 bg-black/25 text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                <tr>
                  <th className="px-5 py-4">Member</th>
                  <th className="px-4 py-4">Plan &amp; Route</th>
                  <th className="px-4 py-4">Attendance ({selectedDate})</th>
                  <th className="px-4 py-4">Milk (L)</th>
                  <th className="px-4 py-4">Ghee Packet</th>
                  <th className="px-4 py-4">Note</th>
                  <th className="px-5 py-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredMembers.map((member) => {
                  const rec = attendance[member.id]?.[selectedDate] || {
                    status: member.active ? 'delivered' : 'paused',
                    milkLitres: member.active ? member.milkLitres : 0,
                    gheePackets: 0,
                    note: '',
                  };
                  const gheeCount = rec.gheePackets ?? rec.gheeJars ?? 0;

                  const updateRec = (patch) => {
                    onSetAttendance(member.id, selectedDate, {
                      ...rec,
                      ...patch,
                    });
                  };

                  return (
                    <tr key={member.id} className="transition hover:bg-white/5">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <span className="rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[11px] font-bold text-[#F2B830]">
                            {member.id}
                          </span>
                          <div>
                            <p className="font-bold text-[#FAF6EE]">{member.name}</p>
                            <p className="text-xs text-[#FAF6EE]/60">
                              {member.phone} · PIN: {member.pin}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-semibold text-[#FAF6EE]">{member.milkPlan}</p>
                        <p className="text-xs text-[#FAF6EE]/60">
                          Ghee: {member.gheePlan} · {member.route}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <div className="inline-flex gap-1.5">
                          {(['delivered', 'paused', 'absent']).map((st) => {
                            const active = rec.status === st;
                            const cfg = STATUS_BADGE[st];
                            return (
                              <button
                                key={st}
                                onClick={() =>
                                  updateRec({
                                    status: st,
                                    milkLitres:
                                      st === 'delivered'
                                        ? rec.milkLitres || member.milkLitres
                                        : 0,
                                  })
                                }
                                className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                                  active
                                    ? cfg.activeBtn
                                    : 'border-white/15 bg-white/5 text-[#FAF6EE]/75 hover:border-white/40'
                                }`}
                              >
                                {cfg.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="10"
                          value={rec.milkLitres}
                          onChange={(e) =>
                            updateRec({ milkLitres: parseFloat(e.target.value) || 0 })
                          }
                          className="w-20 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-sm font-bold text-[#FAF6EE] outline-none focus:border-[#F2B830]"
                        />
                      </td>

                      <td className="px-4 py-4">
                        <button
                          onClick={() =>
                            updateRec({ gheePackets: gheeCount > 0 ? 0 : 1 })
                          }
                          className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition ${
                            gheeCount > 0
                              ? 'border-[#F2B830] bg-[#F2B830]/20 text-[#FFD978]'
                              : 'border-white/15 bg-white/5 text-[#FAF6EE]/65'
                          }`}
                        >
                          {gheeCount > 0 ? `${gheeCount} Pack ✓` : '0 Packs'}
                        </button>
                      </td>

                      <td className="px-4 py-4">
                        <input
                          type="text"
                          value={rec.note || ''}
                          onChange={(e) => updateRec({ note: e.target.value })}
                          placeholder="Add delivery note..."
                          className="w-44 rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 text-xs text-[#FAF6EE] placeholder:text-white/35 outline-none focus:border-[#F2B830]"
                        />
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => {
                            setEditingMemberId(member.id);
                            setSelectedCalDateKey(selectedDate);
                          }}
                          className="vision-pill-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold text-[#FAF6EE] transition hover:bg-white/25"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-[#F2B830]" />
                          <span>Edit / Calendar</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredMembers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-[#FAF6EE]/60">
                      <Users className="mx-auto mb-2 h-8 w-8 opacity-40" />
                      No dairy members match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Add New Member Spatial Glass Modal */}
      <AnimatePresence>
        {showAddModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <form
                onSubmit={handleCreateMember}
                onClick={(e) => e.stopPropagation()}
                className="vision-glass-deep w-full max-w-lg rounded-[2rem] p-7 text-[#FAF6EE] shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-white/15 pb-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F2B830]">
                      Sambasiva Roster
                    </p>
                    <h2 className="font-editorial text-3xl font-bold">
                      Add New Dairy Member
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="vision-pill-btn cursor-pointer rounded-full p-2"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                      Customer Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. Venkata Subbaiah"
                      className="mt-1.5 w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-[#FAF6EE] placeholder:text-white/35 outline-none focus:border-[#F2B830]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="e.g. 9848055667"
                      className="mt-1.5 w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-[#FAF6EE] placeholder:text-white/35 outline-none focus:border-[#F2B830]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                      Customer Login PIN
                    </label>
                    <input
                      type="text"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      placeholder="Default: viewerSD@123"
                      className="mt-1.5 w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-[#FAF6EE] placeholder:text-white/35 outline-none focus:border-[#F2B830]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                      Delivery Route / Address
                    </label>
                    <input
                      type="text"
                      value={newRoute}
                      onChange={(e) => setNewRoute(e.target.value)}
                      placeholder="e.g. Dawn Route A · Vijayawada"
                      className="mt-1.5 w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-[#FAF6EE] placeholder:text-white/35 outline-none focus:border-[#F2B830]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                      Daily Farm Milk Plan
                    </label>
                    <select
                      value={newMilkIdx}
                      onChange={(e) => setNewMilkIdx(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-white/20 bg-[#1B0C10] px-3 py-2.5 text-sm text-[#FAF6EE] outline-none focus:border-[#F2B830]"
                    >
                      {MILK_PLAN_OPTIONS.map((opt, idx) => (
                        <option key={opt.label} value={idx}>
                          {opt.label} {opt.ratePerDay ? `(₹${opt.ratePerDay})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                      Monthly Bilona Ghee Plan
                    </label>
                    <select
                      value={newGheeIdx}
                      onChange={(e) => setNewGheeIdx(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-white/20 bg-[#1B0C10] px-3 py-2.5 text-sm text-[#FAF6EE] outline-none focus:border-[#F2B830]"
                    >
                      {GHEE_PLAN_OPTIONS.map((opt, idx) => (
                        <option key={opt.label} value={idx}>
                          {opt.label} {opt.price ? `(₹${opt.price})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-6 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="vision-pill-btn cursor-pointer rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#F2B830]/40 bg-gradient-to-b from-[#B31922] to-[#7E1218] px-6 py-2.5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#FAF6EE]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Save &amp; Create Login</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Floating Spatial Member Edit & Monthly Calendar Drawer */}
      <AnimatePresence>
        {editingMember && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingMemberId(null)}
              className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md"
            />
            <motion.aside
              initial={{ x: '110%' }}
              animate={{ x: 0 }}
              exit={{ x: '110%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="vision-glass-deep fixed top-4 right-4 bottom-4 z-50 flex w-[calc(100%-2rem)] max-w-2xl flex-col overflow-y-auto rounded-[2rem] p-7 text-[#FAF6EE] shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-white/15 pb-4">
                <div>
                  <span className="rounded-lg bg-[#8D1319] px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-[#F2B830]">
                    {editingMember.id}
                  </span>
                  <h2 className="mt-2 font-editorial text-3xl font-bold">
                    {editingMember.name}
                  </h2>
                  <p className="text-xs text-[#FAF6EE]/65">
                    Customer Login: {buildCustomerViewerEmail(editingMember.name, editingMember.id)} ·
                    ID: {editingMember.id} · Default Password: viewerSD@123
                  </p>
                </div>

                <button
                  onClick={() => setEditingMemberId(null)}
                  className="vision-pill-btn cursor-pointer rounded-full p-2"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Profile Quick Edit */}
              <div className="vision-glass mt-5 grid grid-cols-1 gap-3 rounded-2xl p-5 sm:grid-cols-2">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F2B830]">
                    Name
                  </label>
                  <input
                    type="text"
                    value={editingMember.name}
                    onChange={(e) =>
                      onUpdateMember(editingMember.id, { name: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-white/20 bg-black/30 px-3 py-2 text-sm font-semibold text-[#FAF6EE] outline-none focus:border-[#F2B830]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F2B830]">
                    Phone &amp; Login PIN
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="text"
                      value={editingMember.phone}
                      onChange={(e) =>
                        onUpdateMember(editingMember.id, { phone: e.target.value })
                      }
                      className="w-full rounded-lg border border-white/20 bg-black/30 px-3 py-2 text-sm text-[#FAF6EE] outline-none focus:border-[#F2B830]"
                    />
                    <input
                      type="text"
                      value={editingMember.pin || ''}
                      placeholder="New PIN"
                      onChange={(e) =>
                        onUpdateMember(editingMember.id, { pin: e.target.value })
                      }
                      className="w-24 rounded-lg border border-white/20 bg-black/30 px-3 py-2 text-sm font-bold text-[#FAF6EE] outline-none focus:border-[#F2B830]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F2B830]">
                    Milk Plan
                  </label>
                  <select
                    value={editingMember.milkPlan}
                    onChange={(e) => {
                      const opt =
                        MILK_PLAN_OPTIONS.find((o) => o.label === e.target.value) ||
                        MILK_PLAN_OPTIONS[0];
                      onUpdateMember(editingMember.id, {
                        milkPlan: opt.label,
                        milkLitres: opt.litres,
                        milkRate: opt.ratePerDay,
                      });
                    }}
                    className="mt-1 w-full rounded-lg border border-white/20 bg-[#1B0C10] px-3 py-2 text-sm text-[#FAF6EE] outline-none"
                  >
                    {MILK_PLAN_OPTIONS.map((o) => (
                      <option key={o.label} value={o.label}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F2B830]">
                    Bilona Ghee Plan &amp; Status
                  </label>
                  <div className="mt-1 flex gap-2">
                    <select
                      value={
                        editingMember.gheePlan === '1 LITRE / Month'
                          ? '1000 ML / Month'
                          : editingMember.gheePlan
                      }
                      onChange={(e) =>
                        onUpdateMember(editingMember.id, { gheePlan: e.target.value })
                      }
                      className="w-full rounded-lg border border-white/20 bg-[#1B0C10] px-3 py-2 text-sm text-[#FAF6EE] outline-none"
                    >
                      {GHEE_PLAN_OPTIONS.map((o) => (
                        <option key={o.label} value={o.label}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMember(editingMember.id, {
                          active: !editingMember.active,
                        })
                      }
                      className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-bold ${
                        editingMember.active
                          ? 'bg-emerald-500 text-[#052012]'
                          : 'bg-amber-400 text-[#241602]'
                      }`}
                    >
                      {editingMember.active ? 'Active' : 'Paused'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Monthly Interactive Attendance Calendar */}
              <div className="vision-glass mt-6 rounded-2xl p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-editorial text-2xl font-bold">
                    Attendance Calendar · {monthLabel}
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
                    <div key={`blank-${i}`} />
                  ))}
                  {monthDays.map((d) => {
                    const rec = attendance[editingMember.id]?.[d.dateKey];
                    const st = rec?.status;
                    const isSelected = selectedCalDateKey === d.dateKey;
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
                        onClick={() => setSelectedCalDateKey(d.dateKey)}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border py-2 text-xs font-bold transition ${cls} ${
                          isSelected ? 'ring-2 ring-[#F2B830]' : ''
                        }`}
                      >
                        <span>{d.day}</span>
                        <span className="mt-0.5 text-[9px] font-semibold">
                          {st === 'delivered'
                            ? `${rec.milkLitres}L${(rec.gheePackets ?? rec.gheeJars) ? '+G' : ''}`
                            : st === 'paused'
                            ? 'Pause'
                            : st === 'absent'
                            ? 'Miss'
                            : '—'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Date Editor */}
                {(() => {
                  const dayRec = attendance[editingMember.id]?.[selectedCalDateKey] || {
                    status: 'delivered',
                    milkLitres: editingMember.milkLitres,
                    gheePackets: 0,
                    note: '',
                  };
                  const setDay = (patch) =>
                    onSetAttendance(editingMember.id, selectedCalDateKey, {
                      ...dayRec,
                      ...patch,
                    });

                  return (
                    <div className="mt-5 rounded-xl border border-white/15 bg-black/30 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                        Edit Day · {selectedCalDateKey}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {(['delivered', 'paused', 'absent']).map((st) => (
                          <button
                            key={st}
                            onClick={() =>
                              setDay({
                                status: st,
                                milkLitres:
                                  st === 'delivered'
                                    ? dayRec.milkLitres || editingMember.milkLitres
                                    : 0,
                              })
                            }
                            className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold ${
                              dayRec.status === st
                                ? STATUS_BADGE[st].activeBtn
                                : 'border-white/15 bg-white/5 text-[#FAF6EE]'
                            }`}
                          >
                            {STATUS_BADGE[st].label}
                          </button>
                        ))}
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#FAF6EE]/65">
                            Milk Litres
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={dayRec.milkLitres}
                            onChange={(e) =>
                              setDay({ milkLitres: parseFloat(e.target.value) || 0 })
                            }
                            className="mt-1 w-full rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-sm font-bold text-[#FAF6EE]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#FAF6EE]/65">
                            Ghee Packets
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={dayRec.gheePackets ?? dayRec.gheeJars ?? 0}
                            onChange={(e) =>
                              setDay({ gheePackets: parseInt(e.target.value, 10) || 0 })
                            }
                            className="mt-1 w-full rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-sm font-bold text-[#FAF6EE]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#FAF6EE]/65">
                            Note
                          </label>
                          <input
                            type="text"
                            value={dayRec.note || ''}
                            onChange={(e) => setDay({ note: e.target.value })}
                            placeholder="Note..."
                            className="mt-1 w-full rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-sm text-[#FAF6EE]"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="mt-5 flex items-center justify-between pt-2">
                <button
                  onClick={() => {
                    onDeleteMember(editingMember.id);
                    setEditingMemberId(null);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-950/50 px-4 py-2 text-xs font-bold text-rose-200 hover:bg-rose-900/60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove Member</span>
                </button>

                <button
                  onClick={() => setEditingMemberId(null)}
                  className="cursor-pointer rounded-full bg-[#F5EFE4] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#7E1218]"
                >
                  Done
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
