import React from 'react';

/**
 * Bright spatial backdrop strictly composed of 80% Rich White and 20% Pale Yellow.
 */
export default function SpatialEnvironment() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          'linear-gradient(135deg, #FFFFFF 0%, #FFFDF9 42%, #FFFDF6 80%, #FFF6C7 91%, #FFEE9E 100%)',
      }}
    >
      {/* 80% Rich White Luminous Depth Spheres (Upper Left & Center) */}
      <div
        className="animate-orb-drift absolute -top-44 -left-32 h-[680px] w-[680px] rounded-full opacity-95 blur-[110px]"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(255,253,247,0.75) 60%, transparent 100%)',
        }}
      />
      <div
        className="animate-orb-drift absolute top-[18%] left-[22%] h-[620px] w-[620px] rounded-full opacity-90 blur-[125px]"
        style={{
          animationDelay: '-4s',
          background:
            'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,252,240,0.65) 58%, transparent 100%)',
        }}
      />

      {/* 20% Pale Yellow Accent Glow (Lower Right Band) */}
      <div
        className="animate-orb-drift absolute -right-28 -bottom-32 h-[540px] w-[540px] rounded-full opacity-80 blur-[130px]"
        style={{
          animationDelay: '-8s',
          background:
            'radial-gradient(circle, rgba(255,241,168,0.95) 0%, rgba(255,247,204,0.48) 58%, transparent 100%)',
        }}
      />

      {/* Subtle bright spatial 3D floor horizon */}
      <div className="spatial-horizon-grid absolute right-0 bottom-0 left-0 h-[42vh] opacity-55" />
    </div>
  );
}
