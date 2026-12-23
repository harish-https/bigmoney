import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AssetCardDefinition } from '../../shared/types';
import { soundEngine } from '../utils/sound';
import { Card } from './Card';
import { Banknote } from './MoneyComponents';

export interface StockShowcaseItem {
  id: string;
  kind: 'BUY_STAMP' | 'PAYOUT_DISCARD';
  ownerName: string;
  card: AssetCardDefinition;
  amount: number;
}

const THEME_STYLES: Record<
  string,
  { glow: string; border: string; badgeBg: string; accentHex: string }
> = {
  red: {
    glow: 'rgba(239, 68, 68, 0.78)',
    border: 'border-red-400',
    badgeBg: 'bg-red-600',
    accentHex: '#ef4444',
  },
  pink: {
    glow: 'rgba(236, 72, 153, 0.78)',
    border: 'border-pink-400',
    badgeBg: 'bg-pink-600',
    accentHex: '#ec4899',
  },
  green: {
    glow: 'rgba(34, 197, 94, 0.78)',
    border: 'border-emerald-400',
    badgeBg: 'bg-emerald-600',
    accentHex: '#22c55e',
  },
  blue: {
    glow: 'rgba(14, 165, 233, 0.78)',
    border: 'border-sky-400',
    badgeBg: 'bg-sky-600',
    accentHex: '#0284c7',
  },
  purple: {
    glow: 'rgba(168, 85, 247, 0.78)',
    border: 'border-purple-400',
    badgeBg: 'bg-purple-600',
    accentHex: '#9333ea',
  },
};

function CountUpDollars({ target }: { target: number }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const dur = 580;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      setVal(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return <span>+${val}Z</span>;
}

function StockThemeVisualOverlay({
  animKey,
  accentHex,
  reducedMotion,
}: {
  animKey: string;
  accentHex: string;
  reducedMotion: boolean;
}) {
  if (reducedMotion) return null;

  if (animKey === 'athletic_shoe_dash') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-20">
        {/* Speed lines + dashing sneaker */}
        <motion.svg
          viewBox="0 0 180 90"
          initial={{ x: -130, opacity: 0.9 }}
          animate={{ x: 180, opacity: [0.95, 1, 0] }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
          className="w-full h-24 mt-14"
        >
          <path d="M5 42h42M12 52h34M8 62h40" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M54 58h68v10H54z" fill="#ffffff" stroke="#18181b" strokeWidth="3" />
          <path d="M60 58V34l20 10 16-8 24 22z" fill={accentHex} stroke="#18181b" strokeWidth="3" />
          <circle cx="44" cy="36" r="4" fill="#fde047" />
          <circle cx="32" cy="64" r="3" fill="#ef4444" />
        </motion.svg>
      </div>
    );
  }

  if (animKey === 'book_publisher_pages') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-20 flex items-center justify-center">
        {[0, 1, 2, 3].map((i) => (
          <motion.div
            key={i}
            initial={{ y: 12, x: 0, rotate: 0, opacity: 0.95 }}
            animate={{
              y: -70 - i * 14,
              x: (i - 1.5) * 28,
              rotate: (i - 1.5) * 22,
              opacity: 0,
            }}
            transition={{ duration: 0.95, delay: i * 0.09 }}
            className="absolute"
          >
            <Banknote denom={10} compact />
          </motion.div>
        ))}
      </div>
    );
  }

  if (animKey === 'record_label_vinyl') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-20 flex items-center justify-center">
        <motion.svg
          viewBox="0 0 120 120"
          animate={{ rotate: 360 }}
          transition={{ duration: 1.1, ease: 'linear', repeat: Infinity }}
          className="w-24 h-24 opacity-85"
        >
          <circle cx="60" cy="60" r="46" fill="#18181b" stroke="#ec4899" strokeWidth="4" />
          <circle cx="60" cy="60" r="30" fill="none" stroke="#52525b" strokeWidth="2" />
          <circle cx="60" cy="60" r="14" fill="#ec4899" />
          <circle cx="60" cy="60" r="4" fill="#fffbeb" />
        </motion.svg>
        <motion.div
          animate={{ scale: [0.85, 1.4], opacity: [0.8, 0] }}
          transition={{ duration: 0.75, repeat: Infinity }}
          className="absolute w-28 h-28 rounded-full border-4 border-pink-400"
        />
      </div>
    );
  }

  if (animKey === 'default_food') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-20 flex items-center justify-center">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            initial={{ y: 20, opacity: 0.85, scale: 0.7 }}
            animate={{ y: -65, opacity: 0, scale: 1.35 }}
            transition={{ duration: 0.9, delay: i * 0.14 }}
            className="absolute w-10 h-10 rounded-full bg-emerald-300/60 blur-sm"
            style={{ left: `${30 + i * 20}%` }}
          />
        ))}
      </div>
    );
  }

  if (animKey === 'default_travel') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-20">
        <motion.svg
          viewBox="0 0 140 60"
          initial={{ x: -110, y: 50 }}
          animate={{ x: 160, y: -15 }}
          transition={{ duration: 0.95, ease: 'easeInOut' }}
          className="w-28 h-14 mt-14"
        >
          <path d="M10 34l95-14-35 22 10 12-18-8-26 6z" fill="#38bdf8" stroke="#18181b" strokeWidth="2.5" />
        </motion.svg>
      </div>
    );
  }

  if (animKey === 'default_technology') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-20 flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.1, ease: 'linear', repeat: Infinity }}
          className="w-28 h-14 rounded-full border-4 border-purple-400/90"
        />
        <motion.div
          animate={{ scale: [0.8, 1.35], opacity: [0.85, 0] }}
          transition={{ duration: 0.7, repeat: Infinity }}
          className="absolute w-24 h-24 rounded-full border-2 border-amber-300"
        />
      </div>
    );
  }

  // Default Sports / Entertainment fallback burst
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-20 flex items-center justify-center">
      <motion.div
        animate={{ scale: [0.7, 1.45], opacity: [0.85, 0] }}
        transition={{ duration: 0.75, repeat: Infinity }}
        className="w-28 h-28 rounded-full border-4"
        style={{ borderColor: accentHex }}
      />
    </div>
  );
}

