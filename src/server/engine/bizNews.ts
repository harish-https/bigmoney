import { randomUUID } from 'node:crypto';
import { billTotalCash, emptyBills } from '../../shared/rules.js';
import type {
  AssetInstance,
  BillStack,
  BizNewsCardDefinition,
  BizNewsThenEffect,
  CardCatalog,
  GameConfigData,
  Industry,
  IndustryDieFace,
  PendingChoice,
  PlayerState,
} from '../../shared/types.js';
import { payToBank } from './bank.js';
import type { Rng } from './rng.js';

const ALL_INDUSTRIES: readonly Industry[] = [
  'Sports',
  'Food',
  'Travel',
  'Entertainment',
  'Technology',
];

export interface BizNewsResolutionResult {
  card: BizNewsCardDefinition;
  rolledDieSequence: IndustryDieFace[];
  resolvedIndustry: Industry | null;
  penalties: Array<{
    playerId: string;
    owed: number;
    paid: number;
    bills: BillStack;
  }>;
  discards: Array<{
    playerId: string;
    instanceId: string;
    cardId: string;
  }>;
  pendingChoices: PendingChoice[];
}

export function getEligibleBizNewsAssets(
  player: PlayerState,
  catalog: CardCatalog,
  config: GameConfigData,
): AssetInstance[] {
  const includeStocks = config.pendingRuleFlags.stockCountsForCrashCards.value;
  return player.assets.filter((inst) => {
    const def = catalog.byAssetId[inst.cardId];
    if (!def) return false;
    if (!includeStocks && def.cardType === 'STOCK') return false;
    return true;
  });
}

function getClockwiseOrder(
  players: PlayerState[],
  rollerIndex: number,
): PlayerState[] {
  const ordered: PlayerState[] = [];
  for (let i = 0; i < players.length; i++) {
    ordered.push(players[(rollerIndex + i) % players.length]);
  }
  return ordered;
}

function collectPenaltyFromPlayer(
  bank: BillStack,
  player: PlayerState,
  allPlayers: PlayerState[],
  owed: number,
): { playerId: string; owed: number; paid: number; bills: BillStack } {
  if (owed <= 0) {
    return { playerId: player.id, owed: 0, paid: 0, bills: emptyBills() };
  }
  const otherBills = allPlayers
    .filter((p) => p.id !== player.id)
    .map((p) => p.bills);
  const res = payToBank(bank, player.bills, otherBills, owed);
  player.cash = billTotalCash(player.bills);
  return {
    playerId: player.id,
    owed: res.owed,
    paid: res.paid,
    bills: res.netBillsPaid,
  };
}

function discardAssetFromPlayer(
  player: PlayerState,
  instanceId: string,
  catalog: CardCatalog,
  goldDiscard: AssetInstance[],
): { playerId: string; instanceId: string; cardId: string } | null {
  const idx = player.assets.findIndex((a) => a.instanceId === instanceId);
  if (idx === -1) return null;
  const [removed] = player.assets.splice(idx, 1);
  const def = catalog.byAssetId[removed.cardId];
  // Only gold-backed cards return to the Market discard pile; Start-Ups are green-backed and leave play.
  if (def && def.backColor === 'gold') {
    goldDiscard.push(removed);
  }
  return {
    playerId: player.id,
    instanceId: removed.instanceId,
    cardId: removed.cardId,
  };
}

function rollIndustryDieNonBizNews(
  faces: readonly IndustryDieFace[],
  rng: Rng,
): { sequence: IndustryDieFace[]; industry: Industry } {
  const sequence: IndustryDieFace[] = [];
  while (true) {
    const face = faces[rng.nextInt(0, faces.length - 1)];
    sequence.push(face);
    if (face !== 'BizNews') {
      return { sequence, industry: face };
    }
  }
}

