import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Clock,
  Coins,
  Crown,
  HelpCircle,
  History,
  Landmark,
  LogOut,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BASE_MAX_PLAYERS } from '../../shared/constants';
import { calculateIndustryBonus } from '../../shared/rules';
import type {
  AssetCardDefinition,
  AssetInstance,
  BizNewsCardDefinition,
  CardCatalog,
  GameAnimationEvent,
  GameConfigData,
  GameState,
  Industry,
  PlayerState,
  TransactionLogEntry,
} from '../../shared/types';
import { soundEngine } from '../utils/sound';
import {
  AmbientBackdrop,
  type BackgroundQuality,
} from './AmbientBackdrop';
import { Card } from './Card';
import {
  BizNewsModal,
  CardZoomModal,
  DeckPileView,
} from './CardComponents';
import { DiceStage } from './DiceStage';
import { GameOverModal } from './GameOverModal';
import { HowToPlayModal } from './HowToPlayModal';
import {
  AnimatedCash,
  Banknote,
  BanknoteFan,
  BankStackVisual,
  PlayerBreakdownModal,
} from './MoneyComponents';
import { INDUSTRY_META, IndustryIcon, RetroAvatar } from './RetroArt';
import {
  StartupPickStage,
  type ActiveStartupReveal,
} from './StartupPickStage';
import {
  StockAnimationStage,
  type StockShowcaseItem,
} from './StockAnimationStage';

interface FloatingDelta {
  id: string;
  playerId: string;
  amount: number;
}

interface StackedAsset {
  cardId: string;
  def: AssetCardDefinition;
  instances: AssetInstance[];
}

type SideDrawerTab = 'charts' | 'bank' | 'feed' | null;

