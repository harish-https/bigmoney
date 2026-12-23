import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { BillDenomination, BillStack, CardCatalog, PlayerState } from '../../shared/types';
import { Card } from './Card';
import { ChartTooltip } from './ChartTooltip';
import { RetroAvatar } from './RetroArt';

export function AnimatedCash({
  value,
  className = '',
}: {
  value: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    prevRef.current = value;
    if (start === end) {
      setDisplay(end);
      return;
    }

    const duration = 520;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className={className}>${display}Z</span>;
}

const BILL_STYLES: Record<
  BillDenomination,
  { bg: string; border: string; text: string; accent: string }
> = {
  1: {
    bg: 'bg-[#bbf7d0]',
    border: 'border-[#22c55e]',
    text: 'text-[#064e3b]',
    accent: 'bg-[#86efac]',
  },
  5: {
    bg: 'bg-[#22c55e]',
    border: 'border-[#14532d]',
    text: 'text-[#fefce8]',
    accent: 'bg-[#16a34a]',
  },
  10: {
    bg: 'bg-[#14532d]',
    border: 'border-[#fbbf24]',
    text: 'text-[#fef08a]',
    accent: 'bg-[#052e16]',
  },
};

export function Banknote({
  denom,
  compact = false,
  goldEdge = false,
}: {
  denom: BillDenomination;
  compact?: boolean;
  goldEdge?: boolean;
}) {
  const s = BILL_STYLES[denom];
  return (
    <div
      className={`${s.bg} ${s.border} ${s.text} border rounded-sm shadow-sm flex items-center justify-between select-none ${
        compact ? 'w-11 h-5 px-1 text-[9px]' : 'w-16 h-8 px-1.5 text-[11px]'
      } ${
        goldEdge ? 'ring-1 ring-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.6)]' : ''
      } font-extrabold relative overflow-hidden`}
    >
      <span className="opacity-85">$</span>
      <span className={`${s.accent} px-1 rounded-full leading-tight`}>
        {denom}Z
      </span>
      <span className="opacity-85">$</span>
    </div>
  );
}

export function BanknoteFan({
  bills,
  maxDisplay = 7,
}: {
  bills: BillStack;
  maxDisplay?: number;
}) {
  const items: BillDenomination[] = [];
  const denoms: BillDenomination[] = [10, 5, 1];
  for (const d of denoms) {
    for (let i = 0; i < bills[d] && items.length < maxDisplay; i++) {
      items.push(d);
    }
  }

  if (items.length === 0) {
    return (
      <div className="h-6 flex items-center text-[10px] italic text-emerald-300/45">
        $0Z
      </div>
    );
  }

  return (
    <div className="relative h-7 flex items-center">
      {items.map((denom, idx) => {
        const angle = (idx - (items.length - 1) / 2) * 5;
        return (
          <div
            key={`${denom}-${idx}`}
            style={{
              transform: `translateX(${idx * 9}px) rotate(${angle}deg)`,
              zIndex: idx + 1,
            }}
            className="absolute left-0 transition-transform"
          >
            <Banknote denom={denom} compact />
          </div>
        );
      })}
    </div>
  );
}

export function BankStackVisual({
  bank,
  initialBank,
  initialTotal = 120,
}: {
  bank: BillStack;
  initialBank?: BillStack;
  initialTotal?: number;
}) {
  const denoms: Array<{ denom: BillDenomination; max: number }> = [
    { denom: 1, max: initialBank?.[1] ?? 30 },
    { denom: 5, max: initialBank?.[5] ?? 30 },
    { denom: 10, max: initialBank?.[10] ?? 60 },
  ];
  const totalBills = bank[10] + bank[5] + bank[1];
  const totalCash = bank[10] * 10 + bank[5] * 5 + bank[1];

  return (
    <div className="rounded-xl royal-inset p-3 shadow-lg">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5">
          <span className="font-display text-xs text-amber-300">THE BANK</span>
          <ChartTooltip
            title="The Bank"
            text="All payouts come from the Bank (120 bills total) and all purchases/fines go to it. The moment the last bill leaves the Bank, the game ends immediately."
          />
        </div>
        <div className="text-right">
          <span className="font-display text-xs text-emerald-300">
            {totalBills}/{initialTotal} bills
          </span>
          <span className="ml-1.5 text-[10px] text-amber-200/75">
            (${totalCash}Z)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {denoms.map(({ denom, max }) => {
          const count = bank[denom];
          const stackHeight = Math.max(
            1,
            Math.min(7, Math.ceil((count / max) * 7)),
          );
          return (
            <div
              key={denom}
              className="flex flex-col items-center bg-emerald-950/60 rounded-lg p-1.5 border border-emerald-700/35"
            >
              <div className="relative h-10 w-16 flex items-end justify-center mb-1">
                {count === 0 ? (
                  <div className="w-14 h-6 border border-dashed border-red-400/50 rounded-sm flex items-center justify-center text-[9px] text-red-300 font-bold">
                    EMPTY
                  </div>
                ) : (
                  Array.from({ length: stackHeight }).map((_, i) => (
                    <div
                      key={i}
                      style={{ bottom: `${i * 2.5}px`, zIndex: i + 1 }}
                      className="absolute"
                    >
                      <Banknote denom={denom} compact />
                    </div>
                  ))
                )}
              </div>
              <div className="text-[11px] font-bold text-amber-100">
                {count} left
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PlayerBreakdownModal({
  player,
  catalog,
  onClose,
}: {
  player: PlayerState | null;
  catalog: CardCatalog;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {player && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-[#092117] gold-border p-5 max-h-[85dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <RetroAvatar avatar={player.avatar} size={46} />
                <div>
                  <h3 className="font-display text-lg text-amber-200">
                    {player.name}
                  </h3>
                  <div className="text-sm font-bold text-emerald-300">
                    Total Cash: ${player.cash}Z
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg bg-emerald-950 text-amber-200 hover:bg-emerald-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mb-4 p-3 rounded-xl bg-[#04120c] border border-amber-400/30">
              <div className="text-xs uppercase tracking-wider text-amber-300/80 mb-2 font-bold">
                Bill-by-Bill Breakdown
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([10, 5, 1] as const).map((d) => (
                  <div
                    key={d}
                    className="flex flex-col items-center p-2 rounded-lg bg-emerald-950/60 border border-emerald-700/30"
                  >
                    <Banknote denom={d} />
                    <span className="mt-1.5 text-xs font-bold text-amber-100">
                      × {player.bills[d]} = ${player.bills[d] * d}Z
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs uppercase tracking-wider text-amber-300/80 mb-2 font-bold">
                Owned Assets ({player.assets.length})
              </div>
              {player.assets.length === 0 ? (
                <p className="text-xs text-emerald-200/60">No Assets owned.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {player.assets.map((inst) => {
                    const def = catalog.byAssetId[inst.cardId];
                    if (!def) return null;
                    return (
                      <Card
                        key={inst.instanceId}
                        variant="asset"
                        card={def}
                        size="sm"
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
