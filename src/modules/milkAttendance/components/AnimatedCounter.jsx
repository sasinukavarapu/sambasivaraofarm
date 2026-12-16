import React, { useEffect, useRef, useState } from 'react';

export default function AnimatedCounter({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  duration = 650,
}) {
  const [display, setDisplay] = useState(Number(value || 0));
  const prevRef = useRef(Number(value || 0));

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = Number(value || 0);
    if (Math.abs(startVal - endVal) < 0.0001) {
      setDisplay(endVal);
      return;
    }

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(startVal + (endVal - startVal) * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString('en-IN');

  return (
    <span>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
