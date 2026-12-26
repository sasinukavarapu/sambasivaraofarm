import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { authenticateUser } from '../../data/attendanceStore';
import { sanitizeIdentifier } from '../../utils/sanitize';
import SpatialGlassCard from '../SpatialGlassCard';
import { assetUrl } from '../../utils/assetUrl';

export default function SignInPage({ members, onSignIn, onBackToStore }) {
  const [role, setRole] = useState('customer');
  const [identifier, setIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const switchRole = (nextRole) => {
    setRole(nextRole);
    setIdentifier('');
    setPin('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const cleanId = sanitizeIdentifier(identifier, 80);
      const session = await authenticateUser(role, cleanId, pin, members);
      setPin('');
      onSignIn(session);
    } catch (err) {
      setError(
        err.message ||
          (role === 'admin'
            ? 'Invalid administrator credentials.'
            : 'Invalid Member ID / Phone or PIN.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full text-[#FAF6EE]">
      {/* Floating visionOS Top Ornament */}
      <div className="mx-auto max-w-[1180px] px-6 pt-5 md:px-10">
        <div className="vision-ornament flex items-center justify-between rounded-full px-5 py-2.5">
          <button
            onClick={onBackToStore}
            className="vision-pill-btn inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FAF6EE] transition hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#F2B830]" />
            <span>Back to Milk &amp; Ghee Store</span>
          </button>

          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-[#F2B830]/75 bg-[#8D1319] shadow-sm">
              <img
                src={assetUrl('assets/sambasiva-icon.jpg')}
                alt="Sambasiva Dairy"
                className="h-full w-full object-cover object-top"
              />
            </span>
            <span className="font-editorial text-lg font-bold">Sambasiva Portal</span>
          </div>
        </div>
      </div>

      {/* Main Spatial Split Sign-In Layout */}
      <div className="mx-auto grid max-w-[1140px] grid-cols-1 items-center gap-8 px-6 pt-10 pb-16 md:grid-cols-12 md:px-10">
        {/* Left Spatial Glass Overview Card */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="md:col-span-5"
        >
          <SpatialGlassCard className="p-8 md:p-10" tiltStrength={6}>
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#F2B830]">
              Sambasiva Dairy · Spatial Attendance
            </p>
            <h1 className="mt-3 font-editorial text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
              Dawn Delivery Ledger
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#FAF6EE]/80">
              Track every morning packet of Pure Farm Milk and every Bilona Ghee packet
              dispatch with complete transparency.
            </p>

            <div className="mt-8 space-y-4 border-t border-white/15 pt-6 text-xs">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B830]" />
                <div>
                  <p className="font-bold uppercase tracking-[0.14em] text-[#FAF6EE]">
                    Admin Access
                  </p>
                  <p className="mt-0.5 text-[#FAF6EE]/70">
                    Add new dairy members, view every member&apos;s monthly calendar, and
                    mark or edit daily deliveries.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B830]" />
                <div>
                  <p className="font-bold uppercase tracking-[0.14em] text-[#FAF6EE]">
                    Customer View (Read-Only)
                  </p>
                  <p className="mt-0.5 text-[#FAF6EE]/70">
                    Customers sign in with <span className="font-bold">name@SDviewer</span>, Member
                    ID, or Phone to view only their own milk &amp; ghee attendance.
                  </p>
                </div>
              </div>
            </div>
          </SpatialGlassCard>
        </motion.div>

        {/* Right Spatial Sign-In Window */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08 }}
          className="vision-glass-deep rounded-[2rem] p-8 md:col-span-7 md:p-10"
        >
          {/* Role Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-black/35 p-1.5">
            {[
              { id: 'customer', label: 'Customer Sign In', icon: UserCheck },
              { id: 'admin', label: 'Admin Sign In', icon: ShieldCheck },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = role === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchRole(tab.id)}
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold uppercase tracking-[0.14em] transition-all ${
                    active
                      ? 'bg-[#F5EFE4] text-[#7E1218] shadow-sm'
                      : 'text-[#FAF6EE]/75 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                {role === 'admin' ? 'Admin Email' : 'Viewer Mail (name@SDviewer), ID, or Phone'}
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={
                  role === 'admin'
                    ? 'admin@sambasivadairy.in'
                    : 'e.g. rameshnaidu@SDviewer or SD-101'
                }
                className="mt-2 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[#FAF6EE] placeholder:text-white/40 outline-none backdrop-blur-md transition focus:border-[#F2B830] focus:bg-white/15"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                Passcode / PIN
              </label>
              <div className="relative mt-2">
                <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#F2B830]/75" />
                <input
                  type={showPin ? 'text' : 'password'}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder={role === 'admin' ? 'Enter admin PIN' : 'Enter 4-digit PIN'}
                  className="w-full rounded-xl border border-white/20 bg-white/10 py-3 pr-11 pl-11 text-sm text-[#FAF6EE] placeholder:text-white/40 outline-none backdrop-blur-md transition focus:border-[#F2B830] focus:bg-white/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((s) => !s)}
                  aria-label="Toggle PIN visibility"
                  className="absolute top-1/2 right-3.5 -translate-y-1/2 cursor-pointer text-[#FAF6EE]/60 hover:text-white"
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-400/35 bg-rose-950/50 px-4 py-3 text-xs font-medium text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-full border border-[#F2B830]/40 bg-gradient-to-b from-[#B31922] to-[#7E1218] py-3.5 text-xs font-extrabold uppercase tracking-[0.22em] text-[#FAF6EE] shadow-md transition hover:brightness-110 disabled:opacity-60"
            >
              {submitting
                ? 'Authenticating...'
                : role === 'admin'
                ? 'Sign In to Admin Ledger'
                : 'View My Attendance'}
            </button>
          </form>

          <p className="mt-7 border-t border-white/15 pt-5 text-[11px] text-[#FAF6EE]/65">
            Protected by salted scrypt authentication &amp; brute-force rate limiting.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