export function resolveBizNewsCard(params: {
  card: BizNewsCardDefinition;
  players: PlayerState[];
  rollerIndex: number;
  bank: BillStack;
  goldDiscard: AssetInstance[];
  catalog: CardCatalog;
  config: GameConfigData;
  rng: Rng;
}): BizNewsResolutionResult {
  const { card, players, rollerIndex, bank, goldDiscard, catalog, config, rng } =
    params;
  const orderedPlayers = getClockwiseOrder(players, rollerIndex);
  const penalties: BizNewsResolutionResult['penalties'] = [];
  const discards: BizNewsResolutionResult['discards'] = [];
  const pendingChoices: PendingChoice[] = [];
  let rolledDieSequence: IndustryDieFace[] = [];
  let resolvedIndustry: Industry | null = null;

  const effect = card.effect;

  switch (effect.type) {
    case 'PAY_PER_ASSET_IN_FIXED_INDUSTRY': {
      for (const p of orderedPlayers) {
        const count = getEligibleBizNewsAssets(p, catalog, config).filter(
          (a) => catalog.byAssetId[a.cardId]?.industry === effect.industry,
        ).length;
        const owed = count * effect.amount;
        if (owed > 0) {
          penalties.push(collectPenaltyFromPlayer(bank, p, players, owed));
        }
      }
      break;
    }

    case 'PAY_PER_ASSET_ALL': {
      for (const p of orderedPlayers) {
        const count = getEligibleBizNewsAssets(p, catalog, config).length;
        const owed = count * effect.amount;
        if (owed > 0) {
          penalties.push(collectPenaltyFromPlayer(bank, p, players, owed));
        }
      }
      break;
    }

    case 'GLOBAL_RECESSION': {
      for (const p of orderedPlayers) {
        const eligible = getEligibleBizNewsAssets(p, catalog, config);
        const industriesOwned = new Set<Industry>();
        for (const a of eligible) {
          const ind = catalog.byAssetId[a.cardId]?.industry;
          if (ind) industriesOwned.add(ind);
        }
        const owed = Math.min(
          effect.max,
          industriesOwned.size * effect.perIndustry,
        );
        if (owed > 0) {
          penalties.push(collectPenaltyFromPlayer(bank, p, players, owed));
        }
      }
      break;
    }

    case 'ANTITRUST': {
      for (const p of orderedPlayers) {
        const eligible = getEligibleBizNewsAssets(p, catalog, config);
        const counts = new Map<Industry, number>();
        for (const ind of ALL_INDUSTRIES) counts.set(ind, 0);
        for (const a of eligible) {
          const ind = catalog.byAssetId[a.cardId]?.industry;
          if (ind) counts.set(ind, (counts.get(ind) ?? 0) + 1);
        }
        const maxCount = Math.max(...counts.values());
        if (maxCount <= 0) continue;

        const tiedIndustries = ALL_INDUSTRIES.filter(
          (ind) => (counts.get(ind) ?? 0) === maxCount,
        );
        if (tiedIndustries.length === 1 || p.autoPlayed) {
          const chosenInd = tiedIndustries[0];
          const owed = (counts.get(chosenInd) ?? 0) * effect.amount;
          penalties.push(collectPenaltyFromPlayer(bank, p, players, owed));
        } else {
          pendingChoices.push({
            choiceId: randomUUID(),
            playerId: p.id,
            kind: 'ANTITRUST_INDUSTRY_TIE',
            bizNewsId: card.id,
            options: tiedIndustries,
            amountPerAsset: effect.amount,
          });
        }
      }
      break;
    }

    case 'ROLL_INDUSTRY_DIE_THEN': {
      const rolled = rollIndustryDieNonBizNews(config.industryDieFaces, rng);
      rolledDieSequence = rolled.sequence;
      resolvedIndustry = rolled.industry;
      applyRolledIndustryThenEffect({
        card,
        thenEffect: effect.thenEffect,
        industry: rolled.industry,
        orderedPlayers,
        allPlayers: players,
        bank,
        goldDiscard,
        catalog,
        config,
        penalties,
        discards,
        pendingChoices,
      });
      break;
    }
  }

  return {
    card,
    rolledDieSequence,
    resolvedIndustry,
    penalties,
    discards,
    pendingChoices,
  };
}

