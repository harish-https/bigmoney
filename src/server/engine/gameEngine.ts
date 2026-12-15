import { randomUUID } from 'node:crypto';
import {
  billTotalCash,
  billTotalCount,
  calculateIndustryBonus,
  emptyBills,
  evaluateNumberDice,
} from '../../shared/rules.js';
import type {
  AssetInstance,
  BillStack,
  BizNewsCardDefinition,
  CardCatalog,
  GameAnimationEvent,
  GameConfigData,
  GameSettings,
  GameState,
  Industry,
  IndustryDieFace,
  PendingChoice,
  PlayerState,
  TransactionLogEntry,
  WinnerStanding,
} from '../../shared/types.js';
import { payFromBank, payToBank } from './bank.js';
import {
  resolveBizNewsCard,
  resolvePendingBizNewsChoice,
} from './bizNews.js';
import { cryptoRng, shuffleArray, type Rng } from './rng.js';

export interface EngineActionResult {
  state: GameState;
  events: GameAnimationEvent[];
  newLogs: TransactionLogEntry[];
}

export interface ServerGameSession {
  state: GameState;
  goldDeck: AssetInstance[];
  goldDiscard: AssetInstance[];
  bizNewsDeck: BizNewsCardDefinition[];
  bizNewsDiscard: BizNewsCardDefinition[];
  logSeq: number;
  allLogs: TransactionLogEntry[];
  catalog: CardCatalog;
  config: GameConfigData;
  rng: Rng;
}

export interface InitPlayerInput {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  connected?: boolean;
}

function buildInitialBank(config: GameConfigData): BillStack {
  const bank: BillStack = { 10: 0, 5: 0, 1: 0 };
  for (const denom of config.bank.denominations) {
    bank[denom.value] = denom.initialCount;
  }
  return bank;
}

function appendLog(
  session: ServerGameSession,
  entry: Omit<TransactionLogEntry, 'id' | 'seq' | 'timestamp'>,
  newLogs: TransactionLogEntry[],
): void {
  session.logSeq += 1;
  const full: TransactionLogEntry = {
    ...entry,
    id: randomUUID(),
    seq: session.logSeq,
    timestamp: Date.now(),
  };
  session.allLogs.push(full);
  newLogs.push(full);
  session.state.recentLogs = session.allLogs.slice(-40);
}

function syncDerivedCounters(session: ServerGameSession): void {
  const { state } = session;
  for (const p of state.players) {
    p.cash = billTotalCash(p.bills);
  }
  state.bankTotalCash = billTotalCash(state.bank);
  state.bankTotalBills = billTotalCount(state.bank);
  state.goldDeckCount = session.goldDeck.length;
  state.goldDiscardCount = session.goldDiscard.length;
  state.goldTopDiscardCardId =
    session.goldDiscard.length > 0
      ? session.goldDiscard[session.goldDiscard.length - 1].cardId
      : null;
  state.bizNewsDeckCount = session.bizNewsDeck.length;
  state.bizNewsDiscardCount = session.bizNewsDiscard.length;
  state.bizNewsTopDiscardId =
    session.bizNewsDiscard.length > 0
      ? session.bizNewsDiscard[session.bizNewsDiscard.length - 1].id
      : null;
}

function drawFromGoldDeck(
  session: ServerGameSession,
  events: GameAnimationEvent[],
  newLogs: TransactionLogEntry[],
): { card: AssetInstance | null; reshuffled: boolean } {
  let reshuffled = false;
  if (session.goldDeck.length === 0 && session.goldDiscard.length > 0) {
    session.goldDeck = shuffleArray(session.goldDiscard, session.rng);
    session.goldDiscard = [];
    reshuffled = true;
    events.push({
      type: 'DECK_RESHUFFLED',
      deck: 'ASSET',
      cardCount: session.goldDeck.length,
    });
    appendLog(
      session,
      {
        type: 'DECK_RESHUFFLE',
        note: `Asset discard pile (${session.goldDeck.length} cards) reshuffled into Asset deck.`,
      },
      newLogs,
    );
  }
  const card = session.goldDeck.pop() ?? null;
  return { card, reshuffled };
}

function refillEmptyMarketSlotsFromDiscard(
  session: ServerGameSession,
  events: GameAnimationEvent[],
  newLogs: TransactionLogEntry[],
): void {
  if (session.goldDeck.length > 0 || session.goldDiscard.length === 0) return;
  for (let i = 0; i < session.state.market.length; i++) {
    if (session.state.market[i] === null) {
      const { card } = drawFromGoldDeck(session, events, newLogs);
      if (card) {
        session.state.market[i] = card;
      }
    }
  }
}

