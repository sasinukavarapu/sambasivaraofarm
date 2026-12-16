import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

/**
 * visionOS-inspired 3D Spatial Glass Window with spring-damped perspective tilt
 * and dynamic cursor-tracking specular sheen.
 */
export default function SpatialGlassCard({
  children,
  className = '',
  tiltStrength = 7,
  interactiveTilt = true,
}) {
  const cardRef = useRef(null);
  const [glint, setGlint] = useState({ x: 50, y: 20, active: false });

  const mx = useMotionValue(0);
  const my = useMotionValue(0);

  const smoothX = useSpring(mx, { stiffness: 180, damping: 24 });
  const smoothY = useSpring(my, { stiffness: 180, damping: 24 });

  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-tiltStrength, tiltStrength]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [tiltStrength, -tiltStrength]);

  const handleMouseMove = (e) => {
    if (!interactiveTilt || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    mx.set(px - 0.5);
    my.set(py - 0.5);
    setGlint({ x: px * 100, y: py * 100, active: true });
  };

  const handleMouseLeave = () => {
    mx.set(0);
    my.set(0);
    setGlint((g) => ({ ...g, active: false }));
  };

  return (
    <div style={{ perspective: '1400px' }} className="w-full">
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={
          interactiveTilt
            ? {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
            : undefined
        }
        className={`vision-glass relative overflow-hidden rounded-[2rem] transition-shadow duration-300 ${className}`}
      >
        {/* Cursor-tracking visionOS specular sheen */}
        <div
          className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
          style={{
            opacity: glint.active ? 1 : 0.35,
            background: `radial-gradient(480px circle at ${glint.x}% ${glint.y}%, rgba(255, 248, 232, 0.16), transparent 60%)`,
          }}
        />
        <div className="relative z-10">{children}</div>
      </motion.div>
    </div>
  );
}
