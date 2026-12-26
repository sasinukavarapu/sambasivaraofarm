import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion';
import { RotateCcw, Sparkles } from 'lucide-react';
import BackgroundVideo from './BackgroundVideo';
import { assetUrl } from '../utils/assetUrl';

/**
 * Studio-lit golden Bilona Ghee stand-up foil packet sized to sit boldly inside the tub.
 */
function CrateGheePacket({ className = '' }) {
  return (
    <div className={`relative select-none ${className}`}>
      <svg
        viewBox="0 0 130 168"
        className="h-full w-full drop-shadow-[0_12px_16px_rgba(25,10,5,0.42)]"
      >
        <defs>
          <linearGradient id="gheePouchBody" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF7E4" />
            <stop offset="55%" stopColor="#F5E5C0" />
            <stop offset="100%" stopColor="#DFC48B" />
          </linearGradient>
          <linearGradient id="gheeFoilTrim" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8A5A12" />
            <stop offset="30%" stopColor="#F0C25B" />
            <stop offset="55%" stopColor="#FFF0B8" />
            <stop offset="82%" stopColor="#C4861C" />
            <stop offset="100%" stopColor="#72480B" />
          </linearGradient>
          <linearGradient id="gheeWindowFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFE173" />
            <stop offset="45%" stopColor="#F0A51A" />
            <stop offset="100%" stopColor="#BE6905" />
          </linearGradient>
        </defs>

        {/* Top Heat-Seal Crimp Band */}
        <rect x="14" y="8" width="102" height="14" rx="2.5" fill="url(#gheeFoilTrim)" />
        {[22, 32, 42, 52, 62, 72, 82, 92, 102].map((x) => (
          <line key={x} x1={x} y1="9" x2={x} y2="21" stroke="#6E460B" strokeWidth="1" opacity="0.45" />
        ))}
        {/* Tear notches */}
        <polygon points="14,24 19,27 14,30" fill="#7E1218" />
        <polygon points="116,24 111,27 116,30" fill="#7E1218" />

        {/* Stand-up Gusset Pouch Body */}
        <path
          d="M14 22 L116 22 L122 140 Q122 156 105 158 L25 158 Q8 156 8 140 Z"
          fill="url(#gheePouchBody)"
          stroke="rgba(180,130,45,0.55)"
          strokeWidth="1.5"
        />

        {/* Crimson Heritage Band */}
        <path d="M12 36 L118 36 L119 72 L11 72 Z" fill="#8D1319" />
        <text
          x="65"
          y="50"
          textAnchor="middle"
          fill="#F2B830"
          fontSize="7.5"
          fontWeight="700"
          letterSpacing="1.6"
        >
          SAMBASIVA
        </text>
        <text
          x="65"
          y="65"
          textAnchor="middle"
          fill="#FFF8EC"
          fontSize="13.5"
          fontWeight="700"
          fontFamily="Playfair Display, Georgia, serif"
        >
          Bilona Ghee
        </text>

        {/* Clear Arch Window Showing Golden Danedar Ghee */}
        <path
          d="M22 82 Q65 76 108 82 L111 136 Q65 144 19 136 Z"
          fill="url(#gheeWindowFill)"
          stroke="#D49A30"
          strokeWidth="1.5"
        />
        <ellipse cx="65" cy="90" rx="34" ry="4" fill="#FFEC9E" opacity="0.65" />
        <text
          x="65"
          y="115"
          textAnchor="middle"
          fill="#633202"
          fontSize="8.5"
          fontWeight="800"
          letterSpacing="1.2"
        >
          PURE GOLD
        </text>

        {/* Bottom Pouch Gusset Fold */}
        <path d="M12 146 Q65 154 118 146 L116 156 Q65 162 14 156 Z" fill="url(#gheeFoilTrim)" opacity="0.88" />
        {/* Soft vertical foil gloss */}
        <rect x="18" y="26" width="9" height="122" rx="4.5" fill="rgba(255,255,255,0.34)" />
      </svg>
    </div>
  );
}