function drawBizNewsCard(
  session: ServerGameSession,
  events: GameAnimationEvent[],
  newLogs: TransactionLogEntry[],
  inPlayCardId?: string,
): BizNewsCardDefinition | null {
  if (session.bizNewsDeck.length === 0) {
    if (session.bizNewsDiscard.length > 0) {
      session.bizNewsDeck = shuffleArray(session.bizNewsDiscard, session.rng);
      session.bizNewsDiscard = [];
      events.push({
        type: 'DECK_RESHUFFLED',
        deck: 'BIZ_NEWS',
        cardCount: session.bizNewsDeck.length,
      });
      appendLog(
        session,
        {
          type: 'DECK_RESHUFFLE',
          note: `Biz News discard pile (${session.bizNewsDeck.length} cards) reshuffled into Biz News deck.`,
        },
        newLogs,
      );
    } else if (session.catalog.bizNewsCards.length > 0) {
      // Defensive fallback if both deck and discard are empty (e.g. a card is still in play)
      const candidates = session.catalog.bizNewsCards.filter(
        (c) => c.id !== inPlayCardId,
      );
      const pool =
        candidates.length > 0 ? candidates : session.catalog.bizNewsCards;
      session.bizNewsDeck = shuffleArray(pool, session.rng);
      events.push({
        type: 'DECK_RESHUFFLED',
        deck: 'BIZ_NEWS',
        cardCount: session.bizNewsDeck.length,
      });
      appendLog(
        session,
        {
          type: 'DECK_RESHUFFLE',
          note: `Biz News deck replenished (${session.bizNewsDeck.length} cards).`,
        },
        newLogs,
      );
    }
  }
  return session.bizNewsDeck.pop() ?? null;
}

function computeStandings(players: PlayerState[]): WinnerStanding[] {
  const sorted = [...players].sort((a, b) => {
    if (b.cash !== a.cash) return b.cash - a.cash;
    return a.seatIndex - b.seatIndex;
  });
  const topCash = sorted[0]?.cash ?? 0;
  let currentRank = 1;
  return sorted.map((p, idx) => {
    if (idx > 0 && p.cash < sorted[idx - 1].cash) {
      currentRank = idx + 1;
    }
    return {
      playerId: p.id,
      name: p.name,
      avatar: p.avatar,
      cash: p.cash,
      rank: currentRank,
      isWinner: p.cash === topCash,
      assetCount: p.assets.length,
    };
  });
}

function endGame(
  session: ServerGameSession,
  reason: 'BANK_EMPTY' | 'ASSET_CARDS_SOLD_OUT',
  events: GameAnimationEvent[],
  newLogs: TransactionLogEntry[],
): void {
  syncDerivedCounters(session);
  const standings = computeStandings(session.state.players);
  session.state.phase = 'GAME_OVER';
  session.state.endReason = reason;
  session.state.standings = standings;
  session.state.turnDeadlineAt = null;
  session.state.pendingChoices = [];

  const winners = standings
    .filter((s) => s.isWinner)
    .map((s) => `${s.name} ($${s.cash}Z)`)
    .join(' & ');

  appendLog(
    session,
    {
      type: 'GAME_END',
      note:
        reason === 'BANK_EMPTY'
          ? `Bank ran out of bills! Game Over. Winner: ${winners}`
          : `All Asset cards sold out (Custom rule)! Game Over. Winner: ${winners}`,
    },
    newLogs,
  );
  events.push({ type: 'GAME_ENDED', reason, standings });
}

function refreshTurnDeadline(session: ServerGameSession): void {
  const sec = session.state.settings.turnTimerSeconds;
  if (sec && sec > 0 && session.state.phase !== 'GAME_OVER') {
    session.state.turnDeadlineAt = Date.now() + sec * 1000;
  } else {
    session.state.turnDeadlineAt = null;
  }
}

