import React from 'react';
import BackgroundVideo from './BackgroundVideo';
import { assetUrl } from '../utils/assetUrl';

export default function FooterSection({ onScrollTo, onOpenPortal, onOpenMilkAttendance }) {
  return (
    <footer id="contact" className="relative z-10 px-6 pt-8 pb-10 text-[#22110C] md:px-14">
      <div className="vision-glass mx-auto max-w-[1260px] overflow-hidden rounded-[2.2rem]">
        <div className="grid grid-cols-1 gap-12 px-8 py-14 md:grid-cols-12 md:px-14">
          {/* Left Brand Pitch & Order CTA */}
          <div className="md:col-span-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-[#F2B830]/75 bg-[#8D1319] shadow-md">
                <img
                  src={assetUrl('assets/sambasiva-icon.jpg')}
                  alt="Sambasiva Dairy"
                  className="h-full w-full object-cover object-top"
                />
              </span>
              <span className="font-editorial text-xl font-bold text-[#22110C]">
                Sambasiva Dairy
              </span>
            </div>

            <p className="mt-5 max-w-sm text-base leading-relaxed text-[#4A2E24]">
              Raw dawn-chilled milk packets &amp; hand-churned golden bilona ghee packets —
              crafted daily in small batches at Sambasiva Dairy.
            </p>

            <button
              onClick={() => onScrollTo('shop')}
              className="mt-6 cursor-pointer rounded-full border border-[#F2B830]/40 bg-gradient-to-b from-[#B31922] to-[#7E1218] px-7 py-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#FAF6EE] shadow-md transition-all duration-300 hover:scale-[1.03]"
            >
              Order Now
            </button>
          </div>

          {/* Right Columns: Explore & Connect */}
          <div className="grid grid-cols-2 gap-8 md:col-span-6 md:justify-items-end">
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8D1319]">
                Explore
              </h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#4A2E24]">
                <li>
                  <button
                    onClick={() => onScrollTo('process')}
                    className="cursor-pointer transition hover:text-[#8D1319]"
                  >
                    Our Process
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => onScrollTo('shop')}
                    className="cursor-pointer transition hover:text-[#8D1319]"
                  >
                    Pure Farm Milk
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => onScrollTo('shop')}
                    className="cursor-pointer transition hover:text-[#8D1319]"
                  >
                    Bilona Ghee
                  </button>
                </li>
                <li>
                  <button
                    onClick={onOpenPortal}
                    className="cursor-pointer font-semibold text-[#8D1319] transition hover:opacity-80"
                  >
                    Attendance Portal (Sign In)
                  </button>
                </li>
                <li>
                  <button
                    onClick={onOpenMilkAttendance}
                    className="cursor-pointer font-semibold text-[#B46908] transition hover:opacity-80"
                  >
                    Milk Attendance System
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => onScrollTo('hero')}
                    className="cursor-pointer transition hover:text-[#8D1319]"
                  >
                    Back to Top
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8D1319]">
                Connect
              </h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#4A2E24]">
                <li>Morning Dispatch · 5:30 AM</li>
                <li>Farm Direct · Andhra Pradesh</li>
                <li>
                  <a
                    href="mailto:hello@sambasivadairy.in"
                    className="transition hover:text-[#8D1319]"
                  >
                    hello@sambasivadairy.in
                  </a>
                </li>
                <li className="text-xs opacity-60">
                  © {new Date().getFullYear()} Sambasiva Dairy
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Panoramic Spatial Video Ribbon */}
        <div className="relative h-28 w-full overflow-hidden border-t border-white/15 bg-gradient-to-r from-[#5A0A0F]/80 via-[#8D1319]/80 to-[#5A0A0F]/80">
          <div className="pointer-events-none absolute inset-0 opacity-35">
            <BackgroundVideo
              src={assetUrl('videos/golden-drizzle.mp4')}
              playbackRate={0.75}
              className="mix-blend-screen"
            />
          </div>
          <div className="relative z-10 mx-auto flex h-full items-center justify-between px-8 text-[#F5EFE4] md:px-14">
            <div className="flex items-center gap-4">
              <svg viewBox="0 0 80 100" className="h-20 w-auto translate-y-1 drop-shadow-md">
                <rect x="14" y="8" width="52" height="8" rx="2" fill="#EFE5D2" />
                <path d="M14 16 L66 16 Q72 52 66 86 Q40 92 14 86 Q8 52 14 16 Z" fill="#FAF6EE" />
                <rect x="20" y="34" width="40" height="32" rx="4" fill="#8D1319" />
                <text x="40" y="50" textAnchor="middle" fill="#FFF8EC" fontSize="8" fontWeight="700">MILK</text>
                <text x="40" y="60" textAnchor="middle" fill="#F2B830" fontSize="6" fontWeight="700">PACK</text>
              </svg>
              <div>
                <p className="font-editorial text-xl font-bold tracking-tight sm:text-2xl">
                  Milk &amp; Ghee — Nothing Else.
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#F2B830]">
                  100% Traceable · Tamper-Sealed Packets · Daily Small Batch
                </p>
              </div>
            </div>

            <span className="hidden font-editorial text-4xl font-bold italic text-[#F5EFE4]/20 md:block">
              Sambasiva
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
