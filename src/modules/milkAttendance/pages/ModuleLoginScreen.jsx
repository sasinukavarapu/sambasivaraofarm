import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import SpatialGlassCard from '../../../components/SpatialGlassCard';
import { loginMilkModule } from '../services/milkAttendanceApi';
import { sanitizeIdentifier } from '../../../utils/sanitize';

export default function ModuleLoginScreen({ onSuccess, onBackToStore }) {
  const [role, setRole] = useState('admin');
  const [identifier, setIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const cleanId = sanitizeIdentifier(identifier, 80);
      if (!cleanId || !pin) {
        throw new Error('Identifier and password/PIN are required.');
      }
      const sessionData = await loginMilkModule(role, cleanId, pin);
      setPin('');
      onSuccess(sessionData);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full px-6 py-12 text-[#FAF6EE]">
      <div className="mx-auto max-w-[1080px]">
        <button
          type="button"
          onClick={onBackToStore}
          className="vision-pill-btn mb-8 inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FAF6EE]"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#F2B830]" />
          Back to Sambasiva Dairy
        </button>
      </div>

      <div className="mx-auto grid max-w-[1080px] grid-cols-1 items-center gap-8 md:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="md:col-span-5"
        >
          <SpatialGlassCard className="p-8" tiltStrength={6}>
            <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F2B830]">
              Milk Attendance Module
            </p>
            <h1 className="mt-3 font-editorial text-4xl font-bold leading-tight">
              Spatial Collection &amp; Billing
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#FAF6EE]/80">
              Morning and evening customer attendance, quantity tiers, automatic INR pricing,
              monthly PDF/Excel reports, and role-enforced security.
            </p>

            <div className="mt-6 space-y-3 border-t border-white/15 pt-5 text-xs">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B830]" />
                <p className="text-[#FAF6EE]/80">
                  <strong className="text-[#FAF6EE]">Administrator:</strong> Full read/write
                  attendance, customers, prices, and report exports.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B830]" />
                <p className="text-[#FAF6EE]/80">
                  <strong className="text-[#FAF6EE]">Customer / Viewer:</strong> Customers sign in
                  with <span className="font-bold">name@SDviewer</span> (or Customer ID / Phone) +
                  password to view only their own records.
                </p>
              </div>
            </div>
          </SpatialGlassCard>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          className="vision-glass-deep rounded-[2rem] p-8 md:col-span-7 md:p-10"
        >
          <div className="grid grid-cols-2 gap-1.5 rounded-full border border-white/15 bg-black/35 p-1.5">
            <button
              type="button"
              onClick={() => {
                setRole('admin');
                setIdentifier('');
                setPin('');
                setError('');
              }}
              className={`cursor-pointer rounded-full py-2.5 text-xs font-bold uppercase tracking-[0.16em] transition ${
                role === 'admin' ? 'bg-[#F5EFE4] text-[#7E1218]' : 'text-[#FAF6EE]/75'
              }`}
            >
              Administrator
            </button>
            <button
              type="button"
              onClick={() => {
                setRole('viewer');
                setIdentifier('');
                setPin('');
                setError('');
              }}
              className={`cursor-pointer rounded-full py-2.5 text-xs font-bold uppercase tracking-[0.16em] transition ${
                role === 'viewer' ? 'bg-[#F5EFE4] text-[#7E1218]' : 'text-[#FAF6EE]/75'
              }`}
            >
              Viewer (Read-Only)
            </button>
          </div>

          <form onSubmit={handleSubmit} autoComplete="off" className="mt-6 space-y-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                {role === 'admin' ? 'Admin Email' : 'Viewer Mail (name@SDviewer) or Customer ID'}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={
                  role === 'admin'
                    ? 'Enter administrator email'
                    : 'e.g. rameshnaidu@SDviewer or SD-101'
                }
                className="mt-1.5 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[#FAF6EE] placeholder:text-white/40 outline-none focus:border-[#F2B830]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                Password / PIN
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#F2B830]/75" />
                <input
                  type={showPin ? 'text' : 'password'}
                  required
                  maxLength={128}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Enter password or PIN"
                  className="w-full rounded-xl border border-white/20 bg-white/10 py-3 pr-11 pl-11 text-sm text-[#FAF6EE] placeholder:text-white/40 outline-none focus:border-[#F2B830]"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((s) => !s)}
                  aria-label={showPin ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-3.5 -translate-y-1/2 cursor-pointer text-white/60 hover:text-white"
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full cursor-pointer rounded-full border border-[#F2B830]/40 bg-gradient-to-b from-[#B31922] to-[#7E1218] py-3.5 text-xs font-extrabold uppercase tracking-[0.2em] text-[#FAF6EE] shadow-md transition hover:brightness-110 disabled:opacity-60"
            >
              {loading
                ? 'Authenticating...'
                : role === 'admin'
                ? 'Sign In to Admin Command Center'
                : 'Sign In to Read-Only Viewer'}
            </button>
          </form>

          <p className="mt-5 border-t border-white/15 pt-4 text-[11px] text-[#FAF6EE]/60">
            Accounts are protected with salted scrypt hashing, signed bearer sessions, and
            automatic login rate-limiting.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