export function createGameSession(params: {
  gameId?: string;
  roomCode: string;
  players: InitPlayerInput[];
  settings: GameSettings;
  catalog: CardCatalog;
  config: GameConfigData;
  rng?: Rng;
}): { session: ServerGameSession; result: EngineActionResult } {
  const { roomCode, players, settings, catalog, config } = params;
  const rng = params.rng ?? cryptoRng;

  if (players.length < config.meta.minPlayers || players.length > config.meta.maxPlayers) {
    throw new Error(
      `Big Money requires ${config.meta.minPlayers}-${config.meta.maxPlayers} players.`,
    );
  }

  const orderedPlayers = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const playerStates: PlayerState[] = orderedPlayers.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    seatIndex: idx,
    cash: 0,
    bills: emptyBills(),
    assets: [],
    connected: p.connected ?? true,
    autoPlayed: false,
    disconnectedAt: null,
  }));

  let startIndex = 0;
  if (settings.startingPlayerId) {
    const found = playerStates.findIndex(
      (p) => p.id === settings.startingPlayerId,
    );
    startIndex = found >= 0 ? found : 0;
  } else {
    startIndex = rng.nextInt(0, playerStates.length - 1);
  }

  // Build gold deck (with optional "Duplicates allowed" house rule to fill the deck)
  const goldInstances: AssetInstance[] = [];
  for (const def of catalog.goldAssets) {
    const qty = Math.max(1, def.quantity ?? 1);
    for (let i = 0; i < qty; i++) {
      goldInstances.push({
        instanceId: randomUUID(),
        cardId: def.id,
      });
    }
  }
  if (settings.duplicatesAllowed && catalog.goldAssets.length > 0) {
    const targetCount = Math.max(
      goldInstances.length,
      config.components.goldDeckDuplicateTarget ?? 40,
    );
    let extraIdx = 0;
    while (goldInstances.length < targetCount) {
      const def = catalog.goldAssets[extraIdx % catalog.goldAssets.length];
      goldInstances.push({
        instanceId: randomUUID(),
        cardId: def.id,
      });
      extraIdx += 1;
    }
  }
  const shuffledGold = shuffleArray(goldInstances, rng);

  // Deal 4 Market slots
  const market: Array<AssetInstance | null> = [null, null, null, null];
  for (let i = 0; i < 4; i++) {
    market[i] = shuffledGold.pop() ?? null;
  }

  // Build Biz News deck
  const bizInstances: BizNewsCardDefinition[] = [];
  for (const bn of catalog.bizNewsCards) {
    const qty = Math.max(1, bn.quantity ?? 1);
    for (let i = 0; i < qty; i++) {
      bizInstances.push(bn);
    }
  }
  const shuffledBiz = shuffleArray(bizInstances, rng);

  const bank = buildInitialBank(config);
  const gameId = params.gameId ?? randomUUID();

  const state: GameState = {
    gameId,
    roomCode,
    turnNumber: 0,
    phase: 'SETUP_STARTUP_CHOICE',
    activePlayerIndex: startIndex,
    setupPickerIndex: startIndex,
    players: playerStates,
    availableStartupIds: catalog.startupAssets.map((s) => s.id),
    market,
    goldDeckCount: shuffledGold.length,
    goldDiscardCount: 0,
    goldTopDiscardCardId: null,
    bizNewsDeckCount: shuffledBiz.length,
    bizNewsDiscardCount: 0,
    bizNewsTopDiscardId: null,
    lastBizNewsCard: null,
    bank,
    bankTotalCash: billTotalCash(bank),
    bankTotalBills: billTotalCount(bank),
    dice: {
      numberDice: [1, 2, 3, 4, 5],
      keptNumberDice: [false, false, false, false, false],
      industryDie: null,
      rollsUsed: 0,
      lastEvaluation: null,
    },
    pendingChoices: [],
    settings: { ...settings },
    turnDeadlineAt: null,
    endReason: null,
    standings: null,
    recentLogs: [],
  };

  const session: ServerGameSession = {
    state,
    goldDeck: shuffledGold,
    goldDiscard: [],
    bizNewsDeck: shuffledBiz,
    bizNewsDiscard: [],
    logSeq: 0,
    allLogs: [],
    catalog,
    config,
    rng,
  };

  refreshTurnDeadline(session);
  syncDerivedCounters(session);

  const newLogs: TransactionLogEntry[] = [];
  appendLog(
    session,
    {
      type: 'GAME_START',
      actorPlayerId: playerStates[startIndex].id,
      note: `Game started with ${playerStates.length} players. Starting player: ${playerStates[startIndex].name}. Each player chooses 1 free Start-Up Asset.`,
    },
    newLogs,
  );

  const events: GameAnimationEvent[] = [{ type: 'SETUP_DEALT' }];
  return {
    session,
    result: {
      state: structuredClone(session.state),
      events,
      newLogs,
    },
  };
}

export function chooseStartupAsset(
  session: ServerGameSession,
  playerId: string,
  cardId: string,
): EngineActionResult {
  const { state, catalog } = session;
  if (state.phase !== 'SETUP_STARTUP_CHOICE') {
    throw new Error('Game is not in Start-Up Asset selection phase.');
  }
  const picker = state.players[state.setupPickerIndex];
  if (!picker || picker.id !== playerId) {
    throw new Error('It is not your turn to choose a Start-Up Asset.');
  }
  const availIdx = state.availableStartupIds.indexOf(cardId);
  if (availIdx === -1) {
    throw new Error('That Start-Up Asset is no longer available.');
  }
  const def = catalog.byAssetId[cardId];
  if (!def || def.cardType !== 'STARTUP') {
    throw new Error('Invalid Start-Up Asset.');
  }

  state.availableStartupIds.splice(availIdx, 1);
  const instanceId = randomUUID();
  picker.assets.push({ instanceId, cardId });

  const newLogs: TransactionLogEntry[] = [];
  const events: GameAnimationEvent[] = [
    { type: 'STARTUP_CHOSEN', playerId, cardId, instanceId },
  ];

  appendLog(
    session,
    {
      type: 'STARTUP_PICK',
      actorPlayerId: playerId,
      cardId,
      cardInstanceId: instanceId,
      note: `${picker.name} chose Start-Up Asset: ${def.name} (${def.industry}).`,
    },
    newLogs,
  );

  const allPicked = state.players.every((p) => p.assets.length >= 1);
  if (allPicked) {
    // Unchosen Start-Ups are removed per rulebook.
    state.availableStartupIds = [];
    state.phase = 'TURN_START';
    state.turnNumber = 1;
    state.setupPickerIndex = state.activePlayerIndex;
  } else {
    state.setupPickerIndex = (state.setupPickerIndex + 1) % state.players.length;
  }

  refreshTurnDeadline(session);
  syncDerivedCounters(session);

  return {
    state: structuredClone(state),
    events,
    newLogs,
  };
}

