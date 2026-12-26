import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { Minus, Plus, Check } from 'lucide-react';
import { PROCESS_STEPS, PRODUCTS } from '../data/products';
import DairyProcessCanvas from './DairyProcessCanvas';
import BackgroundVideo from './BackgroundVideo';
import SpatialGlassCard from './SpatialGlassCard';
import { assetUrl } from '../utils/assetUrl';

/**
 * Artisanal hammered brass katori bowl & ladle dripping golden ghee (shown alongside Ghee Jar in Step 4).
 */
function BrassGheeBowlVisual() {
  return (
    <div className="relative flex flex-col items-center select-none">
      <svg viewBox="0 -26 240 246" className="h-[225px] w-[235px] overflow-visible drop-shadow-[0_24px_34px_rgba(25,4,6,0.55)] sm:h-[275px] sm:w-[285px]">
        <defs>
          <radialGradient id="gheeSurface" cx="45%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#FFE98A" />
            <stop offset="50%" stopColor="#F0A51A" />
            <stop offset="100%" stopColor="#B86404" />
          </radialGradient>
          <linearGradient id="brassBody" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#6B4A14" />
            <stop offset="25%" stopColor="#DFB356" />
            <stop offset="52%" stopColor="#FFF0B0" />
            <stop offset="78%" stopColor="#AD7A24" />
            <stop offset="100%" stopColor="#52370C" />
          </linearGradient>
        </defs>

        {/* Dripping Brass Spoon above Bowl */}
        <g transform="translate(26, 6) rotate(-12)">
          <rect x="85" y="12" width="124" height="9" rx="4.5" fill="url(#brassBody)" />
          <ellipse cx="78" cy="20" rx="34" ry="13" fill="url(#brassBody)" />
          <ellipse cx="78" cy="18" rx="26" ry="8" fill="url(#gheeSurface)" />
          {/* Molten golden drop */}
          <path d="M62 31 Q57 54 62 66 Q67 54 62 31 Z" fill="#F5B22A" />
          <circle cx="62" cy="74" r="4.2" fill="#FFE07D" />
        </g>

        {/* Brass Katori Bowl */}
        <path
          d="M36 105 Q36 188 120 188 Q204 188 204 105 Z"
          fill="url(#brassBody)"
        />
        <ellipse cx="120" cy="105" rx="84" ry="24" fill="url(#brassBody)" />
        <ellipse cx="120" cy="106" rx="75" ry="18" fill="url(#gheeSurface)" />

        {/* Rim specular highlight */}
        <ellipse
          cx="120"
          cy="105"
          rx="84"
          ry="24"
          fill="none"
          stroke="rgba(255,244,195,0.65)"
          strokeWidth="1.5"
        />
        {/* Golden ghee shimmer */}
        <ellipse cx="96" cy="102" rx="22" ry="4.5" fill="rgba(255,255,255,0.45)" />
      </svg>
    </div>
  );
}

