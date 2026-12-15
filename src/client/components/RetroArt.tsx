import React, { useState } from 'react';
import type { Industry, IndustryDieFace } from '../../shared/types';

export const QUICK_PICK_PLAYERS = [
  { name: 'Harine', color: '#ec4899', ring: '#fbcfe8', initial: 'H', avatar: 'diva' },
  { name: 'Harish', color: '#16a34a', ring: '#86efac', initial: 'H', avatar: 'frog' },
  { name: 'Jazz', color: '#2563eb', ring: '#bfdbfe', initial: 'J', avatar: 'jazz' },
  { name: 'Harss', color: '#9333ea', ring: '#e9d5ff', initial: 'H', avatar: 'astronaut' },
  { name: 'Jissu', color: '#0284c7', ring: '#bae6fd', initial: 'J', avatar: 'chef' },
  { name: 'Harshini', color: '#dc2626', ring: '#fecaca', initial: 'H', avatar: 'diva' },
  { name: 'Gulu', color: '#d97706', ring: '#fde68a', initial: 'G', avatar: 'frog' },
  { name: 'HK', color: '#0f766e', ring: '#99f6e4', initial: 'HK', avatar: 'tycoon' },
] as const;

export const AVATAR_OPTIONS = [
  { id: 'frog', label: 'Froggy' },
  { id: 'tycoon', label: 'Tycoon' },
  { id: 'diva', label: 'Starlet' },
  { id: 'astronaut', label: 'Astro' },
  { id: 'chef', label: 'Chef' },
  { id: 'jazz', label: 'Jazz Cat' },
] as const;

export const INDUSTRY_META: Record<
  Industry,
  { color: string; tint: string; label: string }
> = {
  Sports: { color: '#dc2626', tint: '#fee2e2', label: 'Sports' },
  Food: { color: '#16a34a', tint: '#dcfce7', label: 'Food' },
  Travel: { color: '#0284c7', tint: '#e0f2fe', label: 'Travel' },
  Entertainment: { color: '#ec4899', tint: '#fce7f3', label: 'Entertainment' },
  Technology: { color: '#9333ea', tint: '#f3e8ff', label: 'Technology' },
};

/**
 * Checks optional /industries/<industry>.png override; falls back seamlessly to retro SVG icon.
 */
export function IndustryIcon({
  face,
  size = 20,
  className = '',
}: {
  face: IndustryDieFace;
  size?: number;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const fileKey = face.toLowerCase();

  if (!imgFailed) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={`/industries/${fileKey}.png`}
          alt={face}
          width={size}
          height={size}
          className="w-full h-full object-contain"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  return <IndustryIconSvg face={face} size={size} className={className} />;
}

export function IndustryIconSvg({
  face,
  size = 20,
  className = '',
}: {
  face: IndustryDieFace;
  size?: number;
  className?: string;
}) {
  switch (face) {
    case 'Sports':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M9 5h14v7c0 4.5-3 8-7 8s-7-3.5-7-8V5z" fill="#ef4444" stroke="#111827" strokeWidth="2.2" />
          <path d="M9 7H5c0 4 1.5 6 4 6M23 7h4c0 4-1.5 6-4 6" fill="none" stroke="#111827" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 20v5M11 25h10v3H11z" fill="#ef4444" stroke="#111827" strokeWidth="2.2" />
        </svg>
      );
    case 'Food':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M9 4v8c0 2 2 3 2 3v13M6 4v6m3-6v6m3-6v6" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M21 4c2.8 0 4 3 4 7v5h-3v12" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'Travel':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M12 8V5h8v3" fill="none" stroke="#0369a1" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="5" y="8" width="22" height="18" rx="3" fill="#0284c7" stroke="#111827" strokeWidth="2.2" />
          <path d="M11 8v18M21 8v18" stroke="#fef08a" strokeWidth="2" />
        </svg>
      );
    case 'Entertainment':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M4 10h24v4a2.5 2.5 0 0 0 0 5v4H4v-4a2.5 2.5 0 0 0 0-5v-4z" fill="#ec4899" stroke="#111827" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M12 10v13" stroke="#fdf2f8" strokeWidth="1.8" strokeDasharray="2 2" />
          <circle cx="20" cy="16.5" r="2.2" fill="#fdf2f8" />
        </svg>
      );
    case 'Technology':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <ellipse cx="16" cy="16" rx="12" ry="5" transform="rotate(30 16 16)" fill="none" stroke="#9333ea" strokeWidth="2.3" />
          <ellipse cx="16" cy="16" rx="12" ry="5" transform="rotate(-30 16 16)" fill="none" stroke="#a855f7" strokeWidth="2.3" />
          <ellipse cx="16" cy="16" rx="12" ry="5" transform="rotate(90 16 16)" fill="none" stroke="#7e22ce" strokeWidth="2.3" />
          <circle cx="16" cy="16" r="3" fill="#fbbf24" stroke="#111827" strokeWidth="1.6" />
        </svg>
      );
    case 'BizNews':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <ellipse cx="16" cy="17" rx="10" ry="7.5" fill="#18181b" stroke="#fbbf24" strokeWidth="1.8" />
          <circle cx="26" cy="16.5" r="2.5" fill="#18181b" stroke="#fbbf24" strokeWidth="1.5" />
          <path d="M11 10l2-4 3 3M11 24v3M20 24v3M6 16c-2 0-3-2-1.5-3.5" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <rect x="13" y="11" width="6" height="1.8" rx="0.9" fill="#fbbf24" />
          <circle cx="21" cy="15" r="1.2" fill="#fbbf24" />
        </svg>
      );
  }
}

