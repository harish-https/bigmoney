import React, { useEffect, useRef, useState } from 'react';

export type BackgroundQuality = 'high' | 'low' | 'off';

interface SymbolPlacement {
  kind: 'crown' | 'fleur' | 'wreath' | 'coin' | 'diamond' | 'key' | 'scepter';
  left: string;
  top: string;
  size: number;
  delay: string;
  variant: 'a' | 'b';
  soft: boolean;
}

// 12 royal symbols placed around outer margins so center behind board stays dark & clear
const ROYAL_SYMBOLS: readonly SymbolPlacement[] = [
  { kind: 'crown', left: '4%', top: '18%', size: 54, delay: '0s', variant: 'a', soft: false },
  { kind: 'fleur', left: '11%', top: '62%', size: 48, delay: '-4s', variant: 'b', soft: true },
  { kind: 'diamond', left: '5%', top: '82%', size: 44, delay: '-9s', variant: 'a', soft: false },
  { kind: 'coin', left: '16%', top: '34%', size: 46, delay: '-12s', variant: 'b', soft: true },
  { kind: 'key', left: '84%', top: '20%', size: 52, delay: '-2s', variant: 'b', soft: false },
  { kind: 'wreath', left: '90%', top: '54%', size: 58, delay: '-7s', variant: 'a', soft: true },
  { kind: 'scepter', left: '86%', top: '80%', size: 54, delay: '-14s', variant: 'b', soft: false },
  { kind: 'crown', left: '92%', top: '32%', size: 46, delay: '-11s', variant: 'a', soft: true },
  { kind: 'diamond', left: '24%', top: '12%', size: 40, delay: '-5s', variant: 'a', soft: true },
  { kind: 'fleur', left: '74%', top: '11%', size: 42, delay: '-8s', variant: 'b', soft: false },
  { kind: 'coin', left: '22%', top: '88%', size: 44, delay: '-16s', variant: 'b', soft: false },
  { kind: 'key', left: '75%', top: '86%', size: 46, delay: '-3s', variant: 'a', soft: true },
];

const DAMASK_DATA_URI = `url("data:image/svg+xml,%3Csvg width='72' height='72' viewBox='0 0 72 72' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%23e5b84b' stroke-opacity='0.075' stroke-width='1'%3E%3Cpath d='M36 4c8 12 20 12 32 32-12 20-24 20-32 32C28 56 16 56 4 36 16 16 28 16 36 4z'/%3E%3Cpath d='M36 16l20 20-20 20-20-20z'/%3E%3Ccircle cx='36' cy='36' r='5'/%3E%3C/g%3E%3C/svg%3E")`;

function RoyalSymbolOutline({
  kind,
  size,
  soft,
}: {
  kind: SymbolPlacement['kind'];
  size: number;
  soft: boolean;
}) {
  const strokeWidth = soft ? 3.2 : 1.7;
  const strokeOpacity = soft ? 0.55 : 0.95;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="var(--gold)"
      strokeWidth={strokeWidth}
      strokeOpacity={strokeOpacity}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === 'crown' && (
        <path d="M8 34h32l2-18-10 8-8-12-8 12-10-8 2 18zM10 38h28" />
      )}
      {kind === 'fleur' && (
        <path d="M24 6c4 7 4 14 0 20M24 26c-6-6-13-4-12 2 1 5 7 5 12 2m0-4c6-6 13-4 12 2-1 5-7 5-12 2M14 33h20M24 26v14" />
      )}
      {kind === 'wreath' && (
        <path d="M16 38c-7-6-8-18-1-26m17 26c7-6 8-18 1-26M14 30l-4-2m4-7l-4-2m6-6l-3-3m21 20l4-2m-4-7l4-2m-6-6l3-3M18 40h12" />
      )}
      {kind === 'coin' && (
        <>
          <circle cx="24" cy="24" r="16" />
          <circle cx="24" cy="24" r="11" />
          <path d="M24 16v16M20 20c0-2 8-2 8 0s-8 4-8 6 8 2 8 0" />
        </>
      )}
      {kind === 'diamond' && (
        <path d="M14 14h20l8 10-18 18L6 24l8-10zM6 24h36M14 14l4 10 6 18 6-18 4-10" />
      )}
      {kind === 'key' && (
        <path d="M16 24a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm8-4h16v5m-5-5v4" />
      )}
      {kind === 'scepter' && (
        <path d="M12 38L32 14M32 14l4-4-2-4-4 2-2 4m-3 7l7 7" />
      )}
    </svg>
  );
}

