import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, Menu, ShoppingBag, X } from 'lucide-react';
import { assetUrl } from '../utils/assetUrl';

export default function Navbar({
  cartCount,
  onOpenCart,
  onScrollTo,
  onOpenPortal,
  onOpenMilkAttendance,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleMobileAction = (fn) => {
    setMobileMenuOpen(false);
    fn?.();
  };

  return (
    <header className="pointer-events-none fixed top-3 left-0 right-0 z-50 px-3 sm:top-4 sm:px-8">
      <div className="vision-ornament pointer-events-auto mx-auto flex max-w-[1280px] items-center justify-between rounded-full px-3 py-2 text-[#F6F1E8] sm:px-6 sm:py-2.5">
        {/* Left: Sambasiva Spatial Mark */}
        <button
          onClick={() => onScrollTo('hero')}
          className="group flex shrink-0 cursor-pointer items-center gap-2.5 text-left focus:outline-none sm:gap-3"
        >
          <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-[#F2B830]/75 bg-[#8D1319]/80 shadow-md transition-transform duration-300 group-hover:scale-105 sm:h-10 sm:w-10">
            <img
              src={assetUrl('assets/sambasiva-icon.jpg')}
              alt="Sambasiva Dairy"
              className="h-full w-full object-cover object-top"
            />
          </span>
          <div className="leading-none">
            <span className="block font-editorial text-base font-bold tracking-tight text-[#FAF6EE] sm:text-lg">
              Sambasiva
            </span>
            <span className="block text-[8px] font-semibold uppercase tracking-[0.22em] text-[#F2B830] sm:text-[9px] sm:tracking-[0.26em]">
              Spatial Dairy
            </span>
          </div>
        </button>

        {/* Center: Floating Glass Navigation (Desktop) */}
        <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-black/20 p-1 text-[10px] font-semibold uppercase tracking-[0.2em] md:flex">
          <button
            onClick={() => onScrollTo('process')}
            className="cursor-pointer rounded-full px-4 py-2 text-[#FAF6EE]/80 transition hover:bg-white/15 hover:text-white"
          >
            Our Process
          </button>
          <button
            onClick={() => onScrollTo('shop')}
            className="cursor-pointer rounded-full px-4 py-2 text-[#FAF6EE]/80 transition hover:bg-white/15 hover:text-white"
          >
            Milk &amp; Ghee
          </button>
          <button
            onClick={onOpenPortal}
            className="cursor-pointer rounded-full px-4 py-2 text-[#F2B830] transition hover:bg-white/15 hover:text-[#FFE08A]"
          >
            Attendance
          </button>
          <button
            onClick={onOpenMilkAttendance}
            className="cursor-pointer rounded-full border border-[#F2B830]/35 bg-[#F2B830]/12 px-4 py-2 text-[#FFE396] transition hover:bg-[#F2B830]/25 hover:text-white"
          >
            Milk Attendance
          </button>
          <button
            onClick={() => onScrollTo('contact')}
            className="cursor-pointer rounded-full px-4 py-2 text-[#FAF6EE]/80 transition hover:bg-white/15 hover:text-white"
          >
            Contact
          </button>
        </nav>

        {/* Right: Spatial Action Pills */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            onClick={onOpenMilkAttendance}
            className="vision-pill-btn hidden cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FFE396] transition hover:scale-[1.03] sm:inline-flex md:hidden"
          >
            <span>Milk Attendance</span>
          </button>

          <button
            onClick={onOpenPortal}
            className="vision-pill-btn hidden cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FAF6EE] transition hover:scale-[1.03] hover:bg-white/25 sm:inline-flex"
          >
            <CalendarCheck className="h-3.5 w-3.5 text-[#F2B830]" />
            <span>Sign In</span>
          </button>

          {cartCount > 0 && (
            <button
              onClick={onOpenCart}
              aria-label="Open shopping cart"
              className="vision-pill-btn relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#FAF6EE] transition hover:scale-105"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F2B830] px-1 text-[10px] font-bold text-[#1C130E]">
                {cartCount}
              </span>
            </button>
          )}

          <button
            onClick={() => onScrollTo('shop')}
            className="cursor-pointer rounded-full border border-[#F2B830]/40 bg-gradient-to-b from-[#B31922] to-[#7E1218] px-3.5 py-2 text-[10px] font-bold uppercase tracking-[0.15em] text-[#FAF6EE] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_20px_rgba(141,19,25,0.45)] transition hover:scale-[1.03] active:scale-[0.98] sm:px-5 sm:tracking-[0.18em]"
          >
            Order Now
          </button>

          {/* Compact Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="vision-pill-btn inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#FAF6EE] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Glass Navigation Dropdown Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="vision-glass-deep pointer-events-auto mx-auto mt-2.5 max-w-[1280px] rounded-3xl p-4 text-[#FAF6EE] md:hidden"
          >
            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleMobileAction(onOpenMilkAttendance)}
                className="col-span-2 flex items-center justify-center gap-2 rounded-2xl border border-[#F2B830]/45 bg-[#F2B830]/20 px-4 py-3 text-[#FFE396]"
              >
                <CalendarCheck className="h-4 w-4 text-[#F2B830]" />
                <span>Milk Attendance System</span>
              </button>
              <button
                type="button"
                onClick={() => handleMobileAction(onOpenPortal)}
                className="rounded-2xl border border-white/15 bg-white/10 px-3 py-3 text-[#F2B830]"
              >
                Portal Sign In
              </button>
              <button
                type="button"
                onClick={() => handleMobileAction(() => onScrollTo('process'))}
                className="rounded-2xl border border-white/15 bg-white/10 px-3 py-3 text-[#FAF6EE]"
              >
                Our Process
              </button>
              <button
                type="button"
                onClick={() => handleMobileAction(() => onScrollTo('shop'))}
                className="rounded-2xl border border-white/15 bg-white/10 px-3 py-3 text-[#FAF6EE]"
              >
                Milk &amp; Ghee
              </button>
              <button
                type="button"
                onClick={() => handleMobileAction(() => onScrollTo('contact'))}
                className="rounded-2xl border border-white/15 bg-white/10 px-3 py-3 text-[#FAF6EE]"
              >
                Contact Us
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