/**
 * Translucent food-grade Sambasiva Milk Packet inside the tub: starts open at the top
 * pour corner, visibly fills from bottom to top with white milk, then crimps its top seal shut.
 */
function FillingTubMilkPacket({ fill, sealed }) {
  const clamped = Math.max(0, Math.min(1, fill));
  const bottomY = 176;
  const milkTopY = bottomY - clamped * 142;

  return (
    <div className="relative h-[160px] w-[104px] sm:h-[196px] sm:w-[126px] select-none">
      <svg
        viewBox="0 0 130 196"
        className="h-full w-full overflow-visible drop-shadow-[0_12px_16px_rgba(25,10,5,0.36)]"
      >
        <defs>
          <linearGradient id="emptyPouchFilm" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0.52)" />
            <stop offset="30%" stopColor="rgba(225,216,204,0.22)" />
            <stop offset="75%" stopColor="rgba(200,188,175,0.16)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.44)" />
          </linearGradient>
          <linearGradient id="pouchMilkLiquid" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ECE3D0" />
            <stop offset="28%" stopColor="#FFFDF8" />
            <stop offset="68%" stopColor="#F8F3E8" />
            <stop offset="100%" stopColor="#DDD1BC" />
          </linearGradient>
          <clipPath id="pouchBodyClip">
            <path d="M16 26 L114 26 Q122 98 116 172 Q65 182 14 172 Q8 98 16 26 Z" />
          </clipPath>
        </defs>

        {/* Pillow Milk Packet Shell */}
        <path
          d="M16 26 L114 26 Q122 98 116 172 Q65 182 14 172 Q8 98 16 26 Z"
          fill="url(#emptyPouchFilm)"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth="2"
        />

        {/* Rising Creamy Buffalo Milk Inside Packet */}
        <g clipPath="url(#pouchBodyClip)">
          {clamped > 0.01 && (
            <>
              <rect
                x="6"
                y={milkTopY}
                width="118"
                height={bottomY - milkTopY + 10}
                fill="url(#pouchMilkLiquid)"
              />
              <ellipse
                cx="65"
                cy={milkTopY}
                rx="52"
                ry="5"
                fill="#FFFFFF"
                opacity="0.96"
              />
            </>
          )}
        </g>

        {/* Printed Sambasiva Dairy Packet Label Panel */}
        <rect x="20" y="64" width="90" height="64" rx="8" fill="rgba(250,246,238,0.92)" />
        <rect x="20" y="64" width="90" height="16" rx="4" fill="#8D1319" />
        <text
          x="65"
          y="75"
          textAnchor="middle"
          fill="#FFF8EC"
          fontSize="7.2"
          fontWeight="800"
          letterSpacing="1.6"
        >
          SAMBASIVA
        </text>
        <text
          x="65"
          y="98"
          textAnchor="middle"
          fill="#1C130E"
          fontSize="13.5"
          fontWeight="700"
          fontFamily="Playfair Display, Georgia, serif"
        >
          Farm Milk
        </text>
        <text
          x="65"
          y="114"
          textAnchor="middle"
          fill="#8D1319"
          fontSize="7.2"
          fontWeight="700"
          letterSpacing="1.3"
        >
          DAWN FRESH PACK
        </text>

        {/* Bottom Heat-Seal Crimp Band */}
        <path
          d="M14 170 Q65 178 116 170 L114 182 Q65 188 16 182 Z"
          fill="#EFE5D2"
          stroke="rgba(126,18,24,0.22)"
          strokeWidth="1"
        />
        {[24, 34, 44, 54, 64, 74, 84, 94, 104].map((x) => (
          <line key={x} x1={x} y1="173" x2={x} y2="182" stroke="#8D1319" strokeWidth="1" opacity="0.25" />
        ))}

        {/* Open Pouring Mouth Rim (visible while filling) */}
        {!sealed && (
          <ellipse
            cx="65"
            cy="26"
            rx="38"
            ry="6"
            fill="rgba(255,255,255,0.42)"
            stroke="rgba(255,255,255,0.9)"
            strokeWidth="1.6"
          />
        )}

        {/* Top Heat-Seal Crimp Band (snaps shut once packet is filled!) */}
        <g
          style={{
            transform: sealed ? 'translateY(0px) scaleY(1)' : 'translateY(-14px) scaleY(0.5)',
            opacity: sealed ? 1 : 0,
            transformOrigin: '65px 22px',
            transition: 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease',
          }}
        >
          <rect
            x="15"
            y="12"
            width="100"
            height="15"
            rx="3"
            fill="#EFE5D2"
            stroke="#8D1319"
            strokeOpacity="0.28"
            strokeWidth="1.2"
          />
          {[24, 34, 44, 54, 64, 74, 84, 94, 104].map((x) => (
            <line key={x} x1={x} y1="13" x2={x} y2="26" stroke="#8D1319" strokeWidth="1" opacity="0.28" />
          ))}
        </g>

        {/* Film Specular Highlight */}
        <path
          d="M22 34 Q18 96 22 162"
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

// Milk Packets & Ghee Packets fitted boldly inside the 858x723 tub cavity
const MILK_PACKETS = [
  { left: '15%', top: '9%', neckXRatio: 0.271, neckYRatio: 0.145, rotate: -4, dropDelay: 0.55, pourStart: 1.15, z: 10 },
  { left: '30%', top: '4%', neckXRatio: 0.421, neckYRatio: 0.095, rotate: 1, dropDelay: 0.66, pourStart: 1.38, z: 11 },
  { left: '45%', top: '2%', neckXRatio: 0.571, neckYRatio: 0.075, rotate: -1, dropDelay: 0.77, pourStart: 1.60, z: 12 },
  { left: '59%', top: '8%', neckXRatio: 0.711, neckYRatio: 0.135, rotate: 4, dropDelay: 0.88, pourStart: 1.82, z: 11 },
];

const GHEE_PACKETS = [
  { left: '21%', top: '27%', rotate: -3, dropDelay: 0.98, z: 15 },
  { left: '50%', top: '28%', rotate: 3, dropDelay: 1.10, z: 16 },
];

export default function HeroCrateSection({ onExploreProcess }) {
  const sectionRef = useRef(null);
  const crateStageRef = useRef(null);
  const canvasRef = useRef(null);

  const [cycleId, setCycleId] = useState(0);
  const [packetFills, setPacketFills] = useState([0, 0, 0, 0]);
  const [packetSealed, setPacketSealed] = useState([false, false, false, false]);
  const pourStartRef = useRef(performance.now());

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  // 3D spatial cursor tilt for the floating tub stage
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const smoothX = useSpring(mx, { stiffness: 120, damping: 20 });
  const smoothY = useSpring(my, { stiffness: 120, damping: 20 });
  const tubRotateY = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);
  const tubRotateX = useTransform(smoothY, [-0.5, 0.5], [8, -8]);

  const handleStageMove = (e) => {
    if (!sectionRef.current) return;
    const rect = sectionRef.current.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleStageLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const crateParallaxY = useTransform(scrollYProgress, [0, 1], [0, -65]);
  const titleParallaxY = useTransform(scrollYProgress, [0, 1], [0, 40]);
  const titleOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0.2]);

  const replayPour = () => {
    pourStartRef.current = performance.now() - 1050;
    setPacketFills([0, 0, 0, 0]);
    setPacketSealed([false, false, false, false]);
    setCycleId((c) => c + 1);
  };

  // Drive milk-pouring-into-packets animation + curved overhead pour streams on Canvas
  useEffect(() => {
    if (cycleId === 0) {
      pourStartRef.current = performance.now();
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animId = 0;
    let lastReactSync = 0;
    const CYCLE_DURATION = 7.4;

    const droplets = Array.from({ length: 32 }, () => ({
      packetIdx: Math.floor(Math.random() * 4),
      offsetX: (Math.random() - 0.5) * 16,
      r: 1.4 + Math.random() * 2.0,
      life: Math.random(),
    }));

    const render = (now) => {
      const stage = crateStageRef.current;
      if (stage) {
        const w = stage.clientWidth;
        const h = stage.clientHeight;
        const ch = canvas.clientHeight || h;
        const yOffset = ch - h;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(ch * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(ch * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, ch);

        const elapsedSec = (now - pourStartRef.current) / 1000;
        const cycleTime =
          elapsedSec < CYCLE_DURATION
            ? elapsedSec
            : 1.05 + ((elapsedSec - CYCLE_DURATION) % (CYCLE_DURATION - 1.05));

        const nextFills = [0, 0, 0, 0];
        const nextSealed = [false, false, false, false];

        MILK_PACKETS.forEach((p, idx) => {
          const localStart = p.pourStart;
          const pourDuration = 1.25;
          const t = (cycleTime - localStart) / pourDuration;
          const fill = Math.max(0, Math.min(1, t));
          nextFills[idx] = fill;
          nextSealed[idx] = fill >= 0.98 && cycleTime > localStart + pourDuration + 0.1;

          // Curved silky milk pour stream arcing gently from above into the open milk packet mouth
          if (t > 0 && t < 1.04) {
            const neckX = w * p.neckXRatio;
            const neckY = yOffset + h * p.neckYRatio;
            const sourceX = neckX - 38;
            const sourceY = Math.max(6, yOffset - h * 0.22);

            const entryT = Math.min(1, t / 0.14);
            const exitT = t > 0.86 ? Math.max(0, 1 - (t - 0.86) / 0.18) : 1;

            const startP = 1 - exitT;
            const endP = entryT;

            if (endP > startP) {
              const steps = 18;
              const ptsLeft = [];
              const ptsRight = [];

              for (let s = 0; s <= steps; s++) {
                const u = startP + (endP - startP) * (s / steps);
                const px = sourceX + (neckX - sourceX) * (1 - Math.pow(1 - u, 1.8));
                const py = sourceY + (neckY + 14 - sourceY) * (u * u * 0.72 + u * 0.28);
                const wobble = Math.sin(now * 0.011 + u * 7 + idx) * 1.1;
                const halfW = (4.8 - u * 1.4) * (0.7 + 0.3 * exitT);
                ptsLeft.push([px - halfW + wobble, py]);
                ptsRight.push([px + halfW + wobble, py]);
              }

              const grad = ctx.createLinearGradient(sourceX, sourceY, neckX, neckY);
              grad.addColorStop(0, 'rgba(255, 253, 248, 0.35)');
              grad.addColorStop(0.2, 'rgba(255, 255, 255, 0.99)');
              grad.addColorStop(0.85, 'rgba(252, 247, 236, 0.98)');
              grad.addColorStop(1, 'rgba(235, 224, 204, 0.85)');

              ctx.save();
              ctx.shadowColor = 'rgba(110, 28, 20, 0.24)';
              ctx.shadowBlur = 8;
              ctx.shadowOffsetX = 2;
              ctx.shadowOffsetY = 2;
              ctx.fillStyle = grad;
              ctx.strokeStyle = 'rgba(166, 130, 100, 0.35)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(ptsLeft[0][0], ptsLeft[0][1]);
              for (let s = 1; s < ptsLeft.length; s++) {
                ctx.lineTo(ptsLeft[s][0], ptsLeft[s][1]);
              }
              for (let s = ptsRight.length - 1; s >= 0; s--) {
                ctx.lineTo(ptsRight[s][0], ptsRight[s][1]);
              }
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              ctx.shadowBlur = 0;
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              for (let s = 0; s < ptsLeft.length; s++) {
                const mx = (ptsLeft[s][0] + ptsRight[s][0]) * 0.5;
                const my = (ptsLeft[s][1] + ptsRight[s][1]) * 0.5;
                if (s === 0) ctx.moveTo(mx, my);
                else ctx.lineTo(mx, my);
              }
              ctx.stroke();

              if (endP > 0.85) {
                ctx.fillStyle = 'rgba(255, 253, 248, 0.92)';
                ctx.beginPath();
                ctx.ellipse(neckX, neckY + 2, 8, 2.8, 0, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.restore();
            }

            for (const d of droplets) {
              if (d.packetIdx !== idx) continue;
              d.life += 0.05;
              if (d.life > 1) {
                d.life = 0;
                d.offsetX = (Math.random() - 0.5) * 16;
              }
              const px = neckX + d.offsetX * (1 + d.life * 0.8);
              const py = neckY - Math.sin(d.life * Math.PI) * 14;
              ctx.fillStyle = `rgba(255, 253, 248, ${(1 - d.life) * 0.9})`;
              ctx.beginPath();
              ctx.arc(px, py, d.r * (1 - d.life * 0.35), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        });

        if (now - lastReactSync > 28) {
          lastReactSync = now;
          setPacketFills(nextFills);
          setPacketSealed(nextSealed);
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [cycleId]);

  return (
    <section
      id="hero"
      ref={sectionRef}
      onMouseMove={handleStageMove}
      onMouseLeave={handleStageLeave}
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden pt-24 pb-12 text-[#22110C]"
      style={{ perspective: '1600px' }}
    >
      {/* Subtle animated slow-motion milk pour refracted in bright sunlit glass */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.16]"
        style={{
          WebkitMaskImage:
            'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0.95) 25%, rgba(0,0,0,0) 78%)',
          maskImage:
            'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0.95) 25%, rgba(0,0,0,0) 78%)',
        }}
      >
        <BackgroundVideo
          src={assetUrl('videos/milk-pour.mp4')}
          playbackRate={0.75}
          className="scale-105 mix-blend-soft-light brightness-125 saturate-75"
        />
      </div>

      {/* 80% Rich White + 20% Pale Yellow Bright Spatial Aura */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(255,255,255,0.88) 0%, rgba(255,253,245,0.72) 72%, rgba(255,242,178,0.48) 100%)',
        }}
      />

      {/* Center Stage: Milk & Ghee Packets ABOVE the Text */}
      <div
        className="relative flex w-full max-w-[1380px] flex-col items-center justify-center px-4"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Top Tag Pill */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="vision-ornament relative z-20 mb-2 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.28em] text-[#F2B830]"
        >
          <Sparkles className="h-3 w-3" />
          <span>Sambasiva Dairy · Spatial Milk &amp; Ghee</span>
        </motion.div>

        {/* 3D Interactive Tilting Tub + Pouring Milk Packets & Ghee Packets ABOVE Text */}
        <motion.div
          style={{
            y: crateParallaxY,
            rotateX: tubRotateX,
            rotateY: tubRotateY,
            transformStyle: 'preserve-3d',
            transform: 'translateZ(40px)',
          }}
          initial={{ scale: 2.05, y: 40 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ duration: 0.95, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-30 mt-2 w-[min(88vw,530px)]"
        >
          {/* Spatial 3D Luminous Floor Ring & Shadow */}
          <motion.div
            initial={{ opacity: 0, scale: 0.75 }}
            animate={{ opacity: 0.9, scale: 1 }}
            transition={{ duration: 1.0, delay: 0.35 }}
            className="pointer-events-none absolute -bottom-6 left-1/2 h-14 w-[90%] -translate-x-1/2 rounded-[100%] border border-[#F5E08A]/55 bg-[radial-gradient(ellipse_at_center,rgba(255,241,168,0.55)_0%,rgba(255,250,224,0.32)_55%,transparent_80%)] blur-md"
          />

          {/* Exact 858:723 aspect ratio matching crate.png */}
          <div
            ref={crateStageRef}
            className="relative aspect-[858/723] w-full"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* Back/Interior Crate Layer */}
            <img
              src={assetUrl('assets/crate.png')}
              alt="Sambasiva Dairy terracotta dairy tub"
              loading="eager"
              decoding="sync"
              className="pointer-events-none relative z-0 h-full w-full object-contain select-none"
            />

            {/* Milk Packets & Ghee Packets Fitted Inside Tub */}
            <div className="pointer-events-none absolute inset-0 z-10">
              {MILK_PACKETS.map((item, idx) => (
                <motion.div
                  key={`milk-${idx}`}
                  initial={{
                    y: -420,
                    opacity: 0,
                    rotate: item.rotate * 2,
                    scale: 1.05,
                  }}
                  animate={{ y: 0, opacity: 1, rotate: item.rotate, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 220,
                    damping: 19,
                    mass: 0.95,
                    delay: item.dropDelay,
                  }}
                  style={{
                    left: item.left,
                    top: item.top,
                    zIndex: item.z,
                  }}
                  className="absolute"
                >
                  <FillingTubMilkPacket
                    fill={packetFills[idx]}
                    sealed={packetSealed[idx]}
                  />
                </motion.div>
              ))}

              {GHEE_PACKETS.map((item, idx) => (
                <motion.div
                  key={`ghee-${idx}`}
                  initial={{
                    y: -420,
                    opacity: 0,
                    rotate: item.rotate * 2,
                    scale: 1.05,
                  }}
                  animate={{ y: 0, opacity: 1, rotate: item.rotate, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 220,
                    damping: 19,
                    mass: 0.95,
                    delay: item.dropDelay,
                  }}
                  style={{
                    left: item.left,
                    top: item.top,
                    zIndex: item.z,
                  }}
                  className="absolute"
                >
                  <CrateGheePacket className="h-[120px] w-[94px] sm:h-[150px] sm:w-[116px]" />
                </motion.div>
              ))}
            </div>

            {/* Live Curved Milk Pouring Streams Canvas into the Tub Packets */}
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute left-0 right-0 bottom-0 z-[15] w-full"
              style={{
                top: '-34%',
                height: '134%',
              }}
            />

            {/* Front Slatted Tub Wall Overlay */}
            <img
              src={assetUrl('assets/crate.png')}
              alt=""
              aria-hidden="true"
              loading="eager"
              decoding="sync"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full object-contain select-none"
              style={{
                clipPath: 'polygon(0% 34%, 41% 58%, 100% 30%, 100% 100%, 0% 100%)',
              }}
            />
          </div>
        </motion.div>

        {/* Display Headline Positioned BELOW the Milk & Ghee Packets */}
        <motion.div
          style={{ y: titleParallaxY, opacity: titleOpacity, transform: 'translateZ(-40px)' }}
          className="pointer-events-none relative z-10 -mt-3 flex w-full flex-col items-center text-center sm:-mt-5"
        >
          <motion.h1
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 1.05, ease: [0.22, 1, 0.36, 1] }}
            className="font-editorial select-none bg-gradient-to-b from-[#9E141C] via-[#660B11] to-[#2B120C] bg-clip-text text-[clamp(3.8rem,11.5vw,10.5rem)] leading-[0.88] font-extrabold tracking-[-0.03em] text-transparent drop-shadow-[0_12px_28px_rgba(255,255,255,0.75)]"
          >
            Milk &amp; Ghee
          </motion.h1>
        </motion.div>
      </div>

      {/* Bottom visionOS Spatial Ornament Bar */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 1.75 }}
        className="vision-ornament relative z-30 mt-6 flex flex-wrap items-center justify-center gap-3 rounded-full px-5 py-2"
      >
        <button
          onClick={onExploreProcess}
          className="group flex cursor-pointer items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.26em] text-[#FAF6EE]/90 transition-colors hover:text-[#F2B830]"
        >
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#F2B830]" />
          <span>Scroll to churn &amp; pack</span>
          <span className="inline-block transition-transform duration-300 group-hover:translate-y-0.5">
            ↓
          </span>
        </button>

        <span className="h-4 w-px bg-white/20" />

        <button
          onClick={replayPour}
          className="vision-pill-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-[#FAF6EE] transition hover:bg-white/25"
        >
          <RotateCcw className="h-3 w-3 text-[#F2B830]" />
          <span>Replay Pour</span>
        </button>
      </motion.div>
    </section>
  );
}