function getActivePlayer(session: ServerGameSession): PlayerState {
  return session.state.players[session.state.activePlayerIndex];
}

export function rollInitialDice(
  session: ServerGameSession,
  playerId: string,
): EngineActionResult {
  const { state, config, catalog, rng } = session;
  if (state.phase !== 'TURN_START') {
    throw new Error('Cannot roll all 6 dice right now.');
  }
  const active = getActivePlayer(session);
  if (active.id !== playerId) {
    throw new Error('Only the active player can roll the dice.');
  }

  const events: GameAnimationEvent[] = [];
  const newLogs: TransactionLogEntry[] = [];

  const numberDice: [number, number, number, number, number] = [
    rng.nextInt(1, 6),
    rng.nextInt(1, 6),
    rng.nextInt(1, 6),
    rng.nextInt(1, 6),
    rng.nextInt(1, 6),
  ];
  const industryDie: IndustryDieFace =
    config.industryDieFaces[rng.nextInt(0, config.industryDieFaces.length - 1)];
  const evaluation = evaluateNumberDice(numberDice);

  state.dice = {
    numberDice,
    keptNumberDice: [false, false, false, false, false],
    industryDie,
    rollsUsed: 1,
    lastEvaluation: evaluation,
  };

  appendLog(
    session,
    {
      type: 'DICE_ROLL',
      actorPlayerId: active.id,
      industry: industryDie,
      note: `${active.name} rolled [${numberDice.join(', ')}] + Industry: ${industryDie}.`,
    },
    newLogs,
  );

  events.push({
    type: 'DICE_ROLLED',
    playerId: active.id,
    isInitial: true,
    numberDice: [...numberDice],
    keptNumberDice: [...state.dice.keptNumberDice],
    industryDie,
    rollsUsed: 1,
    evaluation,
  });

  // Step 2: Resolve Industry Die immediately
  if (industryDie !== 'BizNews') {
    const payouts: Extract<
      GameAnimationEvent,
      { type: 'INDUSTRY_PAYOUT' }
    >['payouts'] = [];
    let endedByBank = false;

    for (let offset = 0; offset < state.players.length; offset++) {
      const p =
        state.players[(state.activePlayerIndex + offset) % state.players.length];
      const matching = p.assets.filter(
        (inst) => catalog.byAssetId[inst.cardId]?.industry === industryDie,
      );
      if (matching.length === 0) continue;

      let baseIncome = 0;
      const stocksToDiscard: AssetInstance[] = [];
      for (const inst of matching) {
        const def = catalog.byAssetId[inst.cardId];
        if (!def) continue;
        baseIncome += def.income;
        if (def.cardType === 'STOCK' && def.discardOnPayout) {
          stocksToDiscard.push(inst);
        }
      }

      const bonus = calculateIndustryBonus(matching.length);
      const requested = baseIncome + bonus;

      const otherBills = state.players
        .filter((other) => other.id !== p.id)
        .map((other) => other.bills);
      const payRes = payFromBank(state.bank, p.bills, otherBills, requested);
      p.cash = billTotalCash(p.bills);

      // Discard paid Stock Certificates (Properties and Start-Ups stay)
      const discardedStockIds: string[] = [];
      const discardedStocks: Array<{ instanceId: string; cardId: string; income: number }> = [];
      for (const stock of stocksToDiscard) {
        const idx = p.assets.findIndex((a) => a.instanceId === stock.instanceId);
        if (idx !== -1) {
          p.assets.splice(idx, 1);
          session.goldDiscard.push(stock);
          discardedStockIds.push(stock.instanceId);
          discardedStocks.push({
            instanceId: stock.instanceId,
            cardId: stock.cardId,
            income: catalog.byAssetId[stock.cardId]?.income ?? 0,
          });
          appendLog(
            session,
            {
              type: 'STOCK_DISCARD',
              targetPlayerId: p.id,
              cardId: stock.cardId,
              cardInstanceId: stock.instanceId,
              note: `${p.name}'s Stock Certificate (${catalog.byAssetId[stock.cardId]?.name ?? stock.cardId}) paid out and was discarded.`,
            },
            newLogs,
          );
        }
      }

      if (discardedStockIds.length > 0) {
        refillEmptyMarketSlotsFromDiscard(session, events, newLogs);
      }

      appendLog(
        session,
        {
          type: 'INDUSTRY_PAYOUT',
          actorPlayerId: active.id,
          targetPlayerId: p.id,
          industry: industryDie,
          amount: payRes.paid,
          billsDelta: payRes.netBillsToReceiver,
          note: `${p.name} collected $${payRes.paid}Z for ${matching.length} ${industryDie} Asset(s)${bonus > 0 ? ` (includes $${bonus}Z Industry Bonus)` : ''}${payRes.paid < requested ? ` [capped by Bank]` : ''}.`,
        },
        newLogs,
      );

      payouts.push({
        playerId: p.id,
        requested,
        paid: payRes.paid,
        bills: payRes.netBillsToReceiver,
        assetCount: matching.length,
        bonus,
        discardedStockIds,
        discardedStocks,
        bankRanOut: payRes.bankRanOut,
      });

      if (payRes.bankRanOut) {
        endedByBank = true;
        break;
      }
    }

    events.push({
      type: 'INDUSTRY_PAYOUT',
      rolledIndustry: industryDie,
      payouts,
    });

    if (endedByBank) {
      endGame(session, 'BANK_EMPTY', events, newLogs);
      return {
        state: structuredClone(state),
        events,
        newLogs,
      };
    }

    state.phase = 'NUMBER_REROLLS';
  } else {
    // Piggy bank -> draw and resolve Biz News card
    const card = drawBizNewsCard(
      session,
      events,
      newLogs,
      state.lastBizNewsCard?.id,
    );
    if (card) {
      const res = resolveBizNewsCard({
        card,
        players: state.players,
        rollerIndex: state.activePlayerIndex,
        bank: state.bank,
        goldDiscard: session.goldDiscard,
        catalog,
        config,
        rng,
      });
      session.bizNewsDiscard.push(card);
      state.lastBizNewsCard = card;

      if (res.discards.length > 0) {
        refillEmptyMarketSlotsFromDiscard(session, events, newLogs);
      }

      appendLog(
        session,
        {
          type: 'BIZ_NEWS_DRAW',
          actorPlayerId: active.id,
          note: `Biz News drawn: ${card.title}${res.resolvedIndustry ? ` (rolled ${res.resolvedIndustry})` : ''}.`,
        },
        newLogs,
      );

      for (const pen of res.penalties) {
        const target = state.players.find((p) => p.id === pen.playerId);
        appendLog(
          session,
          {
            type: 'BIZ_NEWS_PENALTY',
            targetPlayerId: pen.playerId,
            amount: pen.paid,
            billsDelta: pen.bills,
            note: `${target?.name ?? pen.playerId} paid $${pen.paid}Z to Bank for ${card.title}${pen.paid < pen.owed ? ` (owed $${pen.owed}Z)` : ''}.`,
          },
          newLogs,
        );
      }

      for (const disc of res.discards) {
        const target = state.players.find((p) => p.id === disc.playerId);
        appendLog(
          session,
          {
            type: 'BIZ_NEWS_DISCARD',
            targetPlayerId: disc.playerId,
            cardId: disc.cardId,
            cardInstanceId: disc.instanceId,
            note: `${target?.name ?? disc.playerId} discarded ${catalog.byAssetId[disc.cardId]?.name ?? disc.cardId} (${card.title}).`,
          },
          newLogs,
        );
      }

      events.push({
        type: 'BIZ_NEWS_TRIGGERED',
        card,
        rolledDieSequence: res.rolledDieSequence,
        resolvedIndustry: res.resolvedIndustry,
        penalties: res.penalties.map(({ playerId: pid, owed, paid, bills }) => ({
          playerId: pid,
          owed,
          paid,
          bills,
        })),
        discards: res.discards,
        awaitingChoice: res.pendingChoices.length > 0,
      });

      if (res.pendingChoices.length > 0) {
        state.pendingChoices = res.pendingChoices;
        state.phase = 'BIZ_NEWS_CHOICE';
      } else {
        state.phase = 'NUMBER_REROLLS';
      }
    } else {
      state.phase = 'NUMBER_REROLLS';
    }
  }

  refreshTurnDeadline(session);
  syncDerivedCounters(session);

  return {
    state: structuredClone(state),
    events,
    newLogs,
  };
}

