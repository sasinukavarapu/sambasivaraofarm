import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Minus, Plus, Sparkles } from 'lucide-react';
import { PRODUCTS } from '../data/products';
import BackgroundVideo from './BackgroundVideo';
import SpatialGlassCard from './SpatialGlassCard';
import { assetUrl } from '../utils/assetUrl';

function StudioMilkPacketCardVisual() {
  return (
    <svg
      viewBox="0 0 190 250"
      className="h-[235px] w-auto drop-shadow-[0_22px_28px_rgba(20,2,4,0.45)] transition-transform duration-500 group-hover:scale-[1.05]"
    >
      <defs>
        <linearGradient id="cardMilkPouch" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ECE3D0" />
          <stop offset="28%" stopColor="#FFFDF8" />
          <stop offset="68%" stopColor="#F8F3E8" />
          <stop offset="100%" stopColor="#DDD1BC" />
        </linearGradient>
      </defs>

      {/* Top Heat Seal Band */}
      <rect x="34" y="16" width="122" height="16" rx="3" fill="#EFE5D2" stroke="rgba(141,19,25,0.25)" strokeWidth="1.2" />
      {[46, 58, 70, 82, 94, 106, 118, 130, 142].map((x) => (
        <line key={x} x1={x} y1="18" x2={x} y2="30" stroke="#8D1319" strokeWidth="1" opacity="0.28" />
      ))}

      {/* Pillow Milk Pouch Body */}
      <path
        d="M34 32 L156 32 Q170 128 158 216 Q95 228 32 216 Q20 128 34 32 Z"
        fill="url(#cardMilkPouch)"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="2"
      />

      {/* Printed Label Panel */}
      <rect x="42" y="76" width="106" height="88" rx="10" fill="#FAF6EE" stroke="rgba(141,19,25,0.18)" strokeWidth="1" />
      <rect x="42" y="76" width="106" height="22" rx="6" fill="#8D1319" />
      <text x="95" y="91" textAnchor="middle" fill="#FFF8EC" fontSize="8.5" fontWeight="800" letterSpacing="1.8">
        SAMBASIVA DAIRY
      </text>
      <text
        x="95" y="122" textAnchor="middle" fill="#1C130E" fontSize="20" fontWeight="700"
        fontFamily="Playfair Display, Georgia, serif"
      >
        Farm Milk
      </text>
      <text x="95" y="144" textAnchor="middle" fill="#8D1319" fontSize="7.5" fontWeight="700" letterSpacing="1.4">
        DAWN FRESH PACKET
      </text>

      {/* Bottom Seal Band */}
      <path d="M32 214 Q95 224 158 214 L156 230 Q95 238 34 230 Z" fill="#E8DEC9" />
      {[46, 58, 70, 82, 94, 106, 118, 130, 142].map((x) => (
        <line key={x} x1={x} y1="219" x2={x} y2="230" stroke="#8D1319" strokeWidth="1" opacity="0.25" />
      ))}
      <path d="M44 46 Q38 126 44 202" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

function StudioGheePacketCardVisual() {
  return (
    <svg
      viewBox="0 0 210 250"
      className="h-[235px] w-auto drop-shadow-[0_22px_28px_rgba(35,8,8,0.35)] transition-transform duration-500 group-hover:scale-[1.04]"
    >
      <defs>
        <linearGradient id="cardFoilTrim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7A581E" />
          <stop offset="28%" stopColor="#E5BF67" />
          <stop offset="55%" stopColor="#FFF0B5" />
          <stop offset="82%" stopColor="#B4842E" />
          <stop offset="100%" stopColor="#634513" />
        </linearGradient>
        <linearGradient id="cardPouchBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF7E4" />
          <stop offset="55%" stopColor="#F5E5C0" />
          <stop offset="100%" stopColor="#DFC48B" />
        </linearGradient>
        <linearGradient id="cardGheeLiquid" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE173" />
          <stop offset="40%" stopColor="#F0A51A" />
          <stop offset="100%" stopColor="#BD6805" />
        </linearGradient>
      </defs>

      {/* Top Foil Crimp */}
      <rect x="36" y="16" width="138" height="18" rx="3" fill="url(#cardFoilTrim)" />
      {[48, 62, 76, 90, 104, 118, 132, 146, 160].map((x) => (
        <line key={x} x1={x} y1="18" x2={x} y2="32" stroke="#6E460B" strokeWidth="1" opacity="0.45" />
      ))}

      {/* Stand-up Gusset Pouch */}
      <path
        d="M36 34 L174 34 L182 206 Q182 228 158 230 L52 230 Q28 228 28 206 Z"
        fill="url(#cardPouchBody)"
        stroke="rgba(180,130,45,0.6)"
        strokeWidth="2"
      />

      {/* Heritage Crimson Header Band */}
      <path d="M33 54 L177 54 L179 102 L31 102 Z" fill="#8D1319" />
      <text x="105" y="72" textAnchor="middle" fill="#F2B830" fontSize="8.5" fontWeight="700" letterSpacing="1.8">
        SAMBASIVA DAIRY
      </text>
      <text
        x="105" y="94" textAnchor="middle" fill="#FFF8EC" fontSize="20" fontWeight="700"
        fontFamily="Playfair Display, Georgia, serif"
      >
        Bilona Ghee
      </text>

      {/* Arch Window Showing Golden Danedar Ghee */}
      <path
        d="M46 116 Q105 108 164 116 L168 196 Q105 208 42 196 Z"
        fill="url(#cardGheeLiquid)"
        stroke="#D49A30"
        strokeWidth="1.8"
      />
      <ellipse cx="105" cy="126" rx="52" ry="6" fill="#FFEC9E" opacity="0.7" />
      <circle cx="72" cy="176" r="2" fill="#FFF2B8" opacity="0.6" />
      <circle cx="128" cy="182" r="2.2" fill="#FFF2B8" opacity="0.6" />
      <text x="105" y="162" textAnchor="middle" fill="#5A2C02" fontSize="7.6" fontWeight="800" letterSpacing="1.1">
        SMALL BATCH · PURE GOLD
      </text>

      {/* Bottom Foil Gusset */}
      <path d="M34 212 Q105 222 176 212 L172 228 Q105 236 38 228 Z" fill="url(#cardFoilTrim)" opacity="0.9" />
      <rect x="40" y="40" width="12" height="170" rx="6" fill="rgba(255,255,255,0.34)" />
    </svg>
  );
}

function ProductCard({ product, onAddToCart, isGhee }) {
  const [variantIdx, setVariantIdx] = useState(1);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const variant = product.variants[variantIdx] || product.variants[0];

  const handleAdd = () => {
    onAddToCart(product, variant, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      className="group h-full"
    >
      <SpatialGlassCard className="flex h-full flex-col justify-between p-7 sm:p-10" tiltStrength={5}>
        {/* Visual Stage */}
        <div className="relative mb-8 flex h-[270px] items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-[#2A060A]/80 p-6 shadow-inner">
          <div className="pointer-events-none absolute inset-0 opacity-40">
            <BackgroundVideo
              src={assetUrl(isGhee ? 'videos/golden-drizzle.mp4' : 'videos/milk-pour.mp4')}
              playbackRate={0.78}
              className="mix-blend-screen saturate-110"
            />
          </div>
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: isGhee
                ? 'radial-gradient(circle at 50% 55%, rgba(242,184,48,0.28), rgba(62,8,12,0.82) 74%)'
                : 'radial-gradient(circle at 50% 55%, rgba(255,250,242,0.20), rgba(62,8,12,0.82) 74%)',
            }}
          />
          <span className="vision-ornament absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[9px] font-bold uppercase tracking-[0.22em] text-[#FAF6EE]">
            <Sparkles className="h-3 w-3 text-[#F2B830]" />
            {isGhee ? 'Hand-Churned' : 'Morning Chilled'}
          </span>

          <div className="relative z-10 flex items-center justify-center">
            {isGhee ? <StudioGheePacketCardVisual /> : <StudioMilkPacketCardVisual />}
          </div>
        </div>

        {/* Product Copy & Controls */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#9E141C]">
            {product.eyebrow}
          </p>
          <h3 className="mt-2 font-editorial text-3xl font-bold tracking-tight text-[#22110C] sm:text-4xl">
            {product.name}
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#4A2E24]">
            {product.description}
          </p>

          {/* Size / Price Selector */}
          <div
            className={`mt-6 grid gap-2.5 ${
              product.variants.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'
            }`}
          >
            {product.variants.map((v, idx) => {
              const active = idx === variantIdx;
              return (
                <button
                  key={v.id}
                  onClick={() => setVariantIdx(idx)}
                  className={`cursor-pointer rounded-2xl border px-3 py-2.5 text-left transition-all duration-200 ${
                    active
                      ? 'border-[#8D1319] bg-[#8D1319] text-[#FFFDF8] shadow-md'
                      : 'border-[#8D1319]/20 bg-white/70 text-[#22110C] hover:border-[#8D1319]/50 hover:bg-white'
                  }`}
                >
                  <span className="block text-[9px] font-bold uppercase tracking-[0.16em] opacity-75">
                    {v.label}
                  </span>
                  <span className="block text-base font-extrabold">₹{v.price}</span>
                </button>
              );
            })}
          </div>

          {/* Qty + CTA */}
          <div className="mt-5 flex items-center gap-3">
            <div className="flex items-center rounded-full border border-[#8D1319]/25 bg-white/75 px-2 py-1.5 backdrop-blur-md">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#22110C]/80 transition hover:bg-[#8D1319]/10 hover:text-[#8D1319]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-8 text-center text-sm font-bold text-[#22110C]">
                {qty}
              </span>
              <button
                onClick={() => setQty((q) => q + 1)}
                aria-label="Increase quantity"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#22110C]/80 transition hover:bg-[#8D1319]/10 hover:text-[#8D1319]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              onClick={handleAdd}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#F2B830]/40 bg-gradient-to-b from-[#B31922] to-[#7E1218] px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#FAF6EE] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_24px_rgba(141,19,25,0.45)] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
            >
              {added ? (
                <>
                  <Check className="h-4 w-4 text-[#F2B830]" />
                  <span>Added to Cart</span>
                </>
              ) : (
                <span>Add · ₹{variant.price * qty}</span>
              )}
            </button>
          </div>
        </div>
      </SpatialGlassCard>
    </motion.div>
  );
}

export default function ProductDuoSection({ onAddToCart }) {
  return (
    <section
      id="shop"
      className="relative z-10 w-full px-6 py-24 text-[#22110C] md:px-14 md:py-32"
    >
      <div className="mx-auto max-w-[1260px]">
        <div className="mb-14 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#8D1319]">
              Sambasiva Essentials · Only Two Things, Done Right
            </p>
            <h2 className="mt-2 font-editorial text-4xl font-bold tracking-tight text-[#22110C] sm:text-5xl">
              Pure Milk &amp; Bilona Ghee
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#3B2017]">
            We never dilute our focus across dozens of SKUs. Every morning batch at
            Sambasiva Dairy goes strictly into chilled sealed milk packets and
            traditional hand-churned ghee packets.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <ProductCard product={PRODUCTS.milk} onAddToCart={onAddToCart} isGhee={false} />
          <ProductCard product={PRODUCTS.ghee} onAddToCart={onAddToCart} isGhee={true} />
        </div>
      </div>
    </section>
  );
}
