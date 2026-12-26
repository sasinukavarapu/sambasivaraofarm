import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CalendarCheck2,
  CheckCircle2,
  FileBarChart2,
  History,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  XCircle,
} from 'lucide-react';
import SpatialGlassCard from '../../components/SpatialGlassCard';
import MilkPourLoader from '../../components/MilkPourLoader';
import DashboardPage from './pages/DashboardPage';
import DailyAttendancePage from './pages/DailyAttendancePage';
import CustomerManagementPage from './pages/CustomerManagementPage';
import CustomerAccountsPage from './pages/CustomerAccountsPage';
import CustomerPrivatePortalPage from './pages/CustomerPrivatePortalPage';
import MonthlyReportsPage from './pages/MonthlyReportsPage';
import CollectionHistoryPage from './pages/CollectionHistoryPage';
import SettingsPage from './pages/SettingsPage';
import ModuleLoginScreen from './pages/ModuleLoginScreen';
import { assetUrl } from '../../utils/assetUrl';
import {
  clearAttendanceDay,
  createCustomer,
  deleteCustomer,
  fetchMilkState,
  loadModuleSession,
  logoutMilkModule,
  saveModuleSession,
  updateCustomer,
  updateModuleSettings,
  upsertAttendanceRecord,
  verifyModuleSession,
} from './services/milkAttendanceApi';

const NAV_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'daily', label: 'Daily Attendance', icon: CalendarCheck2 },
  { id: 'customers', label: 'Customer Management', icon: Users },
  { id: 'accounts', label: 'Customer Accounts', icon: KeyRound, adminOnly: true },
  { id: 'reports', label: 'Monthly Reports', icon: FileBarChart2 },
  { id: 'history', label: 'Collection History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const CUSTOMER_TABS = [
  { id: 'dashboard', label: 'My Dashboard', icon: LayoutDashboard },
  { id: 'attendance', label: 'My Attendance', icon: CalendarCheck2 },
  { id: 'reports', label: 'Monthly Billing', icon: FileBarChart2 },
  { id: 'history', label: 'Delivery Log', icon: History },
];

function SpatialSkeletonLoader() {
  return (
    <SpatialGlassCard className="p-8 sm:p-12" interactiveTilt={false}>
      <MilkPourLoader label="Loading Milk Attendance Records..." compact />
    </SpatialGlassCard>
  );
}

