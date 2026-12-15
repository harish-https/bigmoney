import React from 'react';

const DUST_MOTES = [
  { left: '8%', top: '18%', size: 4, delay: '0s', gold: true },
  { left: '19%', top: '72%', size: 3, delay: '1.2s', gold: false },
  { left: '31%', top: '26%', size: 5, delay: '2.1s', gold: true },
  { left: '44%', top: '82%', size: 3, delay: '0.6s', gold: true },
  { left: '58%', top: '14%', size: 4, delay: '3.0s', gold: false },
  { left: '71%', top: '65%', size: 5, delay: '1.8s', gold: true },
  { left: '84%', top: '24%', size: 3, delay: '2.6s', gold: false },
  { left: '92%', top: '78%', size: 4, delay: '0.9s', gold: true },
  { left: '14%', top: '46%', size: 3, delay: '3.8s', gold: true },
  { left: '66%', top: '42%', size: 3, delay: '4.4s', gold: false },
];

export function AmbientBackdrop({
  reducedMotion,
  myTurnGlow = false,
}: {
  reducedMotion: boolean;
  myTurnGlow?: boolean;
}) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Felt vignette & warm walnut table rim */}
      <div className="absolute inset-0 table-wood-trim" />

      {/* Screen-edge glow on active player's turn */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: myTurnGlow ? 1 : 0,
          boxShadow: 'inset 0 0 90px rgba(251, 191, 36, 0.34)',
        }}
      />

      {!reducedMotion && (
        <>
          {/* Faint 1950s game-show spotlight sweep */}
          <div
            className="animate-stage-sweep absolute -top-24 left-1/4 w-1/2 h-[140%] opacity-30"
            style={{
              background:
                'linear-gradient(180deg, rgba(254, 240, 138, 0.14) 0%, rgba(251, 191, 36, 0.04) 45%, transparent 80%)',
              filter: 'blur(26px)',
            }}
          />

          {/* Slow floating sparkles */}
          {DUST_MOTES.map((m, idx) => (
            <span
              key={idx}
              className="animate-sparkle absolute rounded-full"
              style={{
                left: m.left,
                top: m.top,
                width: `${m.size}px`,
                height: `${m.size}px`,
                animationDelay: m.delay,
                backgroundColor: m.gold ? '#fde047' : '#4ade80',
                boxShadow: m.gold
                  ? '0 0 10px rgba(253, 224, 71, 0.7)'
                  : '0 0 10px rgba(74, 222, 128, 0.65)',
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}
