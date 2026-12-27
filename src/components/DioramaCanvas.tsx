import React, { useEffect, useMemo, useRef } from 'react';
import type { WorldConfig } from '../types/state';
import { buildFullSampledRoute, sampleCatmullRom, samplePointAtProgress } from '../utils/timerMath';

interface DioramaCanvasProps {
  world: WorldConfig;
  customImageUrl?: string | null;
  trailProgress: number; // primary orb 0..1
  lightingValue: number; // 0 dusk -> 1 night -> 2 dawn alpenglow
  accentColor: string;
  accentRgb: string;
  isBreak: boolean;
  isRunning: boolean;
  showLabels?: boolean;
  partnerProgress?: number | null;
  partnerColor?: string;
  partnerName?: string;
  /** Compact mode for cockpit preview or split card */
  compact?: boolean;
  /** Optional click handler to jump straight to a waypoint fraction (0..1) */
  onWaypointClick?: (fraction: number, label: string) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  seed: number;
}

function hexToRgb(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '230, 184, 92';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

export const DioramaCanvas: React.FC<DioramaCanvasProps> = ({
  world,
  customImageUrl = null,
  trailProgress,
  lightingValue,
  accentColor,
  accentRgb,
  isBreak,
  isRunning,
  showLabels = true,
  partnerProgress = null,
  partnerColor = '#67d4c8',
  partnerName = 'Partner',
  compact = false,
  onWaypointClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const prevImgRef = useRef<HTMLImageElement | null>(null);
  const fadeStartRef = useRef<number>(0);
  const imgReadyRef = useRef(false);
  const hoverWpRef = useRef<number>(-1);
  const layoutRef = useRef({ drawX: 0, drawY: 0, drawW: 1, drawH: 1 });

  const stateRef = useRef({
    trailProgress,
    lightingValue,
    accentColor,
    accentRgb,
    isBreak,
    isRunning,
    showLabels,
    partnerProgress,
    partnerColor,
    partnerName,
    compact,
  });
  stateRef.current = {
    trailProgress,
    lightingValue,
    accentColor,
    accentRgb,
    isBreak,
    isRunning,
    showLabels,
    partnerProgress,
    partnerColor,
    partnerName,
    compact,
  };

  const sampledRoute = useMemo(() => buildFullSampledRoute(world), [world]);
  const surfSplines = useMemo(
    () => (world.surfCurves || []).map((c) => sampleCatmullRom(c, 14)),
    [world]
  );
  const waterSplines = useMemo(
    () => (world.waterCurves || []).map((c) => sampleCatmullRom(c, 14)),
    [world]
  );
  const auroraSplines = useMemo(
    () => (world.auroraCurves || []).map((c) => sampleCatmullRom(c, 16)),
    [world]
  );

  // Pre-seed stars & ambient world particles
  const stars = useMemo<Particle[]>(() => {
    const list: Particle[] = [];
    for (let i = 0; i < 90; i++) {
      list.push({
        x: Math.random(),
        y: Math.random() * 0.48,
        vx: 0,
        vy: 0,
        size: 0.65 + Math.random() * 1.5,
        alpha: 0.25 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        seed: Math.random(),
      });
    }
    return list;
  }, [world.id]);

  const driftParticles = useMemo<Particle[]>(() => {
    const list: Particle[] = [];
    const count =
      world.particleKind === 'snow' || world.particleKind === 'bubbles'
        ? 48
        : world.particleKind === 'fireflies' || world.particleKind === 'embers'
          ? 34
          : 40;
    for (let i = 0; i < count; i++) {
      list.push({
        x: Math.random(),
        y: Math.random(),
        vx: 0.008 + Math.random() * 0.02,
        vy: (Math.random() - 0.5) * 0.008,
        size: 0.9 + Math.random() * 2.1,
        alpha: 0.18 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        seed: Math.random(),
      });
    }
    return list;
  }, [world.id, world.particleKind]);

  // Smooth crossfading loader for 4K wallpapers (zero black flash!)
  const activeImageSrc = customImageUrl || world.imageUrl;
  useEffect(() => {
    let cancelled = false;
    const prev = imgRef.current;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled) return;
      if (prev && imgReadyRef.current) {
        prevImgRef.current = prev;
        fadeStartRef.current = performance.now();
      } else {
        prevImgRef.current = null;
      }
      imgRef.current = img;
      imgReadyRef.current = true;
    };
    img.src = activeImageSrc;
    return () => {
      cancelled = true;
    };
  }, [activeImageSrc]);

  // Waypoint hover & click interaction
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || compact) return;

    const findWp = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
      const { drawX, drawY, drawW, drawH } = layoutRef.current;
      let hit = -1;
      let bestDist = 28;
      for (let i = 0; i < world.waypoints.length; i++) {
        const wp = world.waypoints[i];
        const wx = drawX + wp.x * drawW;
        const wy = drawY + wp.y * drawH;
        const d = Math.hypot(mx - wx, my - wy);
        if (d < bestDist) {
          bestDist = d;
          hit = i;
        }
      }
      return hit;
    };

    const onMove = (e: MouseEvent) => {
      const idx = findWp(e.clientX, e.clientY);
      hoverWpRef.current = idx;
      canvas.style.cursor = idx >= 0 && onWaypointClick ? 'pointer' : 'default';
    };

    const onClick = (e: MouseEvent) => {
      if (!onWaypointClick) return;
      const idx = findWp(e.clientX, e.clientY);
      if (idx >= 0) {
        const frac = idx / Math.max(1, world.waypoints.length - 1);
        onWaypointClick(frac, world.waypoints[idx].shortLabel);
      }
    };

    const onLeave = () => {
      hoverWpRef.current = -1;
    };

    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('click', onClick);
    canvas.addEventListener('mouseleave', onLeave);
    return () => {
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('mouseleave', onLeave);
    };
  }, [world.waypoints, compact, onWaypointClick]);

  // Continuous silky 4K-aware animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 3);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const startTime = performance.now();

    const computeCover = (img: HTMLImageElement, trailProg: number) => {
      const imgAspect = img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 16 / 9;
      const viewAspect = width / height;
      if (viewAspect > imgAspect) {
        const drawW = width;
        const drawH = width / imgAspect;
        return { drawX: 0, drawY: (height - drawH) * 0.48, drawW, drawH };
      }
      const drawH = height;
      const drawW = height * imgAspect;
      const activeX = samplePointAtProgress(sampledRoute, trailProg).point.x;
      const focusBias = viewAspect < 0.9 ? Math.max(0.18, Math.min(0.84, activeX)) : 0.5;
      return { drawX: (width - drawW) * focusBias, drawY: 0, drawW, drawH };
    };

    const draw = (now: number) => {
      const t = (now - startTime) * 0.001;
      const st = stateRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Base fallback background
      ctx.fillStyle = world.themeColors.baseBg;
      ctx.fillRect(0, 0, width, height);

      const img = imgRef.current;
      const box =
        imgReadyRef.current && img
          ? computeCover(img, st.trailProgress)
          : { drawX: 0, drawY: 0, drawW: width, drawH: height };
      layoutRef.current = box;
      const { drawX, drawY, drawW, drawH } = box;
      const toX = (nx: number) => drawX + nx * drawW;
      const toY = (ny: number) => drawY + ny * drawH;

      // 1. Draw crisp 4K wallpaper (with smooth crossfade when switching worlds)
      if (imgReadyRef.current && img) {
        const fadeElapsed = now - fadeStartRef.current;
        const crossfading = prevImgRef.current && fadeElapsed < 650;
        if (crossfading && prevImgRef.current) {
          const pBox = computeCover(prevImgRef.current, st.trailProgress);
          ctx.drawImage(prevImgRef.current, pBox.drawX, pBox.drawY, pBox.drawW, pBox.drawH);
          const alpha = Math.max(0, Math.min(1, fadeElapsed / 650));
          ctx.save();
          ctx.globalAlpha = alpha * alpha * (3 - 2 * alpha);
          ctx.drawImage(img, drawX, drawY, drawW, drawH);
          ctx.restore();
        } else {
          prevImgRef.current = null;
          ctx.drawImage(img, drawX, drawY, drawW, drawH);
        }
      }

      // 2. Smooth Dusk -> Deep Night -> Dawn Alpenglow lighting wash
      const lv = Math.max(0, Math.min(2, st.lightingValue));
      const nightStrength =
        lv < 1 ? Math.pow(lv, 0.92) : Math.max(0, 1 - Math.pow(lv - 1, 1.05));
      const dawnStrength = lv > 1 ? Math.pow(lv - 1, 1.2) : 0;

      if (nightStrength > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = `rgba(38, 52, 94, ${0.42 * nightStrength})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();

        ctx.fillStyle = `rgba(6, 12, 30, ${0.26 * nightStrength})`;
        ctx.fillRect(0, 0, width, height);
      }

      if (dawnStrength > 0.01) {
        const apex = world.waypoints[world.waypoints.length - 1];
        const glowX = toX(apex.x);
        const glowY = toY(apex.y + 0.04);
        const rad = Math.max(drawW, drawH) * 0.56;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const grad = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, rad);
        if (world.id === 'surface-to-abyss' || world.id === 'glacier-aurora') {
          grad.addColorStop(0, `rgba(92, 238, 224, ${0.24 * dawnStrength})`);
          grad.addColorStop(0.48, `rgba(36, 140, 165, ${0.12 * dawnStrength})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
        } else if (world.id === 'volcano-caldera') {
          grad.addColorStop(0, `rgba(255, 160, 88, ${0.30 * dawnStrength})`);
          grad.addColorStop(0.35, `rgba(220, 88, 72, ${0.18 * dawnStrength})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
        } else {
          grad.addColorStop(0, `rgba(255, 202, 130, ${0.32 * dawnStrength})`);
          grad.addColorStop(0.32, `rgba(248, 136, 110, ${0.18 * dawnStrength})`);
          grad.addColorStop(0.68, `rgba(110, 82, 132, ${0.05 * dawnStrength})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Soft top-left readability vignette (slightly stronger on bright daylight/sky photos)
      const isBrightSky =
        world.id === 'canyon-to-mesa' ||
        world.id === 'dolomites-peaks' ||
        world.id === 'volcano-caldera' ||
        world.id === 'cloud-archipelago';
      const hudGrad = ctx.createRadialGradient(
        width * 0.14,
        height * 0.16,
        0,
        width * 0.14,
        height * 0.16,
        Math.max(width, height) * 0.4
      );
      hudGrad.addColorStop(0, isBrightSky ? 'rgba(6, 12, 24, 0.56)' : 'rgba(6, 12, 24, 0.34)');
      hudGrad.addColorStop(0.62, isBrightSky ? 'rgba(6, 12, 24, 0.24)' : 'rgba(6, 12, 24, 0.11)');
      hudGrad.addColorStop(1, 'rgba(6, 12, 24, 0)');
      ctx.fillStyle = hudGrad;
      ctx.fillRect(0, 0, width, height);

      // 3. Ambient micro-animations tailored per world
      // 3a. Shoreline surf pulses / wave crests (subtle along real beach edge)
      for (const spline of surfSplines) {
        const waveCycle = (t * 0.22) % 1;
        const waveAlpha = Math.sin(waveCycle * Math.PI) * (0.14 + (1 - nightStrength) * 0.09);
        ctx.save();
        ctx.beginPath();
        spline.forEach((pt, idx) => {
          const drift = Math.sin(waveCycle * Math.PI * 0.5) * 0.008;
          const x = toX(pt.x + drift * (world.id === 'surface-to-abyss' ? -0.3 : 1));
          const y = toY(pt.y + Math.sin(t * 0.7 + idx * 0.5) * 0.0012);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle =
          world.id === 'surface-to-abyss'
            ? `rgba(175, 245, 248, ${waveAlpha})`
            : `rgba(225, 240, 250, ${waveAlpha})`;
        ctx.lineWidth = Math.max(1.2, drawW * 0.0017);
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // 3b. Aurora shimmer ribbons
      for (const spline of auroraSplines) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.beginPath();
        spline.forEach((pt, idx) => {
          const x = toX(pt.x + Math.sin(t * 0.34 + idx * 0.22) * 0.005);
          const y = toY(pt.y + Math.cos(t * 0.26 + idx * 0.18) * 0.007);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        const aAlpha = 0.12 + 0.07 * Math.sin(t * 0.65);
        ctx.strokeStyle = `rgba(88, 242, 206, ${aAlpha})`;
        ctx.lineWidth = Math.max(10, drawW * 0.02);
        ctx.lineCap = 'round';
        ctx.filter = 'blur(14px)';
        ctx.stroke();
        ctx.restore();
      }

      // 3c. Flowing streams / waterfalls
      for (const spline of waterSplines) {
        ctx.save();
        ctx.beginPath();
        spline.forEach((pt, idx) => {
          const x = toX(pt.x);
          const y = toY(pt.y);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = `rgba(210, 238, 252, ${0.16 + 0.06 * Math.sin(t * 1.4)})`;
        ctx.lineWidth = Math.max(1.1, drawW * 0.0015);
        ctx.setLineDash([drawW * 0.009, drawW * 0.018]);
        ctx.lineDashOffset = -t * drawW * 0.013;
        ctx.stroke();
        ctx.restore();
      }

      // 3d. Shimmering lake / lagoon surface glints
      if (world.lakeRegions) {
        for (const lake of world.lakeRegions) {
          for (let i = 0; i < 10; i++) {
            const phase = t * 0.95 + i * 1.6;
            const glintAlpha = Math.max(0, Math.sin(phase)) * (0.16 + dawnStrength * 0.12);
            const gx = toX(lake.x + Math.sin(i * 3.1 + 0.4) * lake.rx * 0.65);
            const gy = toY(lake.y + Math.cos(i * 2.3 + 0.9) * lake.ry * 0.46);
            const gw = drawW * (0.007 + Math.sin(phase * 0.5) * 0.0025);
            ctx.fillStyle = `rgba(225, 242, 252, ${glintAlpha})`;
            ctx.fillRect(gx - gw * 0.5, gy, gw, 1.1);
          }
        }
      }

      // 3e. Crisp twinkling stars
      const starVis =
        world.id === 'basecamp-to-orbit' || world.id === 'glacier-aurora'
          ? 0.92
          : world.id === 'surface-to-abyss'
            ? 0
            : Math.max(0.1, nightStrength * 0.65);
      if (starVis > 0.04) {
        for (const s of stars) {
          const twinkle = 0.45 + 0.55 * Math.sin(t * (1.2 + s.phase) + s.phase * 3);
          ctx.fillStyle = `rgba(242, 246, 255, ${s.alpha * twinkle * starVis})`;
          ctx.beginPath();
          ctx.arc(s.x * width, s.y * height, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3f. World-specific dynamic particles
      const pk = world.particleKind;
      if (pk === 'spindrift' || pk === 'bubbles') {
        const sp = world.spindriftOrigin || { x: 0.77, y: 0.11, dirX: 1, dirY: -0.18 };
        for (let i = 0; i < driftParticles.length; i++) {
          const p = driftParticles[i];
          const life = (t * (pk === 'bubbles' ? 0.11 : 0.24) + p.phase) % 1;
          const dist = life * (pk === 'bubbles' ? 0.14 : 0.095);
          const scatter = Math.sin(life * 8 + p.phase * 5) * 0.01 * life;
          const px = toX(sp.x + sp.dirX * dist + (pk === 'bubbles' ? scatter : 0));
          const py = toY(sp.y + sp.dirY * dist + (pk === 'bubbles' ? 0 : scatter));
          const fade = Math.sin(life * Math.PI);
          if (pk === 'bubbles') {
            ctx.strokeStyle = `rgba(175, 244, 248, ${p.alpha * fade * 0.55})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(px, py, p.size * (0.7 + life * 0.9), 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.fillStyle = `rgba(255, 248, 240, ${p.alpha * fade * (0.45 + dawnStrength * 0.35)})`;
            ctx.beginPath();
            ctx.arc(px, py, p.size * (0.6 + life * 0.7), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (pk === 'snow') {
        for (const p of driftParticles) {
          const fx = (p.x + t * 0.016 * (0.6 + p.seed) + Math.sin(t * 0.9 + p.phase) * 0.008) % 1;
          const fy = (p.y + t * 0.042 * (0.5 + p.seed)) % 1;
          ctx.fillStyle = `rgba(232, 246, 255, ${p.alpha * 0.55})`;
          ctx.beginPath();
          ctx.arc(fx * width, fy * height, p.size * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pk === 'fireflies') {
        for (const p of driftParticles) {
          const fx = (p.x + Math.sin(t * 0.35 + p.phase) * 0.025 + 1) % 1;
          const fy = 0.45 + ((p.y * 0.5 + Math.cos(t * 0.28 + p.phase * 1.4) * 0.03) % 0.5);
          const pulse = Math.max(0, Math.sin(t * (1.1 + p.seed) + p.phase * 4));
          const x = fx * width;
          const y = fy * height;
          const g = ctx.createRadialGradient(x, y, 0, x, y, p.size * 5);
          g.addColorStop(0, `rgba(255, 224, 128, ${pulse * 0.72})`);
          g.addColorStop(1, 'rgba(255, 210, 90, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, p.size * 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pk === 'embers') {
        const sp = world.spindriftOrigin || { x: 0.78, y: 0.32, dirX: 0.1, dirY: -1 };
        for (const p of driftParticles) {
          const life = (t * (0.14 + p.seed * 0.1) + p.phase) % 1;
          const ex = toX(sp.x + (p.seed - 0.5) * 0.08 + Math.sin(life * 9 + p.phase) * 0.015);
          const ey = toY(sp.y - life * 0.22);
          const fade = Math.sin(life * Math.PI);
          ctx.fillStyle = `rgba(255, ${140 + Math.round(p.seed * 75)}, 78, ${fade * 0.8})`;
          ctx.beginPath();
          ctx.arc(ex, ey, p.size * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Gentle drifting stardust / canyon dust / cloud motes
        for (const p of driftParticles) {
          const fx = (p.x + t * 0.008 * (0.6 + p.seed)) % 1;
          const fy = (p.y + Math.sin(t * 0.4 + p.phase) * 0.006 + 1) % 1;
          const tint = pk === 'dust' ? '255, 216, 172' : '240, 246, 255';
          ctx.fillStyle = `rgba(${tint}, ${p.alpha * 0.28})`;
          ctx.beginPath();
          ctx.arc(fx * width, fy * height, p.size * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Subtle dotted guide of the full future route
      ctx.save();
      ctx.beginPath();
      sampledRoute.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(toX(pt.x), toY(pt.y));
        else ctx.lineTo(toX(pt.x), toY(pt.y));
      });
      ctx.strokeStyle = 'rgba(255, 250, 235, 0.12)';
      ctx.lineWidth = Math.max(1, drawW * 0.0011);
      ctx.setLineDash([2.5, 6.5]);
      ctx.stroke();
      ctx.restore();

      // Helper to render glowing trail + breathing orb
      const drawTrailAndOrb = (
        progress: number,
        rgb: string,
        hex: string,
        isSecondary: boolean
      ) => {
        const { point, slicedPoints } = samplePointAtProgress(sampledRoute, progress);
        if (slicedPoints.length > 1) {
          ctx.save();
          ctx.beginPath();
          slicedPoints.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(toX(pt.x), toY(pt.y));
            else ctx.lineTo(toX(pt.x), toY(pt.y));
          });
          // Soft outer halo
          ctx.strokeStyle = `rgba(${rgb}, ${isSecondary ? 0.18 : 0.34})`;
          ctx.lineWidth = Math.max(4, drawW * (isSecondary ? 0.0038 : 0.0066));
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();

          // Crisp luminous core
          ctx.strokeStyle = `rgba(${rgb}, ${isSecondary ? 0.68 : 0.96})`;
          ctx.lineWidth = Math.max(1.5, drawW * (isSecondary ? 0.0014 : 0.002));
          ctx.stroke();
          ctx.restore();
        }

        const ox = toX(point.x);
        const oy = toY(point.y);
        const pulse =
          st.isBreak || !st.isRunning
            ? 0.5 + 0.5 * Math.sin(t * 2.1)
            : 0.5 + 0.5 * Math.sin(t * 3.4);
        const baseR = Math.max(isSecondary ? 3.5 : 4.2, drawW * (isSecondary ? 0.0028 : 0.0036));

        const haloR = baseR * (isSecondary ? 4.2 : 5.6 + pulse * 1.9);
        const halo = ctx.createRadialGradient(ox, oy, 0, ox, oy, haloR);
        halo.addColorStop(0, `rgba(255, 252, 238, ${isSecondary ? 0.68 : 0.94})`);
        halo.addColorStop(0.24, `rgba(${rgb}, ${isSecondary ? 0.38 : 0.56})`);
        halo.addColorStop(0.62, `rgba(${rgb}, ${isSecondary ? 0.12 : 0.16})`);
        halo.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(ox, oy, haloR, 0, Math.PI * 2);
        ctx.fill();

        if (!isSecondary && st.isBreak) {
          const ringCycle = (t * 0.45) % 1;
          ctx.strokeStyle = `rgba(${rgb}, ${(1 - ringCycle) * 0.5})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(ox, oy, baseR * (1.8 + ringCycle * 5.2), 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = '#fffdf7';
        ctx.beginPath();
        ctx.arc(ox, oy, baseR * (isSecondary ? 0.72 : 0.86), 0, Math.PI * 2);
        ctx.fill();

        if (isSecondary && !st.compact) {
          ctx.save();
          ctx.font = `500 10px "IBM Plex Mono", monospace`;
          const txt = st.partnerName.toUpperCase();
          const metrics = ctx.measureText(txt);
          const lx = ox + 10;
          const ly = oy - 8;
          ctx.fillStyle = 'rgba(8, 13, 24, 0.76)';
          ctx.beginPath();
          ctx.roundRect(lx - 5, ly - 9, metrics.width + 10, 14, 4);
          ctx.fill();
          ctx.fillStyle = hex;
          ctx.fillText(txt, lx, ly + 1.5);
          ctx.restore();
        }
      };

      if (st.partnerProgress !== null && st.partnerProgress >= 0) {
        drawTrailAndOrb(st.partnerProgress, hexToRgb(st.partnerColor), st.partnerColor, true);
      }
      drawTrailAndOrb(st.trailProgress, st.accentRgb, st.accentColor, false);

      // 5. Crisp two-line uppercase on-map waypoint labels (interactive click-to-jump!)
      if (st.showLabels && !st.compact) {
        const fontSize = Math.max(9, Math.min(12, Math.round(drawW * 0.008)));
        ctx.save();
        ctx.textBaseline = 'middle';
        for (let i = 0; i < world.waypoints.length; i++) {
          const wp = world.waypoints[i];
          const wx = toX(wp.x);
          const wy = toY(wp.y);
          if (wx < 12 || wx > width - 12 || wy < 12 || wy > height - 12) continue;

          const isHover = hoverWpRef.current === i;
          const reached = st.trailProgress >= i / Math.max(1, world.waypoints.length - 1) - 0.005;
          if (isHover) {
            ctx.strokeStyle = `rgba(${st.accentRgb}, 0.85)`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(wx, wy, 10, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.fillStyle = reached || isHover ? `rgba(${st.accentRgb}, 0.96)` : 'rgba(235, 240, 248, 0.5)';
          ctx.beginPath();
          ctx.arc(wx, wy, isHover ? 4 : reached ? 3 : 2.1, 0, Math.PI * 2);
          ctx.fill();

          const lx = wx + (wp.labelOffsetX || 0);
          const ly = wy + (wp.labelOffsetY || -24);
          ctx.textAlign = wp.labelAlign || 'center';

          // Subtle dark backing pill guarantees crisp 4K legibility over snow, clouds, or golden rim light
          const line1 = wp.label;
          const line2 = `${wp.elevation} ${world.metricUnit}`;
          ctx.font = `${isHover ? 500 : 400} ${fontSize}px "IBM Plex Mono", monospace`;
          const w1 = ctx.measureText(line1).width;
          ctx.font = `300 ${Math.max(8, fontSize - 1)}px "IBM Plex Mono", monospace`;
          const w2 = ctx.measureText(line2).width;
          const pillW = Math.max(w1, w2) + 12;
          const pillH = fontSize * 2 + 9;
          const align = wp.labelAlign || 'center';
          const pillX = align === 'left' ? lx - 6 : align === 'right' ? lx - pillW + 6 : lx - pillW / 2;
          const pillY = ly - fontSize * 0.72;
          ctx.fillStyle = 'rgba(6, 11, 22, 0.56)';
          ctx.beginPath();
          ctx.roundRect(pillX, pillY, pillW, pillH, 5);
          ctx.fill();

          ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
          ctx.shadowBlur = 4;
          ctx.font = `${isHover ? 500 : 400} ${fontSize}px "IBM Plex Mono", monospace`;
          ctx.fillStyle = reached || isHover ? 'rgba(255, 248, 232, 0.96)' : 'rgba(235, 240, 248, 0.78)';
          ctx.fillText(line1, lx, ly);

          ctx.font = `300 ${Math.max(8, fontSize - 1)}px "IBM Plex Mono", monospace`;
          ctx.fillStyle = reached || isHover ? 'rgba(248, 222, 160, 0.92)' : 'rgba(218, 226, 240, 0.68)';
          ctx.fillText(line2, lx, ly + fontSize + 3);
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [world, sampledRoute, surfSplines, waterSplines, auroraSplines, stars, driftParticles]);

  return (
    <canvas
      ref={canvasRef}
      className="diorama-canvas"
      aria-label={`${world.name} 4K animated diorama`}
    />
  );
};
