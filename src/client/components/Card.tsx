import React, { useState } from 'react';
import { motion } from 'framer-motion';
import type {
  AssetCardDefinition,
  BizNewsCardDefinition,
} from '../../shared/types';
import {
  BizNewsArt,
  CardIllustration,
  INDUSTRY_META,
  IndustryIcon,
} from './RetroArt';

export type CardProps =
  | {
      variant: 'asset';
      card: AssetCardDefinition;
      size?: 'sm' | 'md' | 'lg';
      stackCount?: number;
      inTableau?: boolean;
      highlighted?: boolean;
      floatingPayout?: number | null;
      flashingRed?: boolean;
      foldingDiscard?: boolean;
      buyState?: 'INACTIVE' | 'AFFORDABLE' | 'TOO_EXPENSIVE';
      shortfallAmount?: number;
      onClick?: () => void;
      onBuy?: () => void;
    }
  | {
      variant: 'bizNews';
      card: BizNewsCardDefinition;
      size?: 'sm' | 'md' | 'lg';
      onClick?: () => void;
    }
  | {
      variant: 'back';
      backType: 'startup' | 'gold' | 'bizNews';
      size?: 'sm' | 'md' | 'lg';
      countLabel?: string;
      shaking?: boolean;
      onClick?: () => void;
    };