export function submitPendingChoice(
  session: ServerGameSession,
  playerId: string,
  choiceId: string,
  selection: string,
): EngineActionResult {
  const { state, catalog, config } = session;
  if (state.phase !== 'BIZ_NEWS_CHOICE') {
    throw new Error('No Biz News choice is pending.');
  }
  const idx = state.pendingChoices.findIndex((c) => c.choiceId === choiceId);
  if (idx === -1) {
    throw new Error('Pending choice not found.');
  }
  const choice = state.pendingChoices[idx];
  if (choice.playerId !== playerId) {
    throw new Error('This choice belongs to another player.');
  }

  const outcome = resolvePendingBizNewsChoice({
    choice,
    selection,
    players: state.players,
    bank: state.bank,
    goldDiscard: session.goldDiscard,
    catalog,
    config,
  });

  state.pendingChoices.splice(idx, 1);

  const newLogs: TransactionLogEntry[] = [];
  const events: GameAnimationEvent[] = [];
  const actor = state.players.find((p) => p.id === playerId);

  if (outcome.penalty) {
    appendLog(
      session,
      {
        type: 'BIZ_NEWS_PENALTY',
        targetPlayerId: playerId,
        amount: outcome.penalty.paid,
        billsDelta: outcome.penalty.bills,
        note: `${actor?.name ?? playerId} chose ${selection} and paid $${outcome.penalty.paid}Z to Bank.`,
      },
      newLogs,
    );
  }
  if (outcome.discard) {
    refillEmptyMarketSlotsFromDiscard(session, events, newLogs);
    appendLog(
      session,
      {
        type: 'BIZ_NEWS_DISCARD',
        targetPlayerId: playerId,
        cardId: outcome.discard.cardId,
        cardInstanceId: outcome.discard.instanceId,
        note: `${actor?.name ?? playerId} chose to discard ${catalog.byAssetId[outcome.discard.cardId]?.name ?? outcome.discard.cardId}.`,
      },
      newLogs,
    );
  }

  if (state.pendingChoices.length === 0) {
    state.phase = 'NUMBER_REROLLS';
  }

  refreshTurnDeadline(session);
  syncDerivedCounters(session);

  return {
    state: structuredClone(state),
    events,
    newLogs,
  };
}