export function StockAnimationStage({
  queue,
  reducedMotion,
  onShiftQueue,
}: {
  queue: StockShowcaseItem[];
  reducedMotion: boolean;
  onShiftQueue: () => void;
}) {
  const current = queue[0] ?? null;
  const [phase, setPhase] = useState<'ENTER' | 'ACTION' | 'DISCARD'>('ENTER');

  useEffect(() => {
    if (!current) return;
    setPhase('ENTER');

    if (current.kind === 'BUY_STAMP') {
      soundEngine.playStamp();
      const t = setTimeout(() => onShiftQueue(), reducedMotion ? 850 : 1350);
      return () => clearTimeout(t);
    }

    // PAYOUT_DISCARD sequence
    const animKey =
      current.card.animationKey ??
      `default_${current.card.industry.toLowerCase()}`;

    if (animKey === 'athletic_shoe_dash') soundEngine.playWhoosh();
    else if (animKey === 'book_publisher_pages') soundEngine.playPageFlutter();
    else if (animKey === 'record_label_vinyl') soundEngine.playVinylScratch();
    else soundEngine.playCoinBurst();

    const t1 = setTimeout(() => setPhase('ACTION'), 120);
    const t2 = setTimeout(() => {
      setPhase('DISCARD');
      soundEngine.playWhoosh();
    }, reducedMotion ? 750 : 1150);
    const t3 = setTimeout(() => onShiftQueue(), reducedMotion ? 1150 : 1700);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [current?.id, reducedMotion, onShiftQueue]);

  if (!current) return null;

  const themeKey = current.card.animationTheme ?? 'pink';
  const theme = THEME_STYLES[themeKey] ?? THEME_STYLES.pink;
  const animKey =
    current.card.animationKey ??
    `default_${current.card.industry.toLowerCase()}`;

  return (
    <AnimatePresence>
      <motion.div
        key={current.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4"
      >
        <motion.div
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { scale: 0.78, y: 36, opacity: 0 }
          }
          animate={
            phase === 'DISCARD' && !reducedMotion
              ? { scaleY: 0.14, scaleX: 0.65, y: -110, opacity: 0 }
              : { scale: 1, scaleY: 1, scaleX: 1, y: 0, opacity: 1 }
          }
          transition={{ type: 'spring', stiffness: 280, damping: 22 }}
          style={{
            boxShadow: `0 0 55px ${theme.glow}`,
          }}
          className={`relative rounded-3xl p-3 bg-[#061810]/95 border-4 ${theme.border} flex flex-col items-center gap-2`}
        >
          <div className="relative">
            <Card variant="asset" card={current.card} size="lg" highlighted />

            {current.kind === 'BUY_STAMP' ? (
              <>
                {/* Stamp thud + ripple */}
                <motion.div
                  initial={
                    reducedMotion
                      ? { opacity: 0 }
                      : { scale: 2.3, rotate: -18, opacity: 0 }
                  }
                  animate={{ scale: 1, rotate: -12, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                  className="absolute inset-0 flex items-center justify-center z-30"
                >
                  <span className="px-4 py-1.5 rounded-lg border-4 border-red-600 bg-white/90 text-red-600 font-display text-xl tracking-widest shadow-xl">
                    STOCK OWNED!
                  </span>
                </motion.div>
                {!reducedMotion && (
                  <motion.div
                    initial={{ scale: 0.4, opacity: 0.9 }}
                    animate={{ scale: 1.5, opacity: 0 }}
                    transition={{ duration: 0.7 }}
                    className="absolute inset-0 rounded-2xl border-4 border-amber-300 z-20"
                  />
                )}
              </>
            ) : (
              <StockThemeVisualOverlay
                animKey={animKey}
                accentHex={theme.accentHex}
                reducedMotion={reducedMotion}
              />
            )}
          </div>

          <div
            className={`px-4 py-1.5 rounded-full ${theme.badgeBg} text-white font-display text-sm tracking-wide shadow-lg flex items-center gap-2`}
          >
            <span>{current.ownerName}</span>
            {current.kind === 'BUY_STAMP' ? (
              <span>PAID ${current.amount}Z</span>
            ) : (
              <CountUpDollars target={current.amount} />
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