export function RetroAvatar({
  avatar,
  size = 44,
  customColor,
  initial,
}: {
  avatar: string;
  size?: number;
  customColor?: string;
  initial?: string;
}) {
  const palette: Record<string, { bg: string; ring: string }> = {
    frog: { bg: '#15803d', ring: '#86efac' },
    tycoon: { bg: '#92400e', ring: '#fde68a' },
    diva: { bg: '#be185d', ring: '#fbcfe8' },
    astronaut: { bg: '#6d28d9', ring: '#ddd6fe' },
    chef: { bg: '#0f766e', ring: '#99f6e4' },
    jazz: { bg: '#1d4ed8', ring: '#bfdbfe' },
  };
  const colors = palette[avatar] ?? palette.frog;

  return (
    <div className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 48 48" className="rounded-full" aria-label={avatar}>
        <circle cx="24" cy="24" r="22" fill={customColor ?? colors.bg} stroke={colors.ring} strokeWidth="2.6" />
        {avatar === 'frog' && (
          <g>
            <circle cx="16" cy="16" r="5" fill="#4ade80" stroke="#052e16" strokeWidth="1.8" />
            <circle cx="32" cy="16" r="5" fill="#4ade80" stroke="#052e16" strokeWidth="1.8" />
            <ellipse cx="24" cy="28" rx="13" ry="10" fill="#4ade80" stroke="#052e16" strokeWidth="1.8" />
            <circle cx="16" cy="16" r="2.2" fill="#052e16" />
            <circle cx="32" cy="16" r="2.2" fill="#052e16" />
            <path d="M16 29c2.5 3.5 13.5 3.5 16 0" fill="none" stroke="#052e16" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {avatar === 'tycoon' && (
          <g>
            <circle cx="24" cy="28" r="10" fill="#fde68a" stroke="#1c1917" strokeWidth="1.8" />
            <path d="M12 20h24v3H12z" fill="#1c1917" />
            <rect x="16" y="10" width="16" height="10" rx="2" fill="#292524" stroke="#fbbf24" strokeWidth="1.5" />
            <circle cx="20" cy="26" r="1.6" fill="#1c1917" />
            <circle cx="28" cy="26" r="1.6" fill="#1c1917" />
            <path d="M18 32c2-2 4-2 6 0 2-2 4-2 6 0" fill="#78350f" stroke="#1c1917" strokeWidth="1.4" />
          </g>
        )}
        {avatar === 'diva' && (
          <g>
            <circle cx="24" cy="26" r="11" fill="#fed7aa" stroke="#1c1917" strokeWidth="1.8" />
            <path d="M13 24c0-9 22-9 22 0" fill="#fbbf24" stroke="#1c1917" strokeWidth="1.6" />
            <path d="M15 24l4-2 4 2-2 3h-4zM25 24l4-2 4 2-2 3h-4z" fill="#ec4899" stroke="#1c1917" strokeWidth="1.4" />
            <path d="M20 32c2.5 2 5.5 2 8 0" fill="none" stroke="#be123c" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {avatar === 'astronaut' && (
          <g>
            <circle cx="24" cy="25" r="13" fill="#f8fafc" stroke="#1e293b" strokeWidth="2" />
            <rect x="15" y="18" width="18" height="12" rx="6" fill="#38bdf8" stroke="#1e293b" strokeWidth="1.8" />
            <path d="M18 22l4-2" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {avatar === 'chef' && (
          <g>
            <circle cx="24" cy="29" r="9.5" fill="#fed7aa" stroke="#1c1917" strokeWidth="1.8" />
            <path d="M15 21c-2-5 3-10 9-9 6-1 11 4 9 9z" fill="#ffffff" stroke="#1c1917" strokeWidth="1.8" />
            <circle cx="21" cy="27" r="1.5" fill="#1c1917" />
            <circle cx="27" cy="27" r="1.5" fill="#1c1917" />
            <path d="M20 32c2.5 2 5.5 2 8 0" fill="none" stroke="#1c1917" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}
        {avatar === 'jazz' && (
          <g>
            <circle cx="24" cy="26" r="10.5" fill="#fb923c" stroke="#1c1917" strokeWidth="1.8" />
            <path d="M16 17l3-6 4 5M32 17l-3-6-4 5" fill="#fb923c" stroke="#1c1917" strokeWidth="1.6" />
            <rect x="16" y="22" width="7" height="4" rx="1" fill="#111827" />
            <rect x="25" y="22" width="7" height="4" rx="1" fill="#111827" />
            <path d="M20 31c2.5 2 5.5 2 8 0" fill="none" stroke="#111827" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}
      </svg>
      {initial && (
        <span className="absolute -bottom-0.5 -right-0.5 px-1 min-w-[16px] h-4 rounded-full bg-zinc-950 text-amber-300 border border-amber-300 text-[9px] font-black flex items-center justify-center">
          {initial}
        </span>
      )}
    </div>
  );
}

/**
 * Renders optional public/cards/<cardId>.png override; if unavailable, renders bespoke 1950s SVG cartoon art.
 */
export function CardIllustration({
  cardId,
  motif,
  industry,
}: {
  cardId: string;
  motif: string;
  industry: Industry;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src={`/cards/${cardId}.png`}
        alt=""
        className="w-full h-full object-cover"
        onError={() => setImgFailed(true)}
      />
    );
  }

  return <RetroCardSvg motif={motif} industry={industry} />;
}

function RetroCardSvg({ motif, industry }: { motif: string; industry: Industry }) {
  const meta = INDUSTRY_META[industry];
  const accent = meta.color;

  return (
    <svg viewBox="0 0 120 72" className="w-full h-full" aria-hidden="true">
      {/* Flat retro industry-colored backdrop */}
      <rect width="120" height="72" fill={meta.tint} />
      <circle cx="60" cy="36" r="27" fill={accent} opacity="0.2" />
      <path d="M10 60 Q60 46 110 60" fill="none" stroke={accent} strokeWidth="2.5" opacity="0.4" />
      {/* Atomic star sparkle */}
      <path d="M18 10v10M13 15h10" stroke={accent} strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
      <circle cx="102" cy="14" r="3" fill="#fbbf24" stroke="#18181b" strokeWidth="1.4" />

      {motif === 'retro-drone-trophy' || motif === 'retro-rocket' ? (
        <g>
          <path d="M60 11c11 12 13 28 8 40H52c-5-12-3-28 8-40z" fill={accent} stroke="#18181b" strokeWidth="2.5" />
          <circle cx="60" cy="29" r="5" fill="#fef08a" stroke="#18181b" strokeWidth="2" />
          <path d="M52 43l-9 10h9zM68 43l9 10h-9z" fill="#fbbf24" stroke="#18181b" strokeWidth="2" />
          <path d="M55 53l5 11 5-11" fill="#f97316" />
        </g>
      ) : motif === 'retro-food-truck' || motif === 'retro-limo' || motif === 'retro-car' ? (
        <g>
          <rect x="22" y="27" width="76" height="22" rx="7" fill={accent} stroke="#18181b" strokeWidth="2.5" />
          <path d="M35 27l10-12h30l10 12z" fill="#fef08a" stroke="#18181b" strokeWidth="2.2" />
          <circle cx="38" cy="51" r="7.5" fill="#18181b" />
          <circle cx="38" cy="51" r="2.8" fill="#fde68a" />
          <circle cx="82" cy="51" r="7.5" fill="#18181b" />
          <circle cx="82" cy="51" r="2.8" fill="#fde68a" />
        </g>
      ) : motif === 'retro-skatepark' ? (
        <g>
          <path d="M18 48 Q60 64 102 48" fill="none" stroke="#18181b" strokeWidth="4" strokeLinecap="round" />
          <rect x="42" y="28" width="36" height="9" rx="4.5" fill={accent} stroke="#18181b" strokeWidth="2.4" />
          <circle cx="49" cy="40" r="4" fill="#fbbf24" stroke="#18181b" strokeWidth="1.8" />
          <circle cx="71" cy="40" r="4" fill="#fbbf24" stroke="#18181b" strokeWidth="1.8" />
        </g>
      ) : motif === 'retro-snowboard' ? (
        <g>
          <path d="M16 56 L62 18 L106 56" fill="#ffffff" stroke="#18181b" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="38" y="34" width="44" height="10" rx="5" transform="rotate(-14 60 39)" fill={accent} stroke="#18181b" strokeWidth="2.4" />
        </g>
      ) : motif === 'retro-soccer' ? (
        <g>
          <circle cx="60" cy="36" r="20" fill="#ffffff" stroke="#18181b" strokeWidth="2.6" />
          <polygon points="60,25 68,31 65,41 55,41 52,31" fill={accent} stroke="#18181b" strokeWidth="1.8" />
        </g>
      ) : motif === 'retro-stadium' || motif === 'retro-opera' || motif === 'retro-cinema' || motif === 'retro-stage' ? (
        <g>
          <path d="M22 49c0-21 76-21 76 0z" fill={accent} stroke="#18181b" strokeWidth="2.5" />
          <rect x="20" y="47" width="80" height="11" rx="2" fill="#fbbf24" stroke="#18181b" strokeWidth="2.2" />
          <path d="M36 47V34M60 47V30M84 47V34" stroke="#fef9e7" strokeWidth="2.4" />
          <circle cx="60" cy="20" r="6" fill="#fef08a" stroke="#18181b" strokeWidth="2" />
        </g>
      ) : motif === 'retro-diner' || motif === 'retro-candy' || motif === 'retro-icecream' || motif === 'retro-sauce' ? (
        <g>
          <path d="M44 40h32l-8 22H52z" fill="#fbbf24" stroke="#18181b" strokeWidth="2.4" />
          <circle cx="52" cy="31" r="10" fill={accent} stroke="#18181b" strokeWidth="2.2" />
          <circle cx="68" cy="31" r="10" fill="#f472b6" stroke="#18181b" strokeWidth="2.2" />
          <circle cx="60" cy="21" r="9" fill="#fef9e7" stroke="#18181b" strokeWidth="2.2" />
          <circle cx="60" cy="11" r="3" fill="#dc2626" stroke="#18181b" strokeWidth="1.5" />
        </g>
      ) : motif === 'retro-submarine-hotel' || motif === 'retro-island' || motif === 'retro-biodome' || motif === 'retro-hotel' ? (
        <g>
          <path d="M18 52c14-12 70-12 84 0z" fill="#fbbf24" stroke="#18181b" strokeWidth="2.4" />
          <rect x="44" y="22" width="32" height="24" rx="3" fill={accent} stroke="#18181b" strokeWidth="2.4" />
          <rect x="50" y="28" width="6" height="6" fill="#fef08a" />
          <rect x="64" y="28" width="6" height="6" fill="#fef08a" />
          <path d="M16 57q11-5 22 0t22 0 22 0 22 0" fill="none" stroke="#0284c7" strokeWidth="2.5" />
        </g>
      ) : motif === 'retro-cable-car' || motif === 'retro-plane' ? (
        <g>
          <path d="M10 18 L110 28" stroke="#18181b" strokeWidth="2.5" />
          <path d="M60 23 V32" stroke="#18181b" strokeWidth="2.4" />
          <rect x="38" y="32" width="44" height="24" rx="6" fill={accent} stroke="#18181b" strokeWidth="2.5" />
          <rect x="45" y="37" width="12" height="10" rx="2" fill="#fef08a" stroke="#18181b" strokeWidth="1.6" />
          <rect x="63" y="37" width="12" height="10" rx="2" fill="#fef08a" stroke="#18181b" strokeWidth="1.6" />
        </g>
      ) : motif === 'retro-robot' || motif === 'retro-arcade' || motif === 'retro-tv' || motif === 'retro-phone' ? (
        <g>
          <rect x="40" y="19" width="40" height="34" rx="6" fill={accent} stroke="#18181b" strokeWidth="2.5" />
          <rect x="47" y="25" width="26" height="14" rx="3" fill="#fef08a" stroke="#18181b" strokeWidth="2" />
          <circle cx="55" cy="32" r="2.5" fill="#18181b" />
          <circle cx="65" cy="32" r="2.5" fill="#18181b" />
          <path d="M60 19v-7" stroke="#18181b" strokeWidth="2.4" />
          <circle cx="60" cy="10" r="3.5" fill="#fbbf24" stroke="#18181b" strokeWidth="1.8" />
        </g>
      ) : motif === 'retro-sneaker' || motif === 'retro-dumbbell' ? (
        <g>
          <path d="M28 46h64v8H28z" fill="#ffffff" stroke="#18181b" strokeWidth="2.4" />
          <path d="M32 46V26l18 8 14-6 24 18z" fill={accent} stroke="#18181b" strokeWidth="2.4" strokeLinejoin="round" />
        </g>
      ) : motif === 'retro-vinyl' || motif === 'retro-books' || motif === 'retro-magazine' ? (
        <g>
          <circle cx="60" cy="36" r="22" fill="#18181b" />
          <circle cx="60" cy="36" r="15" fill="none" stroke="#52525b" strokeWidth="1.5" />
          <circle cx="60" cy="36" r="9" fill={accent} stroke="#fef08a" strokeWidth="2" />
          <circle cx="60" cy="36" r="2.8" fill="#fef9e7" />
        </g>
      ) : (
        /* retro-cloud & fallback */
        <g>
          <path
            d="M36 48h48a12 12 0 0 0 2-23.8A16 16 0 0 0 54 20a14 14 0 0 0-26 6A11 11 0 0 0 36 48z"
            fill="#ffffff"
            stroke="#18181b"
            strokeWidth="2.5"
          />
          <circle cx="60" cy="36" r="7" fill={accent} />
        </g>
      )}
    </svg>
  );
}

/**
 * Original Black, White, and one Red accent newsprint illustration for Biz News cards.
 */
export function BizNewsArt({
  cardId,
  motif,
}: {
  cardId: string;
  motif: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src={`/cards/${cardId}.png`}
        alt=""
        className="w-full h-full object-cover grayscale contrast-125"
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <svg viewBox="0 0 140 72" className="w-full h-full" aria-hidden="true">
      <rect width="140" height="72" fill="#ffffff" stroke="#18181b" strokeWidth="2" />
      {/* Halftone newspaper lines */}
      <path d="M8 14h24M8 20h18M108 14h24M114 20h18" stroke="#18181b" strokeWidth="2" opacity="0.35" />

      {motif.includes('crash') || motif.includes('slump') ? (
        <g>
          <path d="M22 58h96" stroke="#18181b" strokeWidth="2.4" />
          <path d="M26 22l28 14 18-10 38 28" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="114,56 102,56 112,44" fill="#dc2626" />
        </g>
      ) : motif.includes('antitrust') ? (
        <g>
          <rect x="44" y="20" width="32" height="16" rx="3" transform="rotate(-22 60 28)" fill="#18181b" />
          <path d="M68 32l24 22" stroke="#18181b" strokeWidth="5" strokeLinecap="round" />
          <rect x="34" y="52" width="46" height="8" rx="2" fill="#dc2626" stroke="#18181b" strokeWidth="2" />
        </g>
      ) : motif.includes('bubble') ? (
        <g>
          <circle cx="70" cy="36" r="20" fill="none" stroke="#18181b" strokeWidth="2.5" strokeDasharray="6 4" />
          <path d="M70 8v10M70 54v10M42 36h10M88 36h10M50 16l6 6M84 50l6 6M90 16l-6 6M56 50l-6 6" stroke="#dc2626" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      ) : motif.includes('demerger') ? (
        <g>
          <rect x="32" y="20" width="30" height="32" rx="4" fill="#18181b" />
          <rect x="78" y="20" width="30" height="32" rx="4" fill="#ffffff" stroke="#18181b" strokeWidth="2.5" />
          <path d="M70 12v48" stroke="#dc2626" strokeWidth="3" strokeDasharray="5 4" />
        </g>
      ) : motif.includes('liquidation') ? (
        <g>
          <rect x="34" y="20" width="72" height="32" rx="4" fill="none" stroke="#dc2626" strokeWidth="3.5" transform="rotate(-6 70 36)" />
          <text x="70" y="42" textAnchor="middle" fontSize="14" fontWeight="900" fill="#dc2626" transform="rotate(-6 70 36)">
            SOLD OUT
          </text>
        </g>
      ) : (
        /* global recession globe */
        <g>
          <circle cx="70" cy="36" r="22" fill="#ffffff" stroke="#18181b" strokeWidth="2.6" />
          <ellipse cx="70" cy="36" rx="10" ry="22" fill="none" stroke="#18181b" strokeWidth="2" />
          <path d="M48 36h44" stroke="#18181b" strokeWidth="2" />
          <path d="M50 22l40 28" stroke="#dc2626" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