export function AmbientBackdrop({
  reducedMotion,
  bgQuality = 'high',
  myTurnGlow = false,
  onAutoDowngrade,
}: {
  reducedMotion: boolean;
  bgQuality?: BackgroundQuality;
  myTurnGlow?: boolean;
  onAutoDowngrade?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tabHidden, setTabHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false,
  );

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const isOff = bgQuality === 'off';
  const showHighEffects = bgQuality === 'high' && !reducedMotion && !isOff;

  // Layer 5: Single Gold Dust Canvas (capped at 30fps, paused when hidden, auto-quality guard)
  useEffect(() => {
    if (!showHighEffects) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const maxParticles = width < 768 ? 30 : 40;
    const particles = Array.from({ length: maxParticles }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: -(0.18 + Math.random() * 0.28),
      vx: (Math.random() - 0.5) * 0.16,
      r: 1.1 + Math.random() * 1.7,
      phase: Math.random() * Math.PI * 2,
      twinkle: i % 4 === 0,
    }));

    let lastDraw = performance.now();
    let guardStart = performance.now();
    let guardSamples = 0;
    let guardSumMs = 0;
    let prevRaf = performance.now();
    let downgraded = false;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);

      if (document.hidden) {
        prevRaf = now;
        lastDraw = now;
        return;
      }

      const rawDt = now - prevRaf;
      prevRaf = now;

      // Auto-quality guard during the first ~3.5 seconds
      if (!downgraded && now - guardStart < 3500) {
        if (rawDt > 0 && rawDt < 250) {
          guardSumMs += rawDt;
          guardSamples += 1;
        }
        if (guardSamples >= 45 && now - guardStart >= 1800) {
          const avg = guardSumMs / guardSamples;
          if (avg > 24) {
            downgraded = true;
            onAutoDowngrade?.();
            return;
          }
        }
      }

      // Cap canvas draw rate at 30 fps (>= 33.3ms)
      if (now - lastDraw < 33.3) return;
      lastDraw = now;

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#fef08a';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y += p.vy;
        p.x += p.vx;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const alpha = p.twinkle
          ? 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.004 + p.phase))
          : 0.35;

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    rafId = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [showHighEffects, onAutoDowngrade]);

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${
        tabHidden || reducedMotion ? 'bg-paused' : ''
      }`}
      aria-hidden="true"
    >
      {/* Layer 1: Deep emerald-to-black radial gradient (darker directly behind center board) + vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, #03110b 0%, var(--emerald) 56%, #020805 100%)',
          boxShadow: 'inset 0 0 150px rgba(0, 0, 0, 0.86)',
        }}
      />

      {/* Layer 2: Static Art-Deco / Damask SVG pattern */}
      {!isOff && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: DAMASK_DATA_URI,
            backgroundRepeat: 'repeat',
          }}
        />
      )}

      {/* Layer 3: Faint Gold Sunburst centered behind board (1 DOM node, 240s per rotation) */}
      {!isOff && (
        <div
          className={`absolute left-1/2 top-1/2 w-[135vmax] h-[135vmax] opacity-[0.06] ${
            reducedMotion ? '-translate-x-1/2 -translate-y-1/2' : 'bg-sunburst-spin'
          }`}
          style={{
            background:
              'repeating-conic-gradient(from 0deg, var(--gold) 0deg 6deg, transparent 6deg 18deg)',
            maskImage:
              'radial-gradient(circle, rgba(0,0,0,0.9) 10%, rgba(0,0,0,0) 68%)',
            WebkitMaskImage:
              'radial-gradient(circle, rgba(0,0,0,0.9) 10%, rgba(0,0,0,0) 68%)',
          }}
        />
      )}

      {/* Layer 4: 12 Large Faint Royal Gold Outline Symbols (High mode only) */}
      {showHighEffects &&
        ROYAL_SYMBOLS.map((sym, idx) => (
          <div
            key={idx}
            className={`absolute ${
              sym.variant === 'a' ? 'bg-symbol-drift-a' : 'bg-symbol-drift-b'
            }`}
            style={{
              left: sym.left,
              top: sym.top,
              animationDelay: sym.delay,
            }}
          >
            <RoyalSymbolOutline
              kind={sym.kind}
              size={sym.size}
              soft={sym.soft}
            />
          </div>
        ))}

      {/* Layer 5: Single Gold Dust Canvas (30fps cap, <=40 desktop / <=30 mobile particles) */}
      {showHighEffects && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
      )}

      {/* Layer 6: Two Soft Slow-Moving Gold Light Glints Across Top Corners */}
      {showHighEffects && (
        <>
          <div
            className="bg-glint-left absolute -top-24 -left-16 w-[45vw] h-[55vh]"
            style={{
              background:
                'radial-gradient(ellipse at top left, rgba(254, 240, 138, 0.22) 0%, rgba(229, 184, 75, 0.06) 45%, transparent 72%)',
            }}
          />
          <div
            className="bg-glint-right absolute -top-24 -right-16 w-[45vw] h-[55vh]"
            style={{
              background:
                'radial-gradient(ellipse at top right, rgba(254, 240, 138, 0.2) 0%, rgba(229, 184, 75, 0.05) 45%, transparent 72%)',
            }}
          />
        </>
      )}

      {/* Screen-edge gold turn glow */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: myTurnGlow ? 1 : 0,
          boxShadow: 'inset 0 0 84px rgba(251, 191, 36, 0.28)',
        }}
      />

      {/* Layer 7: Static Ornate Screen Corner Filigrees & Top/Bottom Gold Edge Lines */}
      {!isOff && (
        <>
          <div
            className="absolute top-1 left-4 right-4 h-[1px] opacity-40"
            style={{
              background:
                'linear-gradient(90deg, transparent, var(--gold), transparent)',
            }}
          />
          <div
            className="absolute bottom-1 left-4 right-4 h-[1px] opacity-40"
            style={{
              background:
                'linear-gradient(90deg, transparent, var(--gold), transparent)',
            }}
          />
          {[
            'top-2 left-2',
            'top-2 right-2 rotate-90',
            'bottom-2 left-2 -rotate-90',
            'bottom-2 right-2 rotate-180',
          ].map((pos, idx) => (
            <svg
              key={idx}
              viewBox="0 0 48 48"
              className={`absolute ${pos} w-9 h-9 opacity-45`}
            >
              <path
                d="M4 38 C4 16 16 4 38 4 M10 24 C10 14 14 10 24 10 M4 14 L14 4"
                fill="none"
                stroke="var(--gold)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          ))}
        </>
      )}
    </div>
  );
}