export function toggleKeepDie(
  session: ServerGameSession,
  playerId: string,
  dieIndex: number,
): EngineActionResult {
  const { state } = session;
  if (state.phase !== 'NUMBER_REROLLS') {
    throw new Error('Can only keep or release Number Dice during reroll phase.');
  }
  const active = getActivePlayer(session);
  if (active.id !== playerId) {
    throw new Error('Only the active player can toggle dice.');
  }
  if (!Number.isInteger(dieIndex) || dieIndex < 0 || dieIndex > 4) {
    throw new Error('Invalid Number Die index (Industry Die cannot be kept or rerolled).');
  }

  state.dice.keptNumberDice[dieIndex] = !state.dice.keptNumberDice[dieIndex];

  return {
    state: structuredClone(state),
    events: [],
    newLogs: [],
  };
}

function finalizeNumberDicePayout(
  session: ServerGameSession,
  events: GameAnimationEvent[],
  newLogs: TransactionLogEntry[],
): void {
  const { state } = session;
  const active = getActivePlayer(session);
  const evaluation = evaluateNumberDice(state.dice.numberDice);
  state.dice.lastEvaluation = evaluation;

  if (evaluation.payout > 0) {
    const otherBills = state.players
      .filter((p) => p.id !== active.id)
      .map((p) => p.bills);
    const payRes = payFromBank(
      state.bank,
      active.bills,
      otherBills,
      evaluation.payout,
    );
    active.cash = billTotalCash(active.bills);

    appendLog(
      session,
      {
        type: 'NUMBER_PAYOUT',
        actorPlayerId: active.id,
        targetPlayerId: active.id,
        amount: payRes.paid,
        billsDelta: payRes.netBillsToReceiver,
        note: `${active.name} scored ${evaluation.label} and collected $${payRes.paid}Z${payRes.paid < evaluation.payout ? ' [capped by Bank]' : ''}.`,
      },
      newLogs,
    );

    events.push({
      type: 'NUMBER_PAYOUT',
      playerId: active.id,
      evaluation,
      paid: payRes.paid,
      bills: payRes.netBillsToReceiver,
      bankRanOut: payRes.bankRanOut,
    });

    if (payRes.bankRanOut) {
      endGame(session, 'BANK_EMPTY', events, newLogs);
      return;
    }
  } else {
    appendLog(
      session,
      {
        type: 'NUMBER_PAYOUT',
        actorPlayerId: active.id,
        amount: 0,
        note: `${active.name} rolled no scoring combination ($0Z).`,
      },
      newLogs,
    );
    events.push({
      type: 'NUMBER_PAYOUT',
      playerId: active.id,
      evaluation,
      paid: 0,
      bills: emptyBills(),
      bankRanOut: false,
    });
  }

  state.phase = 'BUY_OR_PASS';
  refreshTurnDeadline(session);
}