function applyRolledIndustryThenEffect(params: {
  card: BizNewsCardDefinition;
  thenEffect: BizNewsThenEffect;
  industry: Industry;
  orderedPlayers: PlayerState[];
  allPlayers: PlayerState[];
  bank: BillStack;
  goldDiscard: AssetInstance[];
  catalog: CardCatalog;
  config: GameConfigData;
  penalties: BizNewsResolutionResult['penalties'];
  discards: BizNewsResolutionResult['discards'];
  pendingChoices: PendingChoice[];
}): void {
  const {
    card,
    thenEffect,
    industry,
    orderedPlayers,
    allPlayers,
    bank,
    goldDiscard,
    catalog,
    config,
    penalties,
    discards,
    pendingChoices,
  } = params;

  if (thenEffect.type === 'PAY_PER_ASSET_IN_ROLLED_INDUSTRY') {
    for (const p of orderedPlayers) {
      const count = getEligibleBizNewsAssets(p, catalog, config).filter(
        (a) => catalog.byAssetId[a.cardId]?.industry === industry,
      ).length;
      const owed = count * thenEffect.amount;
      if (owed > 0) {
        penalties.push(collectPenaltyFromPlayer(bank, p, allPlayers, owed));
      }
    }
    return;
  }

  if (thenEffect.rule === 'MOST_ASSETS_IN_INDUSTRY') {
    const counts = orderedPlayers.map((p) => {
      const matching = getEligibleBizNewsAssets(p, catalog, config).filter(
        (a) => catalog.byAssetId[a.cardId]?.industry === industry,
      );
      return { player: p, matching };
    });
    const maxCount = Math.max(0, ...counts.map((c) => c.matching.length));
    if (maxCount <= 0) return;

    for (const entry of counts) {
      if (entry.matching.length === maxCount) {
        for (const inst of entry.matching) {
          const disc = discardAssetFromPlayer(
            entry.player,
            inst.instanceId,
            catalog,
            goldDiscard,
          );
          if (disc) discards.push(disc);
        }
      }
    }
    return;
  }

  if (thenEffect.rule === 'HIGHEST_VALUE') {
    for (const p of orderedPlayers) {
      const matching = getEligibleBizNewsAssets(p, catalog, config).filter(
        (a) => catalog.byAssetId[a.cardId]?.industry === industry,
      );
      if (matching.length === 0) continue;

      if (matching.length === 1) {
        const disc = discardAssetFromPlayer(
          p,
          matching[0].instanceId,
          catalog,
          goldDiscard,
        );
        if (disc) discards.push(disc);
        continue;
      }

      const maxVal = Math.max(
        ...matching.map((a) => catalog.byAssetId[a.cardId]?.value ?? 0),
      );
      const topCards = matching.filter(
        (a) => (catalog.byAssetId[a.cardId]?.value ?? 0) === maxVal,
      );
      if (topCards.length === 1 || p.autoPlayed) {
        const disc = discardAssetFromPlayer(
          p,
          topCards[0].instanceId,
          catalog,
          goldDiscard,
        );
        if (disc) discards.push(disc);
      } else {
        pendingChoices.push({
          choiceId: randomUUID(),
          playerId: p.id,
          kind: 'DEMERGER_CARD_TIE',
          bizNewsId: card.id,
          industry,
          optionInstanceIds: topCards.map((c) => c.instanceId),
        });
      }
    }
  }
}

export function resolvePendingBizNewsChoice(params: {
  choice: PendingChoice;
  selection: string;
  players: PlayerState[];
  bank: BillStack;
  goldDiscard: AssetInstance[];
  catalog: CardCatalog;
  config: GameConfigData;
}): {
  penalty?: { playerId: string; owed: number; paid: number; bills: BillStack };
  discard?: { playerId: string; instanceId: string; cardId: string };
} {
  const { choice, selection, players, bank, goldDiscard, catalog, config } =
    params;
  const player = players.find((p) => p.id === choice.playerId);
  if (!player) {
    throw new Error('Player for pending choice not found');
  }

  if (choice.kind === 'ANTITRUST_INDUSTRY_TIE') {
    const industry = selection as Industry;
    if (!choice.options.includes(industry)) {
      throw new Error(`Invalid Antitrust industry choice: ${selection}`);
    }
    const count = getEligibleBizNewsAssets(player, catalog, config).filter(
      (a) => catalog.byAssetId[a.cardId]?.industry === industry,
    ).length;
    const owed = count * choice.amountPerAsset;
    const penalty = collectPenaltyFromPlayer(bank, player, players, owed);
    return { penalty };
  }

  if (choice.kind === 'DEMERGER_CARD_TIE') {
    if (!choice.optionInstanceIds.includes(selection)) {
      throw new Error(`Invalid Demerger card choice: ${selection}`);
    }
    const discard = discardAssetFromPlayer(
      player,
      selection,
      catalog,
      goldDiscard,
    );
    if (!discard) {
      throw new Error(`Card instance ${selection} not found on player`);
    }
    return { discard };
  }

  throw new Error('Unsupported pending choice');
}
