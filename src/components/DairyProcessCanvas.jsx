import React, { useEffect, useRef } from 'react';

/**
 * High-DPI 60fps Canvas stage rendering the scroll-choreographed dairy transformations:
 * - Step 1 (0.00 - 0.25): Floating pure milk droplets & swirl particles around milk-splash
 * - Step 2 (0.25 - 0.50): Cultured curd & sculpted snowy makhan (white butter) mound + madhani churn swirl
 * - Step 3 (0.50 - 0.74): Cascading molten golden ghee streams & droplets glazing the butter into liquid gold
 * - Step 4 (0.74 - 1.00): Open food-grade pouch dynamically filling from above with pouring Milk or Bilona Ghee then heat-sealing
 */
export default function DairyProcessCanvas({ progressRef, activeStep, selectedProduct }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({ activeStep, selectedProduct });

  useEffect(() => {
    stateRef.current = { activeStep, selectedProduct };
  }, [activeStep, selectedProduct]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let animId = 0;
    let time = 0;

    // Seeded particle pools for smooth zero-GC animation
    const ambientDroplets = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 2 + (i % 5) * 1.4,
      speed: 0.15 + Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2,
    }));

    const rainDrops = Array.from({ length: 75 }, () => ({
      x: 0.34 + Math.random() * 0.32,
      y: Math.random(),
      vy: 0.008 + Math.random() * 0.014,
      len: 12 + Math.random() * 24,
      radius: 2 + Math.random() * 3.8,
      wobble: Math.random() * Math.PI * 2,
    }));

    const makhanLumps = [
      { dx: 0, dy: 0, rx: 118, ry: 52, rot: 0 },
      { dx: -72, dy: 18, rx: 76, ry: 40, rot: -0.18 },
      { dx: 76, dy: 16, rx: 74, ry: 38, rot: 0.15 },
      { dx: -36, dy: -26, rx: 64, ry: 36, rot: -0.1 },
      { dx: 40, dy: -22, rx: 62, ry: 34, rot: 0.12 },
      { dx: 0, dy: -46, rx: 52, ry: 32, rot: 0.04 },
      { dx: -108, dy: 34, rx: 46, ry: 24, rot: -0.25 },
      { dx: 112, dy: 32, rx: 48, ry: 24, rot: 0.22 },
      { dx: -16, dy: 28, rx: 72, ry: 30, rot: 0.02 },
      { dx: 36, dy: 26, rx: 66, ry: 28, rot: -0.05 },
    ];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const smoothstep = (a, b, x) => {
      const t = clamp01((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    };

    const drawButterMound = (cx, cy, scale, goldenFactor, alpha) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // Soft studio floor shadow under mound
      const shadowGrad = ctx.createRadialGradient(0, 56, 20, 0, 56, 210);
      shadowGrad.addColorStop(0, 'rgba(30, 4, 6, 0.55)');
      shadowGrad.addColorStop(1, 'rgba(30, 4, 6, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(0, 56, 210, 46, 0, 0, Math.PI * 2);
      ctx.fill();

      // Golden melted ghee pool expanding at base during Step 3
      if (goldenFactor > 0.05) {
        const poolR = 120 + goldenFactor * 95;
        const poolGrad = ctx.createRadialGradient(0, 44, 15, 0, 44, poolR);
        poolGrad.addColorStop(0, `rgba(255, 212, 82, ${0.9 * goldenFactor})`);
        poolGrad.addColorStop(0.65, `rgba(229, 152, 18, ${0.75 * goldenFactor})`);
        poolGrad.addColorStop(1, 'rgba(180, 95, 4, 0)');
        ctx.fillStyle = poolGrad;
        ctx.beginPath();
        ctx.ellipse(0, 46, poolR, poolR * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw sculptural cultured makhan lobes transitioning from snowy cream to golden-glazed
      for (const lobe of makhanLumps) {
        ctx.save();
        ctx.translate(lobe.dx, lobe.dy + goldenFactor * 10);
        ctx.rotate(lobe.rot);

        const g = ctx.createRadialGradient(
          -lobe.rx * 0.28,
          -lobe.ry * 0.35,
          lobe.rx * 0.1,
          0,
          0,
          lobe.rx * 1.15
        );

        // Interpolate snowy makhan -> warm clarified gold glaze
        const rTop = Math.round(255);
        const gTop = Math.round(252 - goldenFactor * 36);
        const bTop = Math.round(244 - goldenFactor * 155);

        const rMid = Math.round(245 - goldenFactor * 15);
        const gMid = Math.round(237 - goldenFactor * 82);
        const bMid = Math.round(220 - goldenFactor * 195);

        const rBot = Math.round(212 - goldenFactor * 32);
        const gBot = Math.round(198 - goldenFactor * 100);
        const bBot = Math.round(176 - goldenFactor * 165);

        g.addColorStop(0, `rgb(${rTop},${gTop},${bTop})`);
        g.addColorStop(0.55, `rgb(${rMid},${gMid},${bMid})`);
        g.addColorStop(1, `rgb(${rBot},${gBot},${bBot})`);

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, lobe.rx, lobe.ry * (1 - goldenFactor * 0.14), 0, 0, Math.PI * 2);
        ctx.fill();

        // Studio specular sheen
        ctx.fillStyle = `rgba(255, 255, 255, ${0.28 + goldenFactor * 0.26})`;
        ctx.beginPath();
        ctx.ellipse(-lobe.rx * 0.25, -lobe.ry * 0.32, lobe.rx * 0.36, lobe.ry * 0.18, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Traditional wooden Bilona Madhani (churner) rising softly during Step 2
      const madhaniAlpha = Math.max(0, 1 - goldenFactor * 2.1);
      if (madhaniAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = alpha * madhaniAlpha;
        const twist = Math.sin(time * 4.2) * 0.12;
        ctx.translate(0, -68 + Math.sin(time * 2.1) * 4);
        ctx.rotate(twist);

        // Wooden shaft
        const woodGrad = ctx.createLinearGradient(-9, 0, 9, 0);
        woodGrad.addColorStop(0, '#4A2511');
        woodGrad.addColorStop(0.45, '#8B4D24');
        woodGrad.addColorStop(1, '#3A1B0A');
        ctx.fillStyle = woodGrad;
        ctx.beginPath();
        ctx.roundRect(-7, -190, 14, 215, 6);
        ctx.fill();

        // Carved wooden paddle fins
        for (let a = -1; a <= 1; a++) {
          ctx.save();
          ctx.translate(a * 16, 22);
          ctx.rotate(a * 0.22);
          ctx.fillStyle = woodGrad;
          ctx.beginPath();
          ctx.roundRect(-9, -18, 18, 42, 7);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore();
    };

    const drawGheeRain = (cx, cy, intensity, targetY) => {
      if (intensity <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = intensity;

      // Central continuous molten gold pour stream
      const streamGrad = ctx.createLinearGradient(cx - 10, 0, cx + 10, 0);
      streamGrad.addColorStop(0, 'rgba(255, 200, 60, 0.2)');
      streamGrad.addColorStop(0.45, 'rgba(255, 232, 130, 0.95)');
      streamGrad.addColorStop(0.75, 'rgba(235, 152, 16, 0.92)');
      streamGrad.addColorStop(1, 'rgba(180, 95, 4, 0.2)');

      ctx.fillStyle = streamGrad;
      ctx.beginPath();
      const wobble = Math.sin(time * 6) * 2.5;
      ctx.moveTo(cx - 5, -10);
      ctx.quadraticCurveTo(cx + wobble, targetY * 0.5, cx - 8, targetY);
      ctx.lineTo(cx + 8, targetY);
      ctx.quadraticCurveTo(cx + wobble + 5, targetY * 0.5, cx + 5, -10);
      ctx.closePath();
      ctx.fill();

      // Cascading golden droplets & spice-style clarified pearls
      for (const drop of rainDrops) {
        drop.y += drop.vy * (0.7 + intensity * 0.8);
        if (drop.y > 0.72) drop.y = -0.05;

        const dx = drop.x * width + Math.sin(time * 2.5 + drop.wobble) * 8;
        const dy = drop.y * height;

        const dGrad = ctx.createRadialGradient(dx - 1, dy - 1, 0.5, dx, dy, drop.radius * 1.4);
        dGrad.addColorStop(0, '#FFF1B8');
        dGrad.addColorStop(0.5, '#F5B52E');
        dGrad.addColorStop(1, '#B86606');
        ctx.fillStyle = dGrad;

        ctx.beginPath();
        ctx.ellipse(dx, dy, drop.radius * 0.85, drop.radius * 1.45, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const drawFillingPacket = (cx, cy, fillLevel, isMilk, alpha) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);

      const packW = isMilk ? 186 : 196;
      const packH = isMilk ? 266 : 258;
      const topY = -packH / 2;
      const botY = packH / 2;

      // Ambient studio backlight behind packet
      const glow = ctx.createRadialGradient(0, 10, 20, 0, 10, 220);
      glow.addColorStop(0, isMilk ? 'rgba(255, 252, 242, 0.24)' : 'rgba(255, 198, 66, 0.34)');
      glow.addColorStop(1, 'rgba(126, 18, 24, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 10, 220, 0, Math.PI * 2);
      ctx.fill();

      // Contact shadow
      const sh = ctx.createRadialGradient(0, botY + 14, 10, 0, botY + 14, packW * 0.85);
      sh.addColorStop(0, 'rgba(25, 2, 4, 0.65)');
      sh.addColorStop(1, 'rgba(25, 2, 4, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(0, botY + 14, packW * 0.85, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stand-up / Pillow Pouch silhouette path
      const definePacketPath = () => {
        ctx.beginPath();
        if (isMilk) {
          // Pillow milk packet with soft bulging sides
          ctx.moveTo(-packW * 0.42, topY + 24);
          ctx.lineTo(packW * 0.42, topY + 24);
          ctx.quadraticCurveTo(packW * 0.54, 0, packW * 0.46, botY - 18);
          ctx.quadraticCurveTo(0, botY + 6, -packW * 0.46, botY - 18);
          ctx.quadraticCurveTo(-packW * 0.54, 0, -packW * 0.42, topY + 24);
        } else {
          // Stand-up foil Bilona Ghee gusset packet
          ctx.moveTo(-packW * 0.42, topY + 24);
          ctx.lineTo(packW * 0.42, topY + 24);
          ctx.lineTo(packW * 0.49, botY - 26);
          ctx.quadraticCurveTo(packW * 0.49, botY, packW * 0.34, botY);
          ctx.lineTo(-packW * 0.34, botY);
          ctx.quadraticCurveTo(-packW * 0.49, botY, -packW * 0.49, botY - 26);
          ctx.lineTo(-packW * 0.42, topY + 24);
        }
        ctx.closePath();
      };

      // Translucent pouch interior film
      definePacketPath();
      ctx.fillStyle = isMilk ? 'rgba(255, 248, 240, 0.16)' : 'rgba(255, 244, 218, 0.18)';
      ctx.fill();

      // Pouring liquid stream from above into open packet while filling
      const clampedFill = clamp01(fillLevel);
      const liquidTopY = botY - 14 - clampedFill * (packH - 48);

      if (clampedFill < 0.96) {
        const streamW = isMilk ? 7 : 8;
        const pGrad = ctx.createLinearGradient(-streamW, 0, streamW, 0);
        if (isMilk) {
          pGrad.addColorStop(0, 'rgba(255,255,255,0.65)');
          pGrad.addColorStop(0.5, 'rgba(255,253,248,0.98)');
          pGrad.addColorStop(1, 'rgba(235,230,220,0.75)');
        } else {
          pGrad.addColorStop(0, 'rgba(232,148,14,0.65)');
          pGrad.addColorStop(0.5, 'rgba(255,228,125,0.98)');
          pGrad.addColorStop(1, 'rgba(210,120,6,0.75)');
        }
        ctx.fillStyle = pGrad;
        const sway = Math.sin(time * 7) * 2;
        ctx.beginPath();
        ctx.moveTo(-streamW * 0.7, topY - 260);
        ctx.quadraticCurveTo(sway, topY, -streamW * 0.55, liquidTopY + 6);
        ctx.lineTo(streamW * 0.55, liquidTopY + 6);
        ctx.quadraticCurveTo(sway + 4, topY, streamW * 0.7, topY - 260);
        ctx.closePath();
        ctx.fill();
      }

      // Clipped Liquid Fill Inside Packet
      ctx.save();
      definePacketPath();
      ctx.clip();

      if (clampedFill > 0.01) {
        const liqGrad = ctx.createLinearGradient(-packW / 2, liquidTopY, packW / 2, botY);
        if (isMilk) {
          liqGrad.addColorStop(0, '#FFFDF8');
          liqGrad.addColorStop(0.45, '#F5EFE2');
          liqGrad.addColorStop(1, '#E6DEC9');
        } else {
          liqGrad.addColorStop(0, '#FFD452');
          liqGrad.addColorStop(0.38, '#EEA11A');
          liqGrad.addColorStop(0.8, '#C97506');
          liqGrad.addColorStop(1, '#9E5302');
        }

        ctx.fillStyle = liqGrad;
        ctx.beginPath();
        ctx.moveTo(-packW / 2 - 14, botY + 14);
        ctx.lineTo(-packW / 2 - 14, liquidTopY);
        const waveAmp = clampedFill < 0.96 ? 4.5 : 1.2;
        for (let x = -packW / 2 - 14; x <= packW / 2 + 14; x += 10) {
          const wy = liquidTopY + Math.sin(x * 0.05 + time * 5.2) * waveAmp;
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(packW / 2 + 14, botY + 14);
        ctx.closePath();
        ctx.fill();

        // Granular danedar ghee sparkles
        if (!isMilk) {
          ctx.fillStyle = 'rgba(255, 240, 170, 0.38)';
          for (let i = 0; i < 38; i++) {
            const gx = (((i * 73) % 160) - 80) * 0.95;
            const gy = liquidTopY + 14 + ((i * 47) % Math.max(20, botY - liquidTopY - 20));
            if (gy < botY - 8) {
              ctx.beginPath();
              ctx.arc(gx, gy, 1.3 + (i % 3) * 0.6, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        ctx.fillStyle = isMilk ? 'rgba(255,255,255,0.85)' : 'rgba(255, 238, 160, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, liquidTopY + 1, packW * 0.42, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Printed Sambasiva Dairy Packet Label
      const labelY = -36;
      const labelW = 136;
      const labelH = 86;
      ctx.fillStyle = 'rgba(248, 243, 232, 0.96)';
      ctx.beginPath();
      ctx.roundRect(-labelW / 2, labelY, labelW, labelH, 8);
      ctx.fill();

      ctx.fillStyle = '#8D1319';
      ctx.beginPath();
      ctx.roundRect(-labelW / 2, labelY, labelW, 24, [8, 8, 0, 0]);
      ctx.fill();

      ctx.fillStyle = '#FFF8EC';
      ctx.textAlign = 'center';
      ctx.font = 'bold 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('SAMBASIVA DAIRY', 0, labelY + 16);

      ctx.fillStyle = '#1C130E';
      ctx.font = `700 ${isMilk ? 20 : 21}px "Playfair Display", Georgia, serif`;
      ctx.fillText(isMilk ? 'Farm Milk' : 'Bilona Ghee', 0, labelY + 51);

      ctx.fillStyle = '#7E1218';
      ctx.font = '700 8.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(isMilk ? 'DAWN FRESH PACKET' : 'PURE CULTURED GOLD', 0, labelY + 71);

      ctx.restore();

      // Packet Film Outline & Specular Fold Highlights
      definePacketPath();
      ctx.strokeStyle = isMilk ? 'rgba(255, 255, 255, 0.65)' : 'rgba(242, 184, 48, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      const leftGloss = ctx.createLinearGradient(-packW * 0.4 + 6, 0, -packW * 0.4 + 22, 0);
      leftGloss.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
      leftGloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = leftGloss;
      ctx.beginPath();
      ctx.roundRect(-packW * 0.4 + 6, topY + 34, 15, packH - 64, 8);
      ctx.fill();

      // Bottom serrated heat-seal crimp band
      const sealGrad = ctx.createLinearGradient(-packW * 0.45, 0, packW * 0.45, 0);
      if (isMilk) {
        sealGrad.addColorStop(0, '#E0D5BF');
        sealGrad.addColorStop(0.5, '#FAF4E8');
        sealGrad.addColorStop(1, '#D5C7AE');
      } else {
        sealGrad.addColorStop(0, '#8A5A12');
        sealGrad.addColorStop(0.35, '#F0C25B');
        sealGrad.addColorStop(0.65, '#FFF0B8');
        sealGrad.addColorStop(1, '#72480B');
      }
      ctx.fillStyle = sealGrad;
      ctx.beginPath();
      ctx.roundRect(-packW * 0.43, botY - 14, packW * 0.86, 15, 4);
      ctx.fill();

      // Open packet mouth rim while filling
      if (clampedFill < 0.94) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, topY + 24, packW * 0.36, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Top Heat-Seal Crimp Band snaps cleanly shut when fillLevel >= 0.94
      const sealProgress = smoothstep(0.92, 1.0, clampedFill);
      if (sealProgress > 0.02) {
        ctx.save();
        ctx.globalAlpha = alpha * sealProgress;
        ctx.translate(0, (1 - sealProgress) * -28);
        ctx.fillStyle = sealGrad;
        ctx.beginPath();
        ctx.roundRect(-packW * 0.43, topY + 6, packW * 0.86, 20, 4);
        ctx.fill();
        ctx.strokeStyle = isMilk ? 'rgba(141, 19, 25, 0.3)' : 'rgba(110, 70, 11, 0.45)';
        ctx.lineWidth = 1;
        for (let sx = -packW * 0.38; sx <= packW * 0.38; sx += 12) {
          ctx.beginPath();
          ctx.moveTo(sx, topY + 8);
          ctx.lineTo(sx, topY + 24);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    };

    const render = () => {
      time += 0.016;
      ctx.clearRect(0, 0, width, height);

      const p = progressRef.current;
      const { selectedProduct: prod } = stateRef.current;

      const cx = width * 0.5;
      const cy = height * 0.53;
      const baseScale = Math.min(1.05, Math.max(0.68, width / 1150));

      // Ambient drifting micro milk/gold droplets
      const goldPhase = smoothstep(0.45, 0.65, p);
      for (const d of ambientDroplets) {
        const dx = d.x * width + Math.sin(time * d.speed + d.phase) * 14;
        const dy = ((d.y * height + time * 16 * d.speed) % (height + 40)) - 20;
        ctx.fillStyle =
          goldPhase > 0.5
            ? `rgba(255, 214, 102, ${0.12 + 0.12 * Math.sin(time + d.phase)})`
            : `rgba(255, 250, 242, ${0.14 + 0.1 * Math.sin(time + d.phase)})`;
        ctx.beginPath();
        ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Step 2 & 3: Makhan mound transforms into simmering gold
      const moundIn = smoothstep(0.18, 0.30, p);
      const moundOut = 1 - smoothstep(0.68, 0.77, p);
      const moundAlpha = moundIn * moundOut;
      const goldenFactor = smoothstep(0.46, 0.66, p);

      drawButterMound(cx, cy + 16, baseScale * 1.05, goldenFactor, moundAlpha);

      // Step 3: Cascading golden ghee streams & droplets
      const rainIn = smoothstep(0.45, 0.53, p);
      const rainOut = 1 - smoothstep(0.66, 0.75, p);
      drawGheeRain(cx, cy, rainIn * rainOut, cy + 20);

      // Step 4: Sealed Milk & Ghee Packets Filling Up
      const packetAlpha = smoothstep(0.72, 0.80, p);
      const fillProgress = smoothstep(0.75, 0.94, p);
      drawFillingPacket(cx, cy + 4, fillProgress, prod === 'milk', packetAlpha);

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [progressRef]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
    />
  );
}