export default function ProcessStorySection({ onAddToCart, selectedProduct, onSelectProduct }) {
  const containerRef = useRef(null);
  const progressRef = useRef(0);
  const [activeStep, setActiveStep] = useState(0);
  const [stepProgress, setStepProgress] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(1);
  const [qty, setQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    progressRef.current = v;
    setStepProgress(v);
    if (v < 0.24) setActiveStep(0);
    else if (v < 0.49) setActiveStep(1);
    else if (v < 0.74) setActiveStep(2);
    else setActiveStep(3);
  });

  useEffect(() => {
    setSelectedVariantIdx(1);
    setQty(1);
  }, [selectedProduct]);

  const product = PRODUCTS[selectedProduct];
  const variant = product.variants[selectedVariantIdx] || product.variants[0];
  const currentStep = PROCESS_STEPS[activeStep];
  const isFinale = activeStep === 3;

  // Step 1 splash visibility fades cleanly as Step 2 Makhan appears
  const splashOpacity = stepProgress < 0.21 ? 1 : Math.max(0, 1 - (stepProgress - 0.21) / 0.08);
  const splashScale = 1 - Math.min(0.22, stepProgress * 0.9);

  const handleAdd = () => {
    onAddToCart(product, variant, qty);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1600);
  };

  return (
    <section
      id="process"
      ref={containerRef}
      className="relative h-[460vh] w-full text-[#F5EFE4]"
    >
      {/* Sticky Fullscreen Spatial Cinema Viewport */}
      <div className="sticky top-0 flex h-screen w-full flex-col justify-between overflow-hidden px-6 pt-24 pb-8 md:px-14">
        {/* Bright Spatial Spotlight Backdrop (80% Rich White + 20% Pale Yellow) */}
        <div
          className="pointer-events-none absolute inset-0 transition-colors duration-700"
          style={{
            background:
              activeStep === 2
                ? 'radial-gradient(circle at 50% 52%, rgba(255,246,196,0.72) 0%, rgba(255,253,247,0.84) 58%, rgba(255,240,165,0.68) 100%)'
                : 'radial-gradient(circle at 50% 52%, rgba(255,255,255,0.84) 0%, rgba(255,253,246,0.82) 65%, rgba(255,243,184,0.62) 100%)',
          }}
        />

        {/* Step-matched Realistic Animated Background Videos */}
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <BackgroundVideo
            src={assetUrl('videos/milk-pour.mp4')}
            active={activeStep === 0 || (activeStep === 3 && selectedProduct === 'milk')}
            playbackRate={0.78}
            className="absolute inset-0 opacity-35 mix-blend-screen saturate-50 contrast-110"
          />
          <BackgroundVideo
            src={assetUrl('videos/milk-swirl.mp4')}
            active={activeStep === 1}
            playbackRate={0.75}
            className="absolute inset-0 opacity-35 mix-blend-screen saturate-50 contrast-110"
          />
          <BackgroundVideo
            src={assetUrl('videos/ghee-bubbles.mp4')}
            active={activeStep === 2}
            playbackRate={0.85}
            className="absolute inset-0 opacity-40 mix-blend-screen saturate-125 contrast-115"
          />
          <BackgroundVideo
            src={assetUrl('videos/golden-drizzle.mp4')}
            active={activeStep === 3 && selectedProduct === 'ghee'}
            playbackRate={0.75}
            className="absolute inset-0 opacity-35 mix-blend-screen saturate-125 contrast-110"
          />
          {/* Bright pearl veil keeps text & hero vessels crisp */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.65) 18%, rgba(255,247,204,0.52) 88%)',
            }}
          />
        </div>

        <div className="grain-overlay pointer-events-none absolute inset-0" />

        {/* Real-time 60fps Canvas Stage (Makhan, Madhani, Ghee Rain, Filling Jar) */}
        <DairyProcessCanvas
          progressRef={progressRef}
          activeStep={activeStep}
          selectedProduct={selectedProduct}
        />

        {/* Step 1 Photorealistic Milk Splash Cutout */}
        <div
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center transition-opacity duration-300"
          style={{
            opacity: splashOpacity,
            transform: `scale(${splashScale}) translateY(${stepProgress * 120}px)`,
          }}
        >
          <img
            src={assetUrl('assets/milk-splash.png')}
            alt="Fresh raw buffalo milk splashes"
            className="animate-float-slow max-h-[62vh] w-[min(82vw,680px)] object-contain drop-shadow-[0_30px_50px_rgba(30,2,4,0.45)] select-none"
          />
        </div>

        {/* Top Bar Inside Sticky Stage: Floating visionOS Step HUD + Switcher */}
        <div className="relative z-20 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="vision-glass max-w-sm rounded-3xl px-5 py-4">
            {/* 4 Step Indicator Dots */}
            <div className="mb-2.5 flex items-center gap-2">
              {PROCESS_STEPS.map((s, idx) => (
                <span
                  key={s.id}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    idx === activeStep
                      ? 'w-7 bg-[#8D1319] shadow-[0_0_12px_rgba(141,19,25,0.45)]'
                      : idx < activeStep
                      ? 'w-2 bg-[#8D1319]/75'
                      : 'w-2 bg-[#22110C]/20'
                  }`}
                />
              ))}
              <span className="ml-2 text-[10px] font-bold uppercase tracking-[0.25em] text-[#8D1319]">
                {currentStep.step} / 04
              </span>
            </div>

            {!isFinale ? (
              <motion.div
                key={currentStep.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <h2 className="font-editorial text-2xl font-bold tracking-tight text-[#22110C] sm:text-3xl">
                  {currentStep.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#4A2E24] sm:text-sm">
                  {currentStep.copy}
                </p>
              </motion.div>
            ) : (
              <p className="font-editorial text-xl font-bold text-[#22110C]">
                {currentStep.title} · Spatial Pack
              </p>
            )}
          </div>

          {/* Product Switcher Pill in Step 4 (Milk vs Bilona Ghee) */}
          {isFinale && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="vision-ornament pointer-events-auto inline-flex self-start rounded-full p-1"
            >
              {(['ghee', 'milk']).map((pid) => {
                const active = selectedProduct === pid;
                return (
                  <button
                    key={pid}
                    onClick={() => onSelectProduct(pid)}
                    className={`cursor-pointer rounded-full px-5 py-2 text-[11px] font-bold uppercase tracking-[0.2em] transition-all duration-300 ${
                      active
                        ? 'bg-[#F5EFE4] text-[#7E1218] shadow-sm'
                        : 'text-[#F5EFE4]/85 hover:text-[#F5EFE4]'
                    }`}
                  >
                    {pid === 'ghee' ? 'Bilona Ghee' : 'Pure Farm Milk'}
                  </button>
                );
              })}
            </motion.div>
          )}
        </div>

        {/* Step 4 Finale UI Overlay (Spatial 3D Frosted Glass Cards) */}
        {isFinale ? (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-20 my-auto grid w-full max-w-[1320px] self-center grid-cols-1 items-center gap-8 md:grid-cols-12"
          >
            {/* Left Column: visionOS 3D Glass Product Window */}
            <div className="pointer-events-auto md:col-span-5 lg:col-span-4">
              <SpatialGlassCard className="p-6 sm:p-7" tiltStrength={6}>
                <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#8D1319]">
                  {product.eyebrow}
                </p>
                <h3 className="mt-2 font-editorial text-4xl font-bold tracking-tight text-[#22110C] sm:text-5xl">
                  {product.name}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#4A2E24]">
                  {product.tagline}
                </p>

                {/* Size / Price Pills */}
                <div className="mt-6 flex flex-wrap gap-2.5">
                  {product.variants.map((v, idx) => {
                    const selected = idx === selectedVariantIdx;
                    return (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVariantIdx(idx)}
                        className={`cursor-pointer rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-200 ${
                          selected
                            ? 'border-[#8D1319] bg-[#8D1319] text-[#FFFDF8] shadow-md'
                            : 'border-[#8D1319]/20 bg-white/75 text-[#22110C] hover:border-[#8D1319]/50'
                        }`}
                      >
                        <span className="block text-[9px] font-bold uppercase tracking-[0.18em] opacity-75">
                          {v.label}
                        </span>
                        <span className="block text-base font-extrabold tracking-tight">
                          ₹{v.price}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Quantity Stepper + Add to Cart */}
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <div className="flex items-center rounded-full border border-[#8D1319]/25 bg-white/75 px-2 py-1.5 backdrop-blur-md">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#22110C]/80 transition hover:bg-[#8D1319]/10 hover:text-[#8D1319]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-8 text-center text-sm font-bold text-[#22110C]">{qty}</span>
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
                    className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#8D1319] px-6 py-3 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#FFFDF8] shadow-lg transition-all duration-300 hover:scale-[1.03] hover:bg-[#F2B830] hover:text-[#1C130E] active:scale-[0.98]"
                  >
                    {justAdded ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Added to Basket</span>
                      </>
                    ) : (
                      <span>Add to Cart · ₹{variant.price * qty}</span>
                    )}
                  </button>
                </div>
              </SpatialGlassCard>
            </div>

            {/* Center Spacer (Occupied by the Live Canvas Filling Packet) */}
            <div className="hidden h-[320px] md:col-span-3 lg:col-span-4 md:block" />

            {/* Right Column: Spatial Glass Ingredient Anchor */}
            <div className="pointer-events-none hidden items-center justify-center md:col-span-4 md:flex">
              <div className="vision-glass flex h-[300px] w-[300px] items-center justify-center rounded-full p-6">
                {selectedProduct === 'ghee' ? (
                  <div className="animate-float-slow">
                    <BrassGheeBowlVisual />
                  </div>
                ) : (
                  <img
                    src={assetUrl('assets/milk-splash.png')}
                    alt="Pure buffalo milk splash"
                    className="animate-float-slow max-h-[240px] w-auto object-contain drop-shadow-[0_24px_32px_rgba(25,4,6,0.5)]"
                  />
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          <div />
        )}

        {/* Bottom Subtle Progress Bar */}
        <div className="relative z-20 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.24em] text-[#22110C]/65">
          <span>{currentStep.subtitle}</span>
          <span>{isFinale ? 'Scroll to quick shop ↓' : 'Keep scrolling ↓'}</span>
        </div>
      </div>
    </section>
  );
}