export function Card(props: CardProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const size = props.size ?? 'md';

  const sizeClass =
    size === 'sm'
      ? 'w-28 p-2'
      : size === 'lg'
        ? 'w-60 p-4'
        : 'w-36 sm:w-40 p-2.5';

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 8, ry: px * 10 });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  if (props.variant === 'back') {
    const { backType, countLabel, shaking, onClick } = props;
    return (
      <motion.div
        whileHover={onClick ? { y: -4, scale: 1.03 } : undefined}
        animate={
          shaking
            ? { rotate: [-4, 4, -4, 4, 0], scale: [1, 1.06, 1] }
            : { rotate: 0, scale: 1 }
        }
        onClick={onClick}
        className={`${sizeClass} aspect-[3/4] rounded-xl relative select-none flex flex-col items-center justify-between text-center retro-card-shadow overflow-hidden ${
          onClick ? 'cursor-pointer' : ''
        } ${
          backType === 'startup'
            ? 'bg-gradient-to-br from-emerald-500 via-emerald-600 to-emerald-800 border-[3px] border-emerald-950 text-white'
            : backType === 'bizNews'
              ? 'bg-gradient-to-br from-zinc-100 via-zinc-200 to-zinc-300 border-[3px] border-zinc-800 text-zinc-900'
              : 'bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 border-[3px] border-amber-950 text-amber-950'
        }`}
      >
        {backType === 'gold' && (
          <div
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              background:
                'repeating-conic-gradient(from 0deg, #fffbeb 0deg 15deg, transparent 15deg 30deg)',
            }}
          />
        )}
        {backType === 'startup' && (
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 50%, #fef08a 1px, transparent 1px), repeating-linear-gradient(45deg, rgba(254,240,138,0.25) 0 1px, transparent 1px 10px)',
              backgroundSize: '14px 14px',
            }}
          />
        )}
        {backType === 'bizNews' && (
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(24,24,27,0.25) 0 1px, transparent 1px 6px)',
            }}
          />
        )}
        <div className="pointer-events-none absolute inset-1.5 rounded-lg border border-amber-200/45" />
        <span className="relative z-10 text-[9px] font-black uppercase tracking-widest opacity-80">
          {backType === 'startup'
            ? 'START-UP'
            : backType === 'bizNews'
              ? 'BIZ NEWS'
              : 'ASSET DECK'}
        </span>
        <div className="relative z-10 flex flex-col items-center gap-1">
          {backType === 'bizNews' ? (
            <IndustryIcon face="BizNews" size={30} />
          ) : (
            <span className="font-display text-2xl">$Z</span>
          )}
        </div>
        {countLabel && (
          <span className="relative z-10 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-black/80 text-amber-300">
            {countLabel}
          </span>
        )}
      </motion.div>
    );
  }

  if (props.variant === 'bizNews') {
    const { card, onClick } = props;
    return (
      <motion.div
        whileHover={{ y: -5, scale: 1.02 }}
        onClick={onClick}
        className={`${sizeClass} rounded-xl bg-[#f4f1ea] text-zinc-900 border-[3px] border-zinc-900 retro-card-shadow flex flex-col justify-between select-none ${
          onClick ? 'cursor-pointer' : ''
        }`}
      >
        <div className="border-b-2 border-zinc-900 pb-1 mb-1.5 flex items-center justify-between">
          <span className="text-[9px] font-black uppercase tracking-[0.2em] bg-zinc-900 text-white px-1.5 py-0.5 rounded-sm">
            BIZ NEWS
          </span>
          <IndustryIcon face="BizNews" size={18} />
        </div>
        <div className="font-news font-black text-center text-sm sm:text-base leading-tight uppercase mb-1.5">
          {card.title}
        </div>
        <div className="w-full aspect-[2/1] rounded overflow-hidden border border-zinc-800 mb-1.5">
          <BizNewsArt cardId={card.id} motif={card.artMotif} />
        </div>
        <p className="text-[11px] font-semibold text-zinc-800 leading-snug text-center">
          {card.text}
        </p>
      </motion.div>
    );
  }

  // ASSET CARD (Property, Start-Up, or Stock Certificate)
  const {
    card,
    stackCount = 1,
    inTableau = false,
    highlighted = false,
    floatingPayout = null,
    flashingRed = false,
    foldingDiscard = false,
    buyState = 'INACTIVE',
    shortfallAmount = 0,
    onClick,
    onBuy,
  } = props;

  const ind = INDUSTRY_META[card.industry];
  const isStartup = card.cardType === 'STARTUP';
  const isStock = card.cardType === 'STOCK';
  const isAffordable = buyState === 'AFFORDABLE';
  const isTooExpensive = buyState === 'TOO_EXPENSIVE';

  return (
    <motion.div
      layout
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      animate={
        foldingDiscard
          ? { scaleY: 0.12, scaleX: 0.7, opacity: 0, y: -60 }
          : {
              rotateX: tilt.rx,
              rotateY: tilt.ry,
              scale: highlighted ? 1.04 : 1,
            }
      }
      whileHover={{ y: -6, scale: 1.04 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
      onClick={onClick}
      style={{ transformStyle: 'preserve-3d' }}
      className={`${sizeClass} royal-card-foil rounded-2xl relative select-none cursor-pointer retro-card-shadow flex flex-col justify-between transition-shadow ${
        isStock
          ? 'bg-gradient-to-b from-[#fffdf5] to-[#fef3c7] border-[3px] border-[#b47816] ring-2 ring-amber-300/70'
          : isStartup
            ? 'bg-[#ecfdf5] border-[3px] border-[#15803d] ring-1 ring-amber-400/60'
            : 'bg-[#fdf6e3] border-[3px] border-[#926316] ring-1 ring-amber-300/65'
      } ${
        isAffordable
          ? 'ring-4 ring-emerald-400 shadow-[0_0_26px_rgba(74,222,128,0.75)]'
          : isTooExpensive
            ? 'opacity-65 saturate-75'
            : ''
      } ${
        highlighted
          ? 'ring-4 ring-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.9)]'
          : ''
      } ${
        flashingRed
          ? 'ring-4 ring-red-500 shadow-[0_0_26px_rgba(239,68,68,0.88)]'
          : ''
      }`}
    >
      {/* Thin inner gold line + ornamental corner flourishes */}
      <div className="pointer-events-none absolute inset-[3px] rounded-[13px] border border-amber-500/45 z-10" />
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-1 w-[calc(100%-8px)] h-[calc(100%-8px)] z-10 opacity-75"
        aria-hidden="true"
      >
        <path d="M2 12 V2 H12 M88 2 H98 V12 M2 88 V98 H12 M88 98 H98 V88" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
      </svg>

      {/* Metallic foil shimmer on hover / play / held stock */}
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-10 royal-foil-sweep ${
          isStock && inTableau ? 'stock-held-shimmer' : highlighted ? 'royal-foil-active' : ''
        }`}
      />

      {/* Stock Certificate gold wax seal */}
      {isStock && (
        <div
          className="pointer-events-none absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full bg-gradient-to-br from-amber-200 via-amber-400 to-amber-700 border border-amber-900/60 flex items-center justify-center text-[9px] font-black text-amber-950 shadow z-20"
          aria-hidden="true"
        >
          ★
        </div>
      )}

      {/* Duplicate stack badge in tableau */}
      {stackCount > 1 && (
        <span className="absolute -top-2.5 -right-2.5 z-20 px-2 py-0.5 rounded-full bg-zinc-950 text-amber-300 border-2 border-amber-300 font-display text-xs shadow-lg">
          ×{stackCount}
        </span>
      )}

      {/* Floating +$X on matching Industry Die */}
      {floatingPayout && floatingPayout > 0 && (
        <motion.span
          initial={{ opacity: 0, y: 8, scale: 0.8 }}
          animate={{ opacity: 1, y: -14, scale: 1 }}
          className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-full bg-emerald-400 text-emerald-950 font-display text-xs border-2 border-white shadow-lg"
        >
          +${floatingPayout}Z
        </motion.span>
      )}

      {isStock ? (
        /* STOCK CERTIFICATE ANATOMY */
        <>
          <div className="rounded-md bg-amber-900 text-amber-100 text-[9px] font-black uppercase tracking-widest text-center py-0.5 px-1 mb-1">
            STOCK CERTIFICATE
          </div>

          <div className="flex items-center justify-between gap-1 mb-1">
            <div
              className={`w-9 h-9 rounded-full bg-pink-500 border-2 border-zinc-900 text-white flex flex-col items-center justify-center leading-none shadow-sm shrink-0 ${
                highlighted ? 'animate-pulse ring-2 ring-amber-300' : ''
              }`}
            >
              <span className="text-[7px] font-black">PAY</span>
              <span className="font-display text-[10px]">${card.cost}</span>
            </div>

            <div className="text-center px-0.5 min-w-0">
              <div className="flex justify-center mb-0.5">
                <IndustryIcon face={card.industry} size={15} />
              </div>
              <div className="font-retro font-bold text-[11px] sm:text-xs text-zinc-900 leading-tight line-clamp-2">
                {card.name}
              </div>
            </div>

            <div
              className={`w-9 h-9 rounded-full bg-pink-600 border-2 border-zinc-900 text-white flex flex-col items-center justify-center leading-none shadow-sm shrink-0 ${
                highlighted ? 'animate-pulse ring-2 ring-amber-300' : ''
              }`}
            >
              <span className="text-[6px] font-black">COLLECT</span>
              <span className="font-display text-[10px]">${card.income}</span>
            </div>
          </div>

          <div className="w-full aspect-[5/3] rounded-md overflow-hidden border-2 border-amber-900/40 mb-1.5">
            <CardIllustration
              cardId={card.id}
              motif={card.artMotif}
              industry={card.industry}
            />
          </div>

          <div className="rounded-md bg-zinc-900 text-amber-200 px-1.5 pr-6 py-0.5 text-[9px] font-bold text-center leading-tight">
            Discard when used
          </div>

          {inTableau && (
            <div className="mt-1 rounded-md bg-amber-300/90 text-emerald-950 px-1.5 py-0.5 text-[9px] font-black text-center border border-amber-700/30">
              Waiting for {card.industry} · Collect ${card.income}Z
            </div>
          )}
        </>
      ) : (
        /* PROPERTY ASSET & START-UP ASSET ANATOMY */
        <>
          {isStartup && (
            <div className="rounded-md bg-emerald-700 text-white text-[9px] font-black uppercase tracking-widest text-center py-0.5 mb-1">
              START-UP
            </div>
          )}

          {/* Top row: Industry badge | Card Name | Large colored value circle */}
          <div className="flex items-start justify-between gap-1 mb-1.5">
            <div className="shrink-0 p-1 rounded-lg bg-white/90 border border-zinc-900/20">
              <IndustryIcon face={card.industry} size={size === 'sm' ? 14 : 18} />
            </div>

            <div
              className={`font-retro font-bold text-zinc-900 text-center leading-tight line-clamp-2 flex-1 px-0.5 ${
                size === 'sm' ? 'text-[10px]' : 'text-xs sm:text-[13px]'
              }`}
            >
              {card.name}
            </div>

            <div
              style={{ backgroundColor: ind.color }}
              className={`${
                size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-8 h-8 text-xs'
              } rounded-full text-white font-display flex items-center justify-center shrink-0 border-2 border-zinc-900 shadow`}
            >
              ${card.value}
            </div>
          </div>

          {/* Center retro illustration */}
          <div className="w-full aspect-[5/3] rounded-lg overflow-hidden border-2 border-zinc-900/30 mb-1.5">
            <CardIllustration
              cardId={card.id}
              motif={card.artMotif}
              industry={card.industry}
            />
          </div>

          {/* Bottom small industry name strip */}
          <div
            style={{ backgroundColor: ind.color }}
            className="rounded-md text-white px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-center"
          >
            {card.industry}
          </div>
        </>
      )}

      {/* Market Buy Button */}
      {(isTooExpensive || onBuy) && (
        <div className="mt-1.5 space-y-1">
          {isTooExpensive && shortfallAmount > 0 && (
            <div className="text-center rounded bg-zinc-800 text-amber-200 text-[10px] font-bold px-1.5 py-0.5">
              Need ${shortfallAmount}Z more
            </div>
          )}
          {onBuy && (
            <button
              type="button"
              disabled={!isAffordable}
              title={
                isAffordable
                  ? `Buy ${card.name} for $${card.cost}Z`
                  : `Not enough cash (need $${shortfallAmount}Z more)`
              }
              onClick={(e) => {
                e.stopPropagation();
                onBuy();
              }}
              className={`w-full py-1.5 rounded-lg font-display text-xs tracking-wide ${
                isAffordable
                  ? 'btn-gloss-emerald'
                  : 'bg-zinc-400 text-zinc-700 border border-zinc-500 cursor-not-allowed opacity-75'
              }`}
            >
              {isAffordable ? `BUY $${card.cost}Z` : 'NOT ENOUGH CASH'}
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}
