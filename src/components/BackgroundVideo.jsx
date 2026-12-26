import React, { useEffect, useRef } from 'react';

/**
 * Reusable silent looping ambient background video with smooth fade transitions
 * and optional playback rate control for cinematic slow-motion feel.
 */
export default function BackgroundVideo({
  src,
  active = true,
  playbackRate = 0.85,
  className = '',
  style = {},
}) {
  const videoRef = useRef(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.defaultMuted = true;
    el.muted = true;
    el.playbackRate = playbackRate;
    if (active) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [active, playbackRate, src]);

  return (
    <video
      ref={videoRef}
      src={src}
      autoPlay
      loop
      muted
      playsInline
      preload="auto"
      aria-hidden="true"
      className={`pointer-events-none h-full w-full object-cover transition-opacity duration-700 select-none ${
        active ? 'opacity-100' : 'opacity-0'
      } ${className}`}
      style={style}
    />
  );
}