export function GameBoardRoom({
  game,
  roomPlayerCount,
  myPlayerId,
  isHost,
  catalog,
  config,
  lastEvents,
  eventSeq,
  startupHover,
  reducedMotion,
  soundEnabled,
  bgQuality,
  onCycleBgQuality,
  onAutoDowngradeBg,
  onToggleReducedMotion,
  onToggleSound,
  onLeaveRoom,
  onHoverStartupSlot,
  onChooseStartupSlot,
  onChooseStartup,
  onRollInitial,
  onToggleKeepDie,
  onRerollNumberDice,
  onCollectNumberDice,
  onSubmitBizChoice,
  onBuyMarketAsset,
  onPassBuyTurn,
  onPlayAgain,
  onBackToLobby,
}: {
  game: GameState;
  roomPlayerCount: number;
  myPlayerId: string;
  isHost: boolean;
  catalog: CardCatalog;
  config: GameConfigData;
  lastEvents: GameAnimationEvent[];
  eventSeq: number;
  startupHover: { playerId: string; slotIndex: number } | null;
  reducedMotion: boolean;
  soundEnabled: boolean;
  bgQuality: BackgroundQuality;
  onCycleBgQuality: () => void;
  onAutoDowngradeBg: () => void;
  onToggleReducedMotion: () => void;
  onToggleSound: () => void;
  onLeaveRoom: () => void;
  onHoverStartupSlot: (slotIndex: number | null) => void;
  onChooseStartupSlot: (slotIndex: number) => void;
  onChooseStartup: (cardId: string) => void;
  onRollInitial: () => void;
  onToggleKeepDie: (index: number) => void;
  onRerollNumberDice: () => void;
  onCollectNumberDice: () => void;
  onSubmitBizChoice: (choiceId: string, selection: string) => void;
  onBuyMarketAsset: (slotIndex: number) => void;
  onPassBuyTurn: () => void;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}) {
  const [zoomedCard, setZoomedCard] = useState<AssetCardDefinition | null>(
    null,
  );
  const [inspectPlayer, setInspectPlayer] = useState<PlayerState | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<SideDrawerTab>(null);
  const [showGuide, setShowGuide] = useState(false);

  const [rollTriggerId, setRollTriggerId] = useState(0);
  const [rollingMask, setRollingMask] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
  const [highlightedIndustry, setHighlightedIndustry] =
    useState<Industry | null>(null);
  const [industryHeroBadge, setIndustryHeroBadge] = useState<Industry | null>(
    null,
  );
  const [departingStocks, setDepartingStocks] = useState<
    Array<{ instanceId: string; cardId: string; income: number }>
  >([]);
  const [stockQueue, setStockQueue] = useState<StockShowcaseItem[]>([]);
  const [startupRevealQueue, setStartupRevealQueue] = useState<
    ActiveStartupReveal[]
  >([]);
  const [reshufflingDeck, setReshufflingDeck] = useState<
    'ASSET' | 'BIZ_NEWS' | null
  >(null);
  const [reshuffleToast, setReshuffleToast] = useState<string | null>(null);
  const [paidComboLabel, setPaidComboLabel] = useState<string | null>(null);
  const [bizDeckShaking, setBizDeckShaking] = useState(false);
  const [activeBizModal, setActiveBizModal] = useState<{
    card: BizNewsCardDefinition;
    resolvedIndustry: Industry | null;
    summaryLines: string[];
  } | null>(null);
  const [redFlashPlayers, setRedFlashPlayers] = useState<Set<string>>(
    new Set(),
  );
  const [floatingDeltas, setFloatingDeltas] = useState<FloatingDelta[]>([]);
  const [flyingBillToast, setFlyingBillToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());

  const prevCashRef = useRef<Record<string, number>>({});
  const prevActiveIdRef = useRef<string | null>(null);

  const activePlayer = game.players[game.activePlayerIndex];
  const setupPicker = game.players[game.setupPickerIndex];
  const currentActor =
    game.phase === 'SETUP_STARTUP_CHOICE' ? setupPicker : activePlayer;
  const isMyTurn = currentActor?.id === myPlayerId;

  useEffect(() => {
    if (!game.turnDeadlineAt) return;
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [game.turnDeadlineAt]);

  // Chime when becoming my turn
  useEffect(() => {
    if (game.phase === 'GAME_OVER' || game.phase === 'SETUP_STARTUP_CHOICE') {
      prevActiveIdRef.current = null;
      return;
    }
    const nextId = activePlayer?.id ?? null;
    if (nextId && prevActiveIdRef.current && nextId !== prevActiveIdRef.current) {
      if (nextId === myPlayerId) {
        soundEngine.playTurnChime();
      }
    }
    prevActiveIdRef.current = nextId;
  }, [activePlayer?.id, game.phase, myPlayerId]);

  // Track cash changes for floating +$X / -$X labels
  useEffect(() => {
    const prev = prevCashRef.current;
    const added: FloatingDelta[] = [];
    for (const p of game.players) {
      const old = prev[p.id];
      if (typeof old === 'number' && old !== p.cash) {
        added.push({
          id: `${p.id}-${Date.now()}-${Math.random()}`,
          playerId: p.id,
          amount: p.cash - old,
        });
      }
      prev[p.id] = p.cash;
    }
    if (added.length > 0) {
      setFloatingDeltas((curr) => [...curr, ...added]);
      setTimeout(() => {
        const ids = new Set(added.map((a) => a.id));
        setFloatingDeltas((curr) => curr.filter((d) => !ids.has(d.id)));
      }, 1700);
    }
  }, [game.players]);

  // Advance Start-Up reveal queue cleanly
  useEffect(() => {
    if (startupRevealQueue.length === 0) return;
    const ms = startupRevealQueue[0].isLastCard ? 1450 : 1200;
    const timer = setTimeout(() => {
      setStartupRevealQueue((q) => q.slice(1));
    }, ms);
    return () => clearTimeout(timer);
  }, [startupRevealQueue]);

  // Process server animation events
  useEffect(() => {
    if (eventSeq === 0 || lastEvents.length === 0) return;

    const newReveals: ActiveStartupReveal[] = [];
    const newStocks: StockShowcaseItem[] = [];

    for (const ev of lastEvents) {
      if (ev.type === 'STARTUP_CHOSEN') {
        soundEngine.playCardFlip();
        soundEngine.playWhoosh();
        const pickerPlayer = game.players.find((p) => p.id === ev.playerId);
        newReveals.push({
          id: `${ev.instanceId}-${Date.now()}`,
          playerId: ev.playerId,
          playerName: pickerPlayer?.name ?? 'Player',
          cardId: ev.cardId,
          isLastCard: Boolean(ev.isLastCard),
        });
      } else if (ev.type === 'DICE_ROLLED') {
        soundEngine.playDiceRoll();
        setRollingMask(
          ev.isInitial
            ? [true, true, true, true, true, true]
            : [...ev.keptNumberDice.map((k) => !k), false],
        );
        setRollTriggerId((n) => n + 1);
      } else if (ev.type === 'INDUSTRY_PAYOUT') {
        // Big animated industry badge zooms in center + matching cards glow
        setIndustryHeroBadge(ev.rolledIndustry);
        setHighlightedIndustry(ev.rolledIndustry);

        const myPayout = ev.payouts.find((p) => p.playerId === myPlayerId);
        if (myPayout && myPayout.discardedStocks.length > 0) {
          setDepartingStocks(myPayout.discardedStocks);
          setTimeout(() => setDepartingStocks([]), 1150);
        }

        // Enqueue custom Stock Certificate animations in exact payout order (roller first, then clockwise)
        for (const payout of ev.payouts) {
          const owner = game.players.find((p) => p.id === payout.playerId);
          for (const st of payout.discardedStocks) {
            const def = catalog.byAssetId[st.cardId];
            if (def) {
              newStocks.push({
                id: `${st.instanceId}-${Date.now()}`,
                kind: 'PAYOUT_DISCARD',
                ownerName: owner?.name ?? 'Player',
                card: def,
                amount: st.income,
              });
            }
          }
        }

        if (ev.payouts.some((p) => p.paid > 0)) {
          soundEngine.playBillRustle();
          setFlyingBillToast(`${ev.rolledIndustry} Payout!`);
          setTimeout(() => setFlyingBillToast(null), 1300);
        }

        setTimeout(() => {
          setIndustryHeroBadge(null);
          setHighlightedIndustry(null);
        }, 2000);
      } else if (ev.type === 'DECK_RESHUFFLED') {
        soundEngine.playCardFlip();
        setReshufflingDeck(ev.deck);
        setReshuffleToast(
          ev.deck === 'BIZ_NEWS'
            ? 'Biz News deck reshuffled'
            : 'Asset deck reshuffled',
        );
        setTimeout(() => {
          setReshufflingDeck(null);
          setReshuffleToast(null);
        }, 1600);
      } else if (ev.type === 'BIZ_NEWS_TRIGGERED') {
        soundEngine.playBizNewsSting();
        setBizDeckShaking(true);
        setTimeout(() => setBizDeckShaking(false), 600);

        const affectedIds = new Set<string>([
          ...ev.penalties.map((p) => p.playerId),
          ...ev.discards.map((d) => d.playerId),
        ]);
        if (affectedIds.size > 0) {
          setRedFlashPlayers(affectedIds);
          setTimeout(() => setRedFlashPlayers(new Set()), 1800);
        }

        const lines: string[] = [];
        for (const pen of ev.penalties) {
          const pl = game.players.find((p) => p.id === pen.playerId);
          lines.push(
            `${pl?.name ?? 'Player'} paid $${pen.paid}Z${pen.paid < pen.owed ? ` (owed $${pen.owed}Z)` : ''}`,
          );
        }
        for (const disc of ev.discards) {
          const pl = game.players.find((p) => p.id === disc.playerId);
          const def = catalog.byAssetId[disc.cardId];
          lines.push(
            `${pl?.name ?? 'Player'} discarded ${def?.name ?? disc.cardId}`,
          );
        }
        if (lines.length === 0 && !ev.awaitingChoice) {
          lines.push('No players were affected.');
        }

        setActiveBizModal({
          card: ev.card,
          resolvedIndustry: ev.resolvedIndustry,
          summaryLines: lines,
        });
      } else if (ev.type === 'NUMBER_PAYOUT') {
        if (ev.paid > 0) {
          soundEngine.playCoinBurst();
          setPaidComboLabel(`+$${ev.paid}Z ${ev.evaluation.label}!`);
          setTimeout(() => setPaidComboLabel(null), 1800);
        }
      } else if (ev.type === 'ASSET_BOUGHT') {
        soundEngine.playCardFlip();
        soundEngine.playBillRustle();
        const def = catalog.byAssetId[ev.cardId];
        if (def && def.cardType === 'STOCK') {
          const buyer = game.players.find((p) => p.id === ev.playerId);
          newStocks.push({
            id: `buy-${ev.instanceId}-${Date.now()}`,
            kind: 'BUY_STAMP',
            ownerName: buyer?.name ?? 'Player',
            card: def,
            amount: ev.cost,
          });
        }
        setFlyingBillToast(`Bought for $${ev.cost}Z`);
        setTimeout(() => setFlyingBillToast(null), 1100);
      } else if (ev.type === 'GAME_ENDED') {
        soundEngine.playVictoryFanfare();
      }
    }

    if (newReveals.length > 0) {
      setStartupRevealQueue((q) => [...q, ...newReveals]);
    }
    if (newStocks.length > 0) {
      setStockQueue((q) => [...q, ...newStocks]);
    }
  }, [eventSeq, lastEvents, catalog.byAssetId, game.players, myPlayerId]);

  const handleReplayActivity = (entry: TransactionLogEntry) => {
    soundEngine.playCardFlip();
    if (entry.industry && entry.industry !== 'BizNews') {
      setHighlightedIndustry(entry.industry);
      setTimeout(() => setHighlightedIndustry(null), 1500);
    } else if (entry.cardId) {
      const def = catalog.byAssetId[entry.cardId];
      if (def) {
        setHighlightedIndustry(def.industry);
        setTimeout(() => setHighlightedIndustry(null), 1500);
      }
    }
    const targetId = entry.targetPlayerId ?? entry.actorPlayerId;
    if (
      targetId &&
      (entry.type === 'BIZ_NEWS_PENALTY' || entry.type === 'BIZ_NEWS_DISCARD')
    ) {
      setRedFlashPlayers(new Set([targetId]));
      setTimeout(() => setRedFlashPlayers(new Set()), 1500);
    }
  };

  const me = useMemo(
    () => game.players.find((p) => p.id === myPlayerId) ?? game.players[0],
    [game.players, myPlayerId],
  );
  const otherPlayers = useMemo(
    () => game.players.filter((p) => p.id !== me.id),
    [game.players, me.id],
  );

  // Stack duplicate cards in local player's tableau with x2/x3 badge
  const stackedMyAssets = useMemo<StackedAsset[]>(() => {
    const map = new Map<string, StackedAsset>();
    for (const inst of me.assets) {
      const def = catalog.byAssetId[inst.cardId];
      if (!def) continue;
      const existing = map.get(inst.cardId);
      if (existing) {
        existing.instances.push(inst);
      } else {
        map.set(inst.cardId, { cardId: inst.cardId, def, instances: [inst] });
      }
    }
    return Array.from(map.values());
  }, [me.assets, catalog.byAssetId]);

  const myPendingChoice =
    game.phase === 'BIZ_NEWS_CHOICE'
      ? game.pendingChoices.find((c) => c.playerId === myPlayerId) ?? null
      : null;

  const remainingSeconds =
    game.turnDeadlineAt !== null
      ? Math.max(0, Math.ceil((game.turnDeadlineAt - nowMs) / 1000))
      : null;

  const topGoldDiscard = game.goldTopDiscardCardId
    ? catalog.byAssetId[game.goldTopDiscardCardId] ?? null
    : null;
  const topBizDiscard = game.bizNewsTopDiscardId
    ? catalog.byBizNewsId[game.bizNewsTopDiscardId] ?? null
    : null;

  const isBuyStep = isMyTurn && game.phase === 'BUY_OR_PASS';
  const currentComboId = game.dice.lastEvaluation?.comboId ?? null;

  return (
    <div className="relative min-h-[100dvh] w-full flex flex-col justify-between pb-3">
      <AmbientBackdrop
        reducedMotion={reducedMotion}
        bgQuality={bgQuality}
        myTurnGlow={isMyTurn && game.phase !== 'GAME_OVER'}
        onAutoDowngrade={onAutoDowngradeBg}
      />

      {/* Top HUD — Clean Turn Banner + Collapsible Side Drawer Buttons */}
      <header className="sticky top-0 z-30 bg-[#05140d]/95 backdrop-blur-md border-b border-amber-400/35 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          {isMyTurn ? (
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-300 shadow-[0_0_12px_#fde047]" />
              <span className="font-display text-lg sm:text-2xl gold-text">
                YOUR TURN
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {currentActor && (
                <RetroAvatar avatar={currentActor.avatar} size={28} />
              )}
              <span className="font-retro font-bold text-sm sm:text-base text-amber-100">
                {currentActor?.name ?? 'Player'} is playing
              </span>
            </div>
          )}

          {game.players.length > BASE_MAX_PLAYERS && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400/20 text-amber-200 border border-amber-300/60">
              Custom scaling
            </span>
          )}

          {remainingSeconds !== null && (
            <span
              className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold border ${
                remainingSeconds <= 10
                  ? 'bg-red-950 text-red-200 border-red-400'
                  : 'bg-emerald-950 text-amber-200 border-amber-400/35'
              }`}
            >
              <Clock size={12} /> {remainingSeconds}s
            </span>
          )}
        </div>

        {/* Minimal Action / Drawer Buttons (Closed by Default) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setActiveDrawer((d) => (d === 'charts' ? null : 'charts'))
            }
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              activeDrawer === 'charts'
                ? 'bg-amber-400 text-emerald-950 border-amber-100'
                : 'bg-emerald-950/90 text-amber-200 border-amber-400/35 hover:bg-emerald-900'
            }`}
          >
            <BarChart3 size={14} /> Chart
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveDrawer((d) => (d === 'bank' ? null : 'bank'))
            }
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              activeDrawer === 'bank'
                ? 'bg-amber-400 text-emerald-950 border-amber-100'
                : 'bg-emerald-950/90 text-amber-200 border-amber-400/35 hover:bg-emerald-900'
            }`}
          >
            <Landmark size={14} /> Bank ({game.bankTotalBills})
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveDrawer((d) => (d === 'feed' ? null : 'feed'))
            }
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              activeDrawer === 'feed'
                ? 'bg-amber-400 text-emerald-950 border-amber-100'
                : 'bg-emerald-950/90 text-amber-200 border-amber-400/35 hover:bg-emerald-900'
            }`}
          >
            <History size={14} /> Feed
          </button>

          <button
            type="button"
            onClick={onCycleBgQuality}
            title="Background effects (High / Low / Off)"
            className="px-2 py-1.5 rounded-lg bg-emerald-950 border border-amber-400/35 text-amber-200 text-xs font-bold hover:bg-emerald-900 capitalize"
          >
            BG: {bgQuality}
          </button>

          <button
            type="button"
            onClick={() => setShowGuide(true)}
            title="How to Play"
            className="p-1.5 rounded-lg bg-emerald-950 border border-amber-400/35 text-amber-200 hover:bg-emerald-900"
          >
            <HelpCircle size={16} />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="p-1.5 rounded-lg bg-emerald-950 border border-amber-400/30 text-amber-200 hover:bg-emerald-900"
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          <button
            type="button"
            onClick={onLeaveRoom}
            title="Leave room"
            className="p-1.5 rounded-lg bg-red-950/70 border border-red-400/40 text-red-200 hover:bg-red-900"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Center Industry Badge Zoom + Bill / Coin Bursts */}
      <AnimatePresence>
        {industryHeroBadge && (
          <motion.div
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.25 }}
            transition={{ type: 'spring', stiffness: 280, damping: 20 }}
            className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center"
          >
            <div
              style={{
                borderColor: INDUSTRY_META[industryHeroBadge].color,
              }}
              className="px-8 py-5 rounded-3xl bg-[#04140d]/95 border-4 shadow-[0_0_50px_rgba(251,191,36,0.6)] flex flex-col items-center gap-2"
            >
              <IndustryIcon face={industryHeroBadge} size={64} />
              <span className="font-display text-2xl sm:text-3xl gold-text">
                {industryHeroBadge.toUpperCase()}!
              </span>
            </div>
          </motion.div>
        )}

        {flyingBillToast && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24 }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center gap-2 px-4 py-2 rounded-full bg-[#062216] border-2 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.6)]"
          >
            <Banknote denom={10} compact goldEdge />
            <Banknote denom={5} compact goldEdge />
            <span className="font-display text-xs text-amber-200">
              {flyingBillToast}
            </span>
          </motion.div>
        )}

        {reshuffleToast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none px-4 py-1.5 rounded-full bg-zinc-950/95 border border-amber-300 text-amber-200 font-display text-xs shadow-xl"
          >
            {reshuffleToast}
          </motion.div>
        )}

        {paidComboLabel && (
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1.06 }}
            exit={{ opacity: 0, scale: 0.85 }}
            className="fixed top-28 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-emerald-950 font-display text-sm shadow-[0_0_32px_rgba(251,191,36,0.85)]"
          >
            <Coins size={18} /> {paidComboLabel}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Other Players as Compact Gold-Ringed Seats (scrolls horizontally on mobile, wraps cleanly on desktop for 6-10 players) */}
      <section className="relative z-10 px-3 sm:px-5 pt-2.5">
        <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible gap-1.5 sm:gap-2 justify-start sm:justify-center pb-1">
          {otherPlayers.map((p) => {
            const isActive = currentActor?.id === p.id;
            const flashing = redFlashPlayers.has(p.id);
            const deltas = floatingDeltas.filter((d) => d.playerId === p.id);

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setInspectPlayer(p)}
                className={`relative shrink-0 flex items-center gap-2 rounded-2xl px-2.5 py-1.5 border transition ${
                  flashing
                    ? 'bg-red-950/90 border-red-400'
                    : isActive
                      ? 'bg-[#0d3523] border-amber-300 ring-2 ring-amber-300/60 shadow-[0_0_24px_rgba(251,191,36,0.45)]'
                      : 'bg-[#071b12]/90 border-amber-500/35 hover:border-amber-300/75'
                }`}
              >
                <AnimatePresence>
                  {deltas.map((d) => (
                    <motion.span
                      key={d.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: -18 }}
                      exit={{ opacity: 0, y: -30 }}
                      className={`absolute right-1 -top-2 px-2 py-0.5 rounded-full font-display text-xs shadow-lg pointer-events-none ${
                        d.amount > 0
                          ? 'bg-emerald-400 text-emerald-950'
                          : 'bg-red-500 text-white'
                      }`}
                    >
                      {d.amount > 0
                        ? `+$${d.amount}Z`
                        : `-$${Math.abs(d.amount)}Z`}
                    </motion.span>
                  ))}
                </AnimatePresence>

                <div
                  className={`rounded-full p-0.5 ${
                    isActive
                      ? 'ring-2 ring-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.75)]'
                      : 'ring-1 ring-amber-400/50'
                  }`}
                >
                  <RetroAvatar avatar={p.avatar} size={30} />
                </div>
                <div className="text-left">
                  <div className="text-xs font-bold text-amber-50 flex items-center gap-1">
                    {isActive && <Crown size={11} className="text-amber-300" />}
                    {p.name}
                  </div>
                  <div className="text-[10px] text-emerald-200/70">
                    {p.assets.length} {p.assets.length === 1 ? 'card' : 'cards'}
                    {!p.connected && (
                      <span className="ml-1 text-red-300">
                        {p.autoPlayed ? '· Auto' : '· Away'}
                      </span>
                    )}
                  </div>
                </div>
                <AnimatedCash
                  value={p.cash}
                  className="font-display text-base cash-embossed ml-0.5"
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Clean Center Board: Royal Gold Frame + Filigree Corners + Decks + THE MARKET */}
      <main className="relative z-10 px-3 sm:px-5 my-2.5 flex-1 flex items-center justify-center">
        <div className="relative w-full max-w-6xl rounded-3xl board-surface p-3.5 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center overflow-hidden">
          {/* 4 Ornate Filigree Gold Corner Flourishes */}
          <svg viewBox="0 0 40 40" className="pointer-events-none absolute top-1.5 left-1.5 w-7 h-7 opacity-80" aria-hidden="true">
            <path d="M2 30 C2 12 12 2 30 2 M6 18 C6 10 10 6 18 6" fill="none" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <svg viewBox="0 0 40 40" className="pointer-events-none absolute top-1.5 right-1.5 w-7 h-7 opacity-80 rotate-90" aria-hidden="true">
            <path d="M2 30 C2 12 12 2 30 2 M6 18 C6 10 10 6 18 6" fill="none" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <svg viewBox="0 0 40 40" className="pointer-events-none absolute bottom-1.5 left-1.5 w-7 h-7 opacity-80 -rotate-90" aria-hidden="true">
            <path d="M2 30 C2 12 12 2 30 2 M6 18 C6 10 10 6 18 6" fill="none" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <svg viewBox="0 0 40 40" className="pointer-events-none absolute bottom-1.5 right-1.5 w-7 h-7 opacity-80 rotate-180" aria-hidden="true">
            <path d="M2 30 C2 12 12 2 30 2 M6 18 C6 10 10 6 18 6" fill="none" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
          </svg>

          {/* Decks Column (Gold-Trimmed Inset) */}
          <div className="lg:col-span-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 justify-items-center royal-inset rounded-2xl p-3">
            <DeckPileView
              label="Asset Deck"
              count={game.goldDeckCount}
              variant="gold-deck"
              reshuffling={reshufflingDeck === 'ASSET'}
            />
            <DeckPileView
              label="Asset Discard"
              count={game.goldDiscardCount}
              variant="gold-discard"
              topCard={topGoldDiscard}
              onInspectTop={() =>
                topGoldDiscard && setZoomedCard(topGoldDiscard)
              }
            />
            <DeckPileView
              label="Biz News"
              count={game.bizNewsDeckCount}
              variant="biz-deck"
              shaking={bizDeckShaking}
              reshuffling={reshufflingDeck === 'BIZ_NEWS'}
            />
            <DeckPileView
              label="News Discard"
              count={game.bizNewsDiscardCount}
              variant="biz-discard"
              topCard={topBizDiscard}
            />
          </div>

          {/* THE MARKET (4 Face-Up Slots) */}
          <div className="lg:col-span-8 royal-inset rounded-2xl p-3.5">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-amber-400/30">
              <h2 className="font-display text-base sm:text-lg tracking-wider px-3 py-0.5 rounded-lg royal-banner-shimmer text-emerald-950 shadow">
                THE MARKET
              </h2>
              <span className="text-xs font-semibold text-amber-100/85">
                {isBuyStep
                  ? 'Tap a green card to buy'
                  : 'Tap any card to zoom'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 place-items-center">
              {game.market.map((slot, slotIdx) => {
                const def = slot ? catalog.byAssetId[slot.cardId] : null;
                if (!slot || !def) {
                  return (
                    <div
                      key={`empty-${slotIdx}`}
                      className="w-36 sm:w-40 h-44 rounded-2xl border-2 border-dashed border-amber-400/25 bg-black/30 flex flex-col items-center justify-center text-center p-2"
                    >
                      <span className="font-display text-xs text-amber-300/45">
                        SOLD OUT
                      </span>
                    </div>
                  );
                }

                const shortfall = Math.max(0, def.cost - me.cash);
                const buyState = !isBuyStep
                  ? 'INACTIVE'
                  : shortfall === 0
                    ? 'AFFORDABLE'
                    : 'TOO_EXPENSIVE';

                return (
                  <Card
                    key={slot.instanceId}
                    variant="asset"
                    card={def}
                    size="md"
                    highlighted={highlightedIndustry === def.industry}
                    buyState={buyState}
                    shortfallAmount={shortfall}
                    onClick={() => setZoomedCard(def)}
                    onBuy={
                      isBuyStep ? () => onBuyMarketAsset(slotIdx) : undefined
                    }
                  />
                );
              })}
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Area: My Cash & Stacked Tableau + Dice & Primary Button */}
      <section className="relative z-10 px-3 sm:px-5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-7 rounded-2xl bg-[#071c13]/95 gold-border p-3.5 relative">
          {/* My floating +/- cash labels */}
          <AnimatePresence>
            {floatingDeltas
              .filter((d) => d.playerId === me.id)
              .map((d) => (
                <motion.span
                  key={d.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: -22 }}
                  exit={{ opacity: 0, y: -36 }}
                  className={`absolute right-4 top-2 px-2.5 py-0.5 rounded-full font-display text-sm shadow-lg pointer-events-none z-20 ${
                    d.amount > 0
                      ? 'bg-emerald-400 text-emerald-950'
                      : 'bg-red-500 text-white'
                  }`}
                >
                  {d.amount > 0
                    ? `+$${d.amount}Z`
                    : `-$${Math.abs(d.amount)}Z`}
                </motion.span>
              ))}
          </AnimatePresence>

          <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
            <button
              type="button"
              onClick={() => setInspectPlayer(me)}
              className="flex items-center gap-3 text-left"
              title="Tap for bill breakdown"
            >
              <div className="rounded-full p-0.5 ring-2 ring-amber-300/80">
                <RetroAvatar avatar={me.avatar} size={40} />
              </div>
              <div>
                <div className="text-xs font-bold text-emerald-200/80">
                  {me.name} (You)
                </div>
                <AnimatedCash
                  value={me.cash}
                  className="font-display text-2xl sm:text-3xl cash-embossed leading-none"
                />
              </div>
              <div className="hidden sm:block ml-2 w-28">
                <BanknoteFan bills={me.bills} />
              </div>
            </button>

            <div className="text-xs font-bold text-amber-200/80">
              {me.assets.length} {me.assets.length === 1 ? 'Asset' : 'Assets'}
            </div>
          </div>

          {stackedMyAssets.length === 0 && departingStocks.length === 0 ? (
            <div className="h-32 rounded-xl bg-black/25 border border-dashed border-amber-400/25 flex items-center justify-center text-xs text-emerald-200/70">
              Choose your free Start-Up Asset to begin!
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-1.5 pt-2.5 snap-x">
              {stackedMyAssets.map((group) => {
                const matchIndustry =
                  highlightedIndustry === group.def.industry;
                return (
                  <div
                    key={group.cardId}
                    className="shrink-0 snap-start"
                  >
                    <Card
                      variant="asset"
                      card={group.def}
                      size="md"
                      inTableau
                      stackCount={group.instances.length}
                      highlighted={matchIndustry}
                      floatingPayout={
                        matchIndustry
                          ? group.def.income * group.instances.length
                          : null
                      }
                      flashingRed={redFlashPlayers.has(me.id)}
                      onClick={() => setZoomedCard(group.def)}
                    />
                  </div>
                );
              })}
              {departingStocks.map((st) => {
                const def = catalog.byAssetId[st.cardId];
                if (!def) return null;
                return (
                  <div key={st.instanceId} className="shrink-0 snap-start">
                    <Card
                      variant="asset"
                      card={def}
                      size="md"
                      highlighted
                      floatingPayout={st.income}
                      foldingDiscard
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 sticky bottom-2 z-20">
          <DiceStage
            dice={game.dice}
            phase={game.phase}
            isMyTurn={isMyTurn}
            activePlayerName={activePlayer?.name ?? ''}
            rollTriggerId={rollTriggerId}
            rollingMask={rollingMask}
            reducedMotion={reducedMotion}
            onRollInitial={onRollInitial}
            onToggleKeep={onToggleKeepDie}
            onReroll={onRerollNumberDice}
            onCollect={onCollectNumberDice}
            onPassBuy={onPassBuyTurn}
          />
        </div>
      </section>

      {/* Collapsible Side Drawer (Closed by Default: Chart, Bank, Feed) */}
      <AnimatePresence>
        {activeDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveDrawer(null)}
            className="fixed inset-0 z-50 bg-black/65 flex justify-end"
          >
            <motion.aside
              initial={{ x: 340 }}
              animate={{ x: 0 }}
              exit={{ x: 340 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm h-full bg-[#061810] border-l-2 border-amber-400/50 p-4 flex flex-col gap-3 overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-2 border-b border-amber-400/25">
                <h3 className="font-display text-sm text-amber-300">
                  {activeDrawer === 'charts'
                    ? 'PAYOUT & BONUS CHARTS'
                    : activeDrawer === 'bank'
                      ? 'THE BANK'
                      : 'ACTIVITY FEED'}
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveDrawer(null)}
                  className="p-1.5 rounded-lg bg-emerald-950 text-amber-200"
                >
                  <X size={16} />
                </button>
              </div>

              {activeDrawer === 'charts' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#04120c] border border-amber-400/35 p-3">
                    <h4 className="font-display text-xs text-amber-300 mb-2">
                      ROLL PAYOUTS (HIGHEST ONLY)
                    </h4>
                    <div className="space-y-1">
                      {config.rollPayouts.map((row) => (
                        <div
                          key={row.id}
                          className={`flex items-center justify-between px-2.5 py-1 rounded text-xs font-bold ${
                            currentComboId === row.id
                              ? 'bg-emerald-500/30 text-amber-200 border border-emerald-400/60'
                              : 'text-emerald-100/85'
                          }`}
                        >
                          <span>{row.label}</span>
                          <span className="text-amber-300">${row.payout}Z</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#04120c] border border-amber-400/35 p-3">
                    <h4 className="font-display text-xs text-amber-300 mb-2">
                      INDUSTRY BONUS
                    </h4>
                    <div className="grid grid-cols-2 gap-1.5">
                      {config.industryBonus.map((tier) => (
                        <div
                          key={tier.cards}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded bg-emerald-950/60 text-xs font-bold border border-emerald-800/40"
                        >
                          <span>{tier.cards} Cards</span>
                          <span className="text-amber-300">+${tier.bonus}Z</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeDrawer === 'bank' && (
                <BankStackVisual
                  bank={game.bank}
                  initialBank={game.initialBank}
                  initialTotal={game.bankInitialBills}
                />
              )}

              {activeDrawer === 'feed' && (
                <div className="space-y-1.5">
                  {[...game.recentLogs].reverse().map((log) => (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => handleReplayActivity(log)}
                      className="w-full text-left p-2.5 rounded-xl bg-[#04110b] hover:bg-emerald-950 border border-emerald-800/50 text-xs text-emerald-100 transition"
                    >
                      <div className="text-[10px] font-bold text-amber-300/80 mb-0.5">
                        #{log.seq} · {log.type.replace(/_/g, ' ')}
                      </div>
                      <div>{log.note}</div>
                    </button>
                  ))}
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Start-Up Asset Choice Overlay (Blind Pick or Classic Face-Up) */}
      <AnimatePresence>
        {(game.phase === 'SETUP_STARTUP_CHOICE' ||
          startupRevealQueue.length > 0) && (
          <StartupPickStage
            game={game}
            myPlayerId={myPlayerId}
            catalog={catalog}
            hoveredSlot={startupHover}
            activeReveal={startupRevealQueue[0] ?? null}
            reducedMotion={reducedMotion}
            onHoverSlot={onHoverStartupSlot}
            onPickSlot={onChooseStartupSlot}
            onPickClassic={onChooseStartup}
            onZoomCard={(id) => {
              const def = catalog.byAssetId[id];
              if (def) setZoomedCard(def);
            }}
          />
        )}
      </AnimatePresence>

      {/* Custom Data-Driven Stock Certificate Animations (Sequential Queue) */}
      <StockAnimationStage
        queue={stockQueue}
        reducedMotion={reducedMotion}
        onShiftQueue={() => setStockQueue((q) => q.slice(1))}
      />

      {/* Biz News Tie-Break Choice Modal */}
      <AnimatePresence>
        {myPendingChoice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="w-full max-w-md rounded-2xl bg-[#092117] gold-border p-5 text-center">
              <h3 className="font-display text-xl text-amber-300 mb-2">
                {myPendingChoice.kind === 'ANTITRUST_INDUSTRY_TIE'
                  ? 'ANTITRUST FINE — TIE BREAKER'
                  : 'DEMERGER — TIE BREAKER'}
              </h3>
              <p className="text-sm text-emerald-100 mb-4">
                {myPendingChoice.kind === 'ANTITRUST_INDUSTRY_TIE'
                  ? 'Choose which tied industry to pay the fine for:'
                  : `Choose which ${myPendingChoice.industry} Asset to discard:`}
              </p>

              <div className="flex flex-wrap justify-center gap-2.5">
                {myPendingChoice.kind === 'ANTITRUST_INDUSTRY_TIE'
                  ? myPendingChoice.options.map((ind) => (
                      <button
                        key={ind}
                        type="button"
                        onClick={() =>
                          onSubmitBizChoice(myPendingChoice.choiceId, ind)
                        }
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl btn-gloss-gold font-bold text-sm"
                      >
                        <IndustryIcon face={ind} size={20} /> {ind}
                      </button>
                    ))
                  : myPendingChoice.optionInstanceIds.map((instId) => {
                      const inst = me.assets.find(
                        (a) => a.instanceId === instId,
                      );
                      const def = inst ? catalog.byAssetId[inst.cardId] : null;
                      if (!def) return null;
                      return (
                        <button
                          key={instId}
                          type="button"
                          onClick={() =>
                            onSubmitBizChoice(myPendingChoice.choiceId, instId)
                          }
                          className="p-2 rounded-xl bg-red-950/70 border border-red-400 hover:bg-red-900"
                        >
                          <Card variant="asset" card={def} size="sm" />
                        </button>
                      );
                    })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <HowToPlayModal
        open={showGuide}
        reducedMotion={reducedMotion}
        onClose={() => setShowGuide(false)}
      />
      <CardZoomModal card={zoomedCard} onClose={() => setZoomedCard(null)} />
      <PlayerBreakdownModal
        player={inspectPlayer}
        catalog={catalog}
        onClose={() => setInspectPlayer(null)}
      />
      <BizNewsModal
        card={activeBizModal?.card ?? null}
        resolvedIndustry={activeBizModal?.resolvedIndustry ?? null}
        summaryLines={activeBizModal?.summaryLines ?? []}
        onClose={() => setActiveBizModal(null)}
      />

      {game.phase === 'GAME_OVER' && game.standings && (
        <GameOverModal
          standings={game.standings}
          endReason={game.endReason}
          isHost={isHost}
          canPlayAgain={roomPlayerCount >= 2}
          reducedMotion={reducedMotion}
          onPlayAgain={onPlayAgain}
          onBackToLobby={onBackToLobby}
          onLeaveRoom={onLeaveRoom}
        />
      )}
    </div>
  );
}