export function rerollNumberDice(
  session: ServerGameSession,
  playerId: string,
): EngineActionResult {
  const { state, config, rng } = session;
  if (state.phase !== 'NUMBER_REROLLS') {
    throw new Error('Not in Number Dice reroll phase.');
  }
  const active = getActivePlayer(session);
  if (active.id !== playerId) {
    throw new Error('Only the active player can reroll.');
  }
  if (state.dice.rollsUsed >= config.turnRules.maxNumberRolls) {
    throw new Error('No rerolls remaining (max 3 rolls total).');
  }

  const nextDice: [number, number, number, number, number] = [
    ...state.dice.numberDice,
  ];
  let anyUnkept = false;
  for (let i = 0; i < 5; i++) {
    if (!state.dice.keptNumberDice[i]) {
      nextDice[i] = rng.nextInt(1, 6);
      anyUnkept = true;
    }
  }
  if (!anyUnkept) {
    throw new Error('Unkeep at least one Number Die to reroll, or click Collect.');
  }

  state.dice.numberDice = nextDice;
  state.dice.rollsUsed += 1;
  const evaluation = evaluateNumberDice(nextDice);
  state.dice.lastEvaluation = evaluation;

  const events: GameAnimationEvent[] = [];
  const newLogs: TransactionLogEntry[] = [];

  appendLog(
    session,
    {
      type: 'DICE_ROLL',
      actorPlayerId: active.id,
      note: `${active.name} rerolled (Roll ${state.dice.rollsUsed}/3): [${nextDice.join(', ')}] (${evaluation.label}).`,
    },
    newLogs,
  );

  events.push({
    type: 'DICE_ROLLED',
    playerId: active.id,
    isInitial: false,
    numberDice: [...nextDice],
    keptNumberDice: [...state.dice.keptNumberDice],
    industryDie: state.dice.industryDie!,
    rollsUsed: state.dice.rollsUsed,
    evaluation,
  });

  // Must stop after the second reroll (3rd roll total)
  if (state.dice.rollsUsed >= config.turnRules.maxNumberRolls) {
    finalizeNumberDicePayout(session, events, newLogs);
  } else {
    refreshTurnDeadline(session);
  }

  syncDerivedCounters(session);

  return {
    state: structuredClone(state),
    events,
    newLogs,
  };
}

export function collectNumberDice(
  session: ServerGameSession,
  playerId: string,
): EngineActionResult {
  const { state } = session;
  if (state.phase !== 'NUMBER_REROLLS') {
    throw new Error('Not in Number Dice collection phase.');
  }
  const active = getActivePlayer(session);
  if (active.id !== playerId) {
    throw new Error('Only the active player can stop and collect.');
  }
  if (state.dice.rollsUsed < 1) {
    throw new Error('Must roll at least once first.');
  }

  const events: GameAnimationEvent[] = [];
  const newLogs: TransactionLogEntry[] = [];

  finalizeNumberDicePayout(session, events, newLogs);
  syncDerivedCounters(session);

  return {
    state: structuredClone(state),
    events,
    newLogs,
  };
}

function advanceTurn(
  session: ServerGameSession,
  events: GameAnimationEvent[],
): void {
  const { state } = session;
  const prev = getActivePlayer(session);
  state.activePlayerIndex =
    (state.activePlayerIndex + 1) % state.players.length;
  state.turnNumber += 1;
  state.phase = 'TURN_START';
  state.dice = {
    numberDice: state.dice.numberDice,
    keptNumberDice: [false, false, false, false, false],
    industryDie: null,
    rollsUsed: 0,
    lastEvaluation: null,
  };
  const next = getActivePlayer(session);
  refreshTurnDeadline(session);
  events.push({
    type: 'TURN_PASSED',
    fromPlayerId: prev.id,
    toPlayerId: next.id,
    turnNumber: state.turnNumber,
  });
}

