import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import type {
  CardCatalog,
  GameState,
  Industry,
  StartupPoolSlot,
} from '../../shared/types';
import { soundEngine } from '../utils/sound';
import { Card } from './Card';
import { INDUSTRY_META, IndustryIcon, RetroAvatar } from './RetroArt';

export interface ActiveStartupReveal {
  id: string;
  playerId: string;
  playerName: string;
  cardId: string;
  isLastCard: boolean;
}

export function StartupPickStage({
  game,
  myPlayerId,
  catalog,
  hoveredSlot,
  activeReveal,
  reducedMotion,
  onHoverSlot,
  onPickSlot,
  onPickClassic,
  onZoomCard,
}: {
  game: GameState;
  myPlayerId: string;
  catalog: CardCatalog;
  hoveredSlot: { playerId: string; slotIndex: number } | null;
  activeReveal: ActiveStartupReveal | null;
  reducedMotion: boolean;
  onHoverSlot: (slotIndex: number | null) => void;
  onPickSlot: (slotIndex: number) => void;
  onPickClassic: (cardId: string) => void;
  onZoomCard: (cardId: string) => void;
}) {
  const [shufflePhase, setShufflePhase] = useState<'deal' | 'shuffle' | 'ready'>(
    reducedMotion ? 'ready' : 'deal',
  );
  const [localTilt, setLocalTilt] = useState<{
    slot: number;
    rx: number;
    ry: number;
  } | null>(null);

  const picker = game.players[game.setupPickerIndex];
  const isMyPick = picker?.id === myPlayerId;
  const unpickedSlots = game.startupPool.filter((s) => !s.picked);
  const cardsLeft = unpickedSlots.length;

  useEffect(() => {
    if (reducedMotion || game.startupMode !== 'blind_pick') {
      setShufflePhase('ready');
      return;
    }
    setShufflePhase('deal');
    soundEngine.playShuffle();
    const t1 = setTimeout(() => setShufflePhase('shuffle'), 450);
    const t2 = setTimeout(() => setShufflePhase('ready'), 1150);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [game.gameId, game.startupMode, reducedMotion]);

  // Classic Face-Up fallback (optional host setting)
  if (game.startupMode === 'classic_face_up') {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div className="w-full max-w-3xl rounded-3xl bg-[#092117] gold-border p-5 sm:p-6 max-h-[90dvh] overflow-y-auto">
          <h2 className="font-display text-2xl gold-text text-center mb-1">
            CHOOSE YOUR FREE START-UP ASSET
          </h2>
          <p className="text-center text-sm text-emerald-200/80 mb-5">
            {isMyPick
              ? 'Pick 1 free Start-Up Asset ($5Z per matching Industry roll).'
              : `Waiting for ${picker?.name ?? 'player'} to choose…`}
          </p>

          <div className="flex flex-wrap justify-center gap-3">
            {game.availableStartupIds.map((id) => {
              const def = catalog.byAssetId[id];
              if (!def) return null;
              return (
                <div key={id} className="flex flex-col items-center gap-2">
                  <Card
                    variant="asset"
                    card={def}
                    size="md"
                    onClick={() => onZoomCard(id)}
                  />
                  {isMyPick && (
                    <button
                      type="button"
                      onClick={() => onPickClassic(id)}
                      className="w-full py-2 rounded-xl font-display text-xs tracking-wider btn-gloss-gold"
                    >
                      CHOOSE FREE
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    );
  }

  const revealedDef = activeReveal
    ? catalog.byAssetId[activeReveal.cardId]
    : null;
  const revealedIndustry: Industry | null = revealedDef?.industry ?? null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-4xl rounded-3xl board-surface p-5 sm:p-7 max-h-[92dvh] overflow-y-auto relative">
        {/* Header: Active Picker Spotlight + Timer + Remaining Counter */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-amber-400/25">
          <div className="flex items-center gap-3">
            {picker && (
              <motion.div
                animate={
                  reducedMotion
                    ? undefined
                    : { scale: [1, 1.07, 1] }
                }
                transition={{ duration: 1.6, repeat: Infinity }}
                className="p-0.5 rounded-full ring-2 ring-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.7)]"
              >
                <RetroAvatar avatar={picker.avatar} size={44} />
              </motion.div>
            )}
            <div>
              <div className="font-display text-lg sm:text-2xl gold-text">
                {isMyPick
                  ? 'YOUR START-UP PICK'
                  : `${picker?.name ?? 'Player'} IS PICKING`}
              </div>
              <div className="text-xs text-emerald-200/85 font-semibold">
                {isMyPick
                  ? 'Tap any face-down Start-Up card to flip and claim it.'
                  : `Watching ${picker?.name ?? 'player'} choose a mystery Start-Up…`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <motion.div
              key={cardsLeft}
              initial={reducedMotion ? undefined : { scale: 1.2 }}
              animate={{ scale: 1 }}
              className="px-3.5 py-1.5 rounded-full bg-amber-400/20 border border-amber-300/60 font-display text-xs text-amber-200"
            >
              {cardsLeft} {cardsLeft === 1 ? 'card' : 'cards'} left
            </motion.div>
          </div>
        </div>

        {/* Center Reveal Stage (shown when a card is picked & flips to everyone simultaneously) */}
        <AnimatePresence mode="wait">
          {activeReveal && revealedDef && revealedIndustry ? (
            <motion.div
              key={activeReveal.id}
              initial={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.72, rotateY: 180 }
              }
              animate={{ opacity: 1, scale: 1, rotateY: 0 }}
              exit={{ opacity: 0, scale: 0.65, y: 40 }}
              transition={{ type: 'spring', stiffness: 240, damping: 20 }}
              className="py-4 flex flex-col items-center justify-center text-center gap-3 relative"
            >
              {/* Industry Color Burst Glow */}
              <div
                className="pointer-events-none absolute w-72 h-72 rounded-full blur-3xl opacity-45"
                style={{
                  backgroundColor: INDUSTRY_META[revealedIndustry].color,
                }}
              />

              {activeReveal.isLastCard && (
                <div className="relative z-10 px-4 py-1 rounded-full bg-amber-400 text-emerald-950 font-display text-xs tracking-widest shadow-lg flex items-center gap-1.5">
                  <Sparkles size={14} /> LAST CARD REVEALED!
                </div>
              )}

              <div className="relative z-10">
                <Card variant="asset" card={revealedDef} size="lg" highlighted />
              </div>

              <div className="relative z-10 flex items-center gap-2 px-4 py-2 rounded-full bg-[#04110b]/95 border border-amber-300/60 text-sm font-bold text-amber-100">
                <IndustryIcon face={revealedIndustry} size={20} />
                <span>
                  {activeReveal.playerName} claimed{' '}
                  <span className="text-amber-300">{revealedDef.name}</span> ($
                  {revealedDef.value}Z)
                </span>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* N Face-Down Cards Pool (Shrinks & Re-centers as cards are picked) */}
        {game.phase === 'SETUP_STARTUP_CHOICE' && (
          <div className="flex flex-wrap justify-center gap-3 sm:gap-4 py-3 min-h-[210px] items-center">
            <AnimatePresence>
              {unpickedSlots.map((slot: StartupPoolSlot, visualIdx: number) => {
                const isRemoteHovered =
                  hoveredSlot !== null &&
                  hoveredSlot.slotIndex === slot.slotIndex;
                const canClick = isMyPick && shufflePhase === 'ready';
                const shuffleOffset =
                  shufflePhase === 'shuffle'
                    ? (visualIdx % 2 === 0 ? 1 : -1) * 26
                    : 0;

                return (
                  <motion.div
                    key={slot.slotIndex}
                    layout
                    initial={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: -50, scale: 0.7 }
                    }
                    animate={
                      reducedMotion
                        ? { opacity: 1 }
                        : {
                            opacity: 1,
                            x: shuffleOffset,
                            y: isRemoteHovered ? -10 : [0, -4, 0],
                            scale: isRemoteHovered ? 1.06 : 1,
                            rotateX:
                              localTilt?.slot === slot.slotIndex
                                ? localTilt.rx
                                : 0,
                            rotateY:
                              localTilt?.slot === slot.slotIndex
                                ? localTilt.ry
                                : 0,
                          }
                    }
                    exit={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.4, y: -30 }
                    }
                    transition={{
                      y:
                        shufflePhase === 'ready' && !isRemoteHovered
                          ? {
                              duration: 2.6,
                              repeat: Infinity,
                              delay: visualIdx * 0.18,
                            }
                          : { type: 'spring', stiffness: 320, damping: 24 },
                      layout: { type: 'spring', stiffness: 300, damping: 26 },
                    }}
                    onPointerMove={(e) => {
                      if (!canClick || e.pointerType !== 'mouse') return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const px = (e.clientX - rect.left) / rect.width - 0.5;
                      const py = (e.clientY - rect.top) / rect.height - 0.5;
                      setLocalTilt({
                        slot: slot.slotIndex,
                        rx: -py * 12,
                        ry: px * 14,
                      });
                    }}
                    onPointerEnter={() => {
                      if (canClick) onHoverSlot(slot.slotIndex);
                    }}
                    onPointerLeave={() => {
                      setLocalTilt(null);
                      if (canClick) onHoverSlot(null);
                    }}
                    style={{ transformStyle: 'preserve-3d' }}
                    className={`relative rounded-2xl transition-shadow ${
                      isRemoteHovered
                        ? 'ring-4 ring-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.85)]'
                        : 'shadow-[0_0_18px_rgba(251,191,36,0.22)]'
                    }`}
                  >
                    <Card
                      variant="back"
                      backType="startup"
                      size={unpickedSlots.length > 6 ? 'sm' : 'md'}
                      countLabel={`#${slot.slotIndex + 1}`}
                      onClick={() => canClick && onPickSlot(slot.slotIndex)}
                    />
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.div>
  );
}