export default function MilkAttendanceModule({ onBackToStore }) {
  const [session, setSession] = useState(() => loadModuleSession());
  const [activeTab, setActiveTab] = useState('dashboard');
  const [themeMode, setThemeMode] = useState('light'); // 'light' (80% white / 20% pale yellow) | 'dark'
  const [db, setDb] = useState({
    customers: [],
    attendanceRecords: [],
    payments: [],
    settings: {},
  });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((type, message) => {
    const id = Date.now();
    setToast({ id, type, message });
    setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3600);
  }, []);

  const loadState = useCallback(
    async (activeSession, silent = false) => {
      if (!activeSession) return;
      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const nextDb = await fetchMilkState(activeSession);
        setDb(nextDb);
        if (nextDb?.storageMode === 'ephemeral-tmp') {
          notify(
            'error',
            'Temporary Vercel /tmp storage active: connect Upstash Redis (KV_REST_API_URL) in Vercel Storage to save permanently.'
          );
        }
      } catch (err) {
        notify('error', err.message || 'Could not load milk attendance data');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    let active = true;
    async function init() {
      if (!session) return;
      const verified = await verifyModuleSession(session);
      if (!active) return;
      if (!verified) {
        setSession(null);
        setDb({ customers: [], attendanceRecords: [], settings: {} });
        return;
      }
      loadState(verified);
    }
    init();
    return () => {
      active = false;
    };
  }, [session?.token, loadState]);

  const handleLoginSuccess = (nextSession) => {
    saveModuleSession(nextSession);
    setSession(nextSession);
    notify('success', `Signed in as ${nextSession.user?.name || nextSession.user?.role}`);
  };

  const handleLogout = async () => {
    await logoutMilkModule(session);
    setSession(null);
    setDb({ customers: [], attendanceRecords: [], payments: [], settings: {} });
  };

  const isAdmin = session?.user?.role === 'admin';
  const scopedCustomerId = session?.user?.customerId || null;
  const visibleTabs = scopedCustomerId
    ? CUSTOMER_TABS
    : NAV_TABS.filter((t) => !t.adminOnly || isAdmin);
  const currentTab = visibleTabs.some((t) => t.id === activeTab) ? activeTab : 'dashboard';
  const scopedCustomer = scopedCustomerId
    ? (db.customers || []).find((c) => c.id === scopedCustomerId) || {
        id: scopedCustomerId,
        name: session?.user?.name || scopedCustomerId,
        phone: '',
        route: '',
      }
    : null;

  const handleSaveRecord = async (payload) => {
    const saved = await upsertAttendanceRecord(session, payload);
    setDb((prev) => {
      const idx = prev.attendanceRecords.findIndex((r) => r.id === saved.id);
      const nextRecords = [...prev.attendanceRecords];
      if (idx >= 0) nextRecords[idx] = saved;
      else nextRecords.push(saved);
      return { ...prev, attendanceRecords: nextRecords };
    });
    return saved;
  };

  const handleCreateCustomer = async (payload) => {
    const created = await createCustomer(session, payload);
    const { _assignedPin, ...cleanCustomer } = created;
    setDb((prev) => ({
      ...prev,
      customers: [cleanCustomer, ...prev.customers],
    }));
    return created;
  };

  const handleUpdateCustomer = async (id, patch) => {
    const updated = await updateCustomer(session, id, patch);
    setDb((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === id ? updated : c)),
    }));
    return updated;
  };

  const handleDeleteCustomer = async (id) => {
    await deleteCustomer(session, id);
    setDb((prev) => ({
      ...prev,
      customers: prev.customers.filter((c) => c.id !== id),
      attendanceRecords: prev.attendanceRecords.filter((r) => r.customerId !== id),
    }));
  };

  const handleSaveSettings = async (nextSettings) => {
    const saved = await updateModuleSettings(session, nextSettings);
    setDb((prev) => ({
      ...prev,
      settings: saved,
    }));
    return saved;
  };

  const handleClearDay = async (dateKey, sessionName = '') => {
    await clearAttendanceDay(session, dateKey, sessionName);
    setDb((prev) => ({
      ...prev,
      attendanceRecords: prev.attendanceRecords.filter((r) => {
        if (r.date !== dateKey) return true;
        if (sessionName && ['morning', 'evening'].includes(sessionName)) {
          return r.session !== sessionName;
        }
        return false;
      }),
    }));
  };

  if (!session) {
    return (
      <div className="vision-bright-surface min-h-screen">
        <ModuleLoginScreen
          onSuccess={handleLoginSuccess}
          onBackToStore={onBackToStore}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative min-h-screen overflow-hidden pb-20 pt-6 transition-colors duration-500 ${
        themeMode === 'light'
          ? 'vision-bright-surface'
          : 'vision-dark-mode'
      }`}
    >
      {/* Subtle 3D Ambient Background Orbs */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <motion.div
          animate={{ y: [0, -24, 0], x: [0, 14, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -left-24 top-20 h-96 w-96 rounded-full bg-white/40 blur-[120px]"
        />
        <motion.div
          animate={{ y: [0, 20, 0], x: [0, -18, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute right-[-6rem] top-1/3 h-[28rem] w-[28rem] rounded-full bg-[#FFEE9E]/35 blur-[140px]"
        />
      </div>

      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed right-5 top-5 z-50 max-w-sm"
          >
            <div
              className={`vision-glass-deep flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-bold shadow-2xl ${
                toast.type === 'error'
                  ? 'border-rose-400/45 text-rose-100'
                  : 'border-emerald-400/45 text-emerald-100'
              }`}
            >
              {toast.type === 'error' ? (
                <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span>{toast.message}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Module Header */}
        <SpatialGlassCard className="mb-5 p-4 sm:px-6 sm:py-4" interactiveTilt={false}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <img
                src={assetUrl('assets/sambasiva-icon.jpg')}
                alt="Sambasiva Dairy"
                className="h-10 w-10 shrink-0 rounded-full border-2 border-[#F2B830]/75 object-cover object-top shadow-sm"
              />
              <button
                type="button"
                onClick={onBackToStore}
                className="vision-pill-btn inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold text-[#FAF6EE] transition hover:scale-105"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#F2B830]" />
                Storefront
              </button>
              <div className="min-w-[200px]">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F2B830] sm:tracking-[0.26em]">
                  Sambasiva Dairy Platform
                </p>
                <h1 className="font-editorial text-lg font-bold leading-snug text-[#FAF6EE] sm:text-2xl">
                  Milk Attendance & Collection System
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-bold ${
                  isAdmin
                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                    : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                }`}
              >
                {isAdmin ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-amber-300" />
                )}
                {session.user?.name} (
                {isAdmin
                  ? 'Admin'
                  : scopedCustomerId
                    ? `${scopedCustomerId} · Customer View`
                    : 'Viewer · Read-Only'}
                )
              </span>

              <button
                type="button"
                onClick={() => setThemeMode((m) => (m === 'dark' ? 'light' : 'dark'))}
                className="vision-pill-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-bold text-[#FAF6EE]"
                title="Switch Spatial Dark / Light Glass Theme"
              >
                {themeMode === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-[#F2B830]" />
                    Light
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-[#8D1319]" />
                    Dark
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => loadState(session, true)}
                className="vision-pill-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-bold text-[#FAF6EE]"
                title="Refresh database records"
              >
                <RefreshCw className={`h-3.5 w-3.5 text-[#F2B830] ${refreshing ? 'animate-spin' : ''}`} />
                Sync
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-500/15 px-3 py-1.5 font-bold text-rose-200 transition hover:bg-rose-500/25"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>

          {/* Spatial Pill Tab Bar with Animated Active Indicator */}
          <nav
            aria-label="Milk Attendance Navigation"
            className="no-scrollbar mt-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto border-t border-white/10 pt-3.5 sm:flex-wrap"
          >
            {visibleTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = currentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-bold transition-colors sm:px-4 ${
                    isActive
                      ? 'text-[#1E130D]'
                      : 'text-[#FAF6EE]/80 hover:bg-white/10 hover:text-[#FAF6EE]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="milk-nav-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#F2B830] to-[#FFF2CA] shadow-[0_6px_20px_rgba(242,184,48,0.35)]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </SpatialGlassCard>

        {/* Main Content Viewport */}
        {loading ? (
          <SpatialSkeletonLoader />
        ) : (
          <div key={currentTab}>
            {currentTab === 'dashboard' &&
              (scopedCustomerId ? (
                <CustomerPrivatePortalPage
                  key="cust-dash"
                  customer={scopedCustomer}
                  attendanceRecords={db.attendanceRecords || []}
                  payments={db.payments || []}
                  dairyName={db.settings?.dairyName || 'Sambasiva Dairy'}
                  initialView="dashboard"
                  notify={notify}
                />
              ) : (
                <DashboardPage
                  db={db}
                  customerId={scopedCustomerId}
                  onNavigateTab={setActiveTab}
                />
              ))}
            {currentTab === 'attendance' && scopedCustomerId && (
              <CustomerPrivatePortalPage
                key="cust-att"
                customer={scopedCustomer}
                attendanceRecords={db.attendanceRecords || []}
                payments={db.payments || []}
                dairyName={db.settings?.dairyName || 'Sambasiva Dairy'}
                initialView="attendance"
                notify={notify}
              />
            )}
            {currentTab === 'daily' && !scopedCustomerId && (
              <DailyAttendancePage
                db={db}
                isAdmin={isAdmin}
                onSaveRecord={handleSaveRecord}
                onClearDay={handleClearDay}
                notify={notify}
              />
            )}
            {currentTab === 'customers' && !scopedCustomerId && (
              <CustomerManagementPage
                db={db}
                isAdmin={isAdmin}
                onCreateCustomer={handleCreateCustomer}
                onUpdateCustomer={handleUpdateCustomer}
                onDeleteCustomer={handleDeleteCustomer}
                notify={notify}
              />
            )}
            {currentTab === 'accounts' && isAdmin && !scopedCustomerId && (
              <CustomerAccountsPage
                session={session}
                db={db}
                onCreateCustomer={handleCreateCustomer}
                onRefreshState={() => loadState(session, true)}
                notify={notify}
              />
            )}
            {currentTab === 'reports' && (
              <MonthlyReportsPage
                db={db}
                isAdmin={isAdmin}
                allowCustomerPdf={Boolean(scopedCustomerId)}
                onSaveRecord={handleSaveRecord}
                onClearDay={handleClearDay}
                notify={notify}
              />
            )}
            {currentTab === 'history' && <CollectionHistoryPage db={db} />}
            {currentTab === 'settings' && !scopedCustomerId && (
              <SettingsPage
                db={db}
                isAdmin={isAdmin}
                onSaveSettings={handleSaveSettings}
                notify={notify}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