export function buyMarketAsset(
  session: ServerGameSession,
  playerId: string,
  slotIndex: number,
): EngineActionResult {
  const { state, catalog } = session;
  if (state.phase !== 'BUY_OR_PASS') {
    throw new Error('Purchases are only allowed in the Buy phase.');
  }
  const active = getActivePlayer(session);
  if (active.id !== playerId) {
    throw new Error('Only the active player can buy an Asset.');
  }
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 3) {
    throw new Error('Invalid Market slot index.');
  }
  const marketCard = state.market[slotIndex];
  if (!marketCard) {
    throw new Error('That Market slot is empty.');
  }
  const def = catalog.byAssetId[marketCard.cardId];
  if (!def) {
    throw new Error('Card definition missing.');
  }
  if (active.cash < def.cost) {
    throw new Error(`Not enough Zillions ($${active.cash}Z < $${def.cost}Z).`);
  }

  const otherBills = state.players
    .filter((p) => p.id !== active.id)
    .map((p) => p.bills);
  const payRes = payToBank(state.bank, active.bills, otherBills, def.cost);
  active.cash = billTotalCash(active.bills);

  active.assets.push(marketCard);
  state.market[slotIndex] = null;

  const events: GameAnimationEvent[] = [];
  const newLogs: TransactionLogEntry[] = [];

  const refill = drawFromGoldDeck(session, events, newLogs);
  state.market[slotIndex] = refill.card;

  appendLog(
    session,
    {
      type: 'ASSET_PURCHASE',
      actorPlayerId: active.id,
      amount: payRes.paid,
      billsDelta: payRes.netBillsPaid,
      cardId: def.id,
      cardInstanceId: marketCard.instanceId,
      note: `${active.name} bought ${def.name} (${def.industry}) for $${def.cost}Z.`,
    },
    newLogs,
  );

  events.push({
    type: 'ASSET_BOUGHT',
    playerId: active.id,
    slotIndex,
    cardId: def.id,
    instanceId: marketCard.instanceId,
    cost: def.cost,
    billsPaid: payRes.netBillsPaid,
    replacementCardId: refill.card?.cardId ?? null,
    reshuffledDiscard: refill.reshuffled,
  });

  // Check custom ending: Market slot can no longer be refilled (both deck and discard empty)
  if (refill.card === null && state.settings.assetSoldOutEndsGame) {
    endGame(session, 'ASSET_CARDS_SOLD_OUT', events, newLogs);
  } else {
    advanceTurn(session, events);
  }

  syncDerivedCounters(session);

  return {
    state: structuredClone(state),
    events,
    newLogs,
  };
}

export function passBuyTurn(
  session: ServerGameSession,
  playerId: string,
): EngineActionResult {
  const { state } = session;
  if (state.phase !== 'BUY_OR_PASS') {
    throw new Error('Can only pass during the Buy phase.');
  }
  const active = getActivePlayer(session);
  if (active.id !== playerId) {
    throw new Error('Only the active player can pass.');
  }

  const events: GameAnimationEvent[] = [];
  const newLogs: TransactionLogEntry[] = [];
  advanceTurn(session, events);
  syncDerivedCounters(session);

  return {
    state: structuredClone(state),
    events,
    newLogs,
  };
}

/**
 * Auto-plays the current pending step for a disconnected/timed-out player
 * (stops dice, buys nothing). Returns null if no action is needed.
 */
export function autoPlayStep(
  session: ServerGameSession,
): EngineActionResult | null {
  const { state } = session;
  const allEvents: GameAnimationEvent[] = [];
  const allNewLogs: TransactionLogEntry[] = [];

  if (state.phase === 'GAME_OVER') return null;

  if (state.phase === 'SETUP_STARTUP_CHOICE') {
    const picker = state.players[state.setupPickerIndex];
    const firstCard = state.availableStartupIds[0];
    if (!picker || !firstCard) return null;
    return chooseStartupAsset(session, picker.id, firstCard);
  }

  if (state.phase === 'BIZ_NEWS_CHOICE') {
    const choice = state.pendingChoices[0];
    if (!choice) return null;
    const selection =
      choice.kind === 'ANTITRUST_INDUSTRY_TIE'
        ? choice.options[0]
        : choice.optionInstanceIds[0];
    return submitPendingChoice(session, choice.playerId, choice.choiceId, selection);
  }

  const active = getActivePlayer(session);

  if (state.phase === 'TURN_START') {
    const r1 = rollInitialDice(session, active.id);
    allEvents.push(...r1.events);
    allNewLogs.push(...r1.newLogs);
    if (session.state.phase === 'GAME_OVER') {
      return { state: structuredClone(session.state), events: allEvents, newLogs: allNewLogs };
    }
  }

  if (session.state.phase === 'BIZ_NEWS_CHOICE') {
    while (session.state.pendingChoices.length > 0) {
      const choice = session.state.pendingChoices[0];
      const selection =
        choice.kind === 'ANTITRUST_INDUSTRY_TIE'
          ? choice.options[0]
          : choice.optionInstanceIds[0];
      const res = submitPendingChoice(
        session,
        choice.playerId,
        choice.choiceId,
        selection,
      );
      allEvents.push(...res.events);
      allNewLogs.push(...res.newLogs);
    }
  }

  if (session.state.phase === 'NUMBER_REROLLS') {
    const r2 = collectNumberDice(session, active.id);
    allEvents.push(...r2.events);
    allNewLogs.push(...r2.newLogs);
    if (r2.state.phase === 'GAME_OVER') {
      return { state: structuredClone(r2.state), events: allEvents, newLogs: allNewLogs };
    }
  }

  if (session.state.phase === 'BUY_OR_PASS') {
    const r3 = passBuyTurn(session, active.id);
    allEvents.push(...r3.events);
    allNewLogs.push(...r3.newLogs);
  }

  return {
    state: structuredClone(session.state),
    events: allEvents,
    newLogs: allNewLogs,
  };
}
