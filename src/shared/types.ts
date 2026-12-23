export type Industry =
  | 'Sports'
  | 'Food'
  | 'Travel'
  | 'Entertainment'
  | 'Technology';

export type IndustryDieFace = Industry | 'BizNews';

export type CardType = 'STARTUP' | 'PROPERTY' | 'STOCK';

export type StartUpMode = 'blind_pick' | 'classic_face_up';

export interface AssetCardDefinition {
  id: string;
  name: string;
  industry: Industry;
  cardType: CardType;
  backColor: 'green' | 'gold';
  cost: number;
  value: number;
  income: number;
  discardOnPayout?: boolean;
  quantity: number;
  custom?: boolean;
  artMotif: string;
  animationKey?: string;
  animationTheme?: 'red' | 'pink' | 'green' | 'blue' | 'purple';
}

export interface AssetInstance {
  instanceId: string;
  cardId: string;
}

export type BizNewsThenEffect =
  | {
      type: 'PAY_PER_ASSET_IN_ROLLED_INDUSTRY';
      amount: number;
    }
  | {
      type: 'DISCARD_BY_RULE';
      rule: 'HIGHEST_VALUE' | 'MOST_ASSETS_IN_INDUSTRY';
    };

export type BizNewsEffect =
  | {
      type: 'PAY_PER_ASSET_IN_FIXED_INDUSTRY';
      industry: Industry;
      amount: number;
    }
  | {
      type: 'PAY_PER_ASSET_ALL';
      amount: number;
    }
  | {
      type: 'ROLL_INDUSTRY_DIE_THEN';
      thenEffect: BizNewsThenEffect;
    }
  | {
      type: 'ANTITRUST';
      amount: number;
    }
  | {
      type: 'GLOBAL_RECESSION';
      perIndustry: number;
      max: number;
    };

export interface BizNewsCardDefinition {
  id: string;
  title: string;
  text: string;
  quantity: number;
  custom?: boolean;
  artMotif: string;
  effect: BizNewsEffect;
}

export interface BillStack {
  10: number;
  5: number;
  1: number;
}

export type BillDenomination = 10 | 5 | 1;

export type RollComboId =
  | 'FIVE_OF_A_KIND'
  | 'BIG_STRAIGHT'
  | 'FOUR_OF_A_KIND'
  | 'FULL_HOUSE'
  | 'LITTLE_STRAIGHT'
  | 'THREE_OF_A_KIND'
  | 'TWO_PAIRS'
  | 'ONE_PAIR'
  | 'NONE';

export interface RollEvaluation {
  comboId: RollComboId;
  label: string;
  payout: number;
  rank: number;
}

export type TurnPhase =
  | 'SETUP_STARTUP_CHOICE'
  | 'TURN_START'
  | 'BIZ_NEWS_CHOICE'
  | 'NUMBER_REROLLS'
  | 'BUY_OR_PASS'
  | 'GAME_OVER';

export type PendingChoice =
  | {
      choiceId: string;
      playerId: string;
      kind: 'ANTITRUST_INDUSTRY_TIE';
      bizNewsId: string;
      options: Industry[];
      amountPerAsset: number;
    }
  | {
      choiceId: string;
      playerId: string;
      kind: 'DEMERGER_CARD_TIE';
      bizNewsId: string;
      industry: Industry;
      optionInstanceIds: string[];
    };

export interface PlayerState {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  cash: number;
  bills: BillStack;
  assets: AssetInstance[];
  connected: boolean;
  autoPlayed: boolean;
  disconnectedAt: number | null;
}

export interface DiceState {
  numberDice: [number, number, number, number, number];
  keptNumberDice: [boolean, boolean, boolean, boolean, boolean];
  industryDie: IndustryDieFace | null;
  rollsUsed: number;
  lastEvaluation: RollEvaluation | null;
}

export interface GameSettings {
  assetSoldOutEndsGame: boolean; // Custom ending, default ON
  duplicatesAllowed: boolean; // House rule: fill Asset deck with extra copies, default ON
  startUpMode: StartUpMode; // 'blind_pick' (default) or 'classic_face_up'
  turnTimerSeconds: number | null;
  soundEnabledByDefault: boolean;
  startingPlayerId: string | null;
}

export interface StartupPoolSlot {
  slotIndex: number;
  picked: boolean;
  /** Only populated AFTER picked === true; never sent while face-down! */
  cardId?: string;
  pickedByPlayerId?: string;
}

export interface TransactionLogEntry {
  id: string;
  seq: number;
  timestamp: number;
  type:
    | 'GAME_START'
    | 'STARTUP_PICK'
    | 'DICE_ROLL'
    | 'INDUSTRY_PAYOUT'
    | 'STOCK_DISCARD'
    | 'BIZ_NEWS_DRAW'
    | 'BIZ_NEWS_PENALTY'
    | 'BIZ_NEWS_DISCARD'
    | 'NUMBER_PAYOUT'
    | 'ASSET_PURCHASE'
    | 'DECK_RESHUFFLE'
    | 'GAME_END';
  actorPlayerId?: string;
  targetPlayerId?: string;
  amount?: number;
  billsDelta?: Partial<BillStack>;
  cardId?: string;
  cardInstanceId?: string;
  industry?: IndustryDieFace;
  note: string;
}

export interface WinnerStanding {
  playerId: string;
  name: string;
  avatar: string;
  cash: number;
  rank: number;
  isWinner: boolean;
  assetCount: number;
}

export type GameAnimationEvent =
  | { type: 'SETUP_DEALT' }
  | {
      type: 'STARTUP_CHOSEN';
      playerId: string;
      slotIndex?: number;
      cardId: string;
      instanceId: string;
      isLastCard?: boolean;
      autoAssigned?: boolean;
    }
  | {
      type: 'DICE_ROLLED';
      playerId: string;
      isInitial: boolean;
      numberDice: [number, number, number, number, number];
      keptNumberDice: [boolean, boolean, boolean, boolean, boolean];
      industryDie: IndustryDieFace;
      rollsUsed: number;
      evaluation: RollEvaluation;
    }
  | {
      type: 'INDUSTRY_PAYOUT';
      rolledIndustry: Industry;
      payouts: Array<{
        playerId: string;
        requested: number;
        paid: number;
        bills: BillStack;
        assetCount: number;
        bonus: number;
        discardedStockIds: string[];
        discardedStocks: Array<{ instanceId: string; cardId: string; income: number }>;
        bankRanOut: boolean;
      }>;
    }
  | {
      type: 'BIZ_NEWS_TRIGGERED';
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
      awaitingChoice: boolean;
    }
  | {
      type: 'NUMBER_PAYOUT';
      playerId: string;
      evaluation: RollEvaluation;
      paid: number;
      bills: BillStack;
      bankRanOut: boolean;
    }
  | {
      type: 'ASSET_BOUGHT';
      playerId: string;
      slotIndex: number;
      cardId: string;
      instanceId: string;
      cost: number;
      billsPaid: BillStack;
      replacementCardId: string | null;
      reshuffledDiscard: boolean;
    }
  | {
      type: 'TURN_PASSED';
      fromPlayerId: string;
      toPlayerId: string;
      turnNumber: number;
    }
  | {
      type: 'DECK_RESHUFFLED';
      deck: 'ASSET' | 'BIZ_NEWS';
      cardCount: number;
    }
  | {
      type: 'GAME_ENDED';
      reason: 'BANK_EMPTY' | 'ASSET_CARDS_SOLD_OUT';
      standings: WinnerStanding[];
    };

export interface GameState {
  gameId: string;
  roomCode: string;
  turnNumber: number;
  phase: TurnPhase;
  activePlayerIndex: number;
  setupPickerIndex: number;
  players: PlayerState[];
  availableStartupIds: string[];
  startupMode: StartUpMode;
  startupPool: StartupPoolSlot[];
  market: Array<AssetInstance | null>;
  goldDeckCount: number;
  goldDiscardCount: number;
  goldTopDiscardCardId: string | null;
  bizNewsDeckCount: number;
  bizNewsDiscardCount: number;
  bizNewsTopDiscardId: string | null;
  lastBizNewsCard: BizNewsCardDefinition | null;
  bank: BillStack;
  initialBank: BillStack;
  bankInitialBills: number;
  scalingMultiplier: number;
  bankTotalCash: number;
  bankTotalBills: number;
  dice: DiceState;
  pendingChoices: PendingChoice[];
  settings: GameSettings;
  turnDeadlineAt: number | null;
  endReason: 'BANK_EMPTY' | 'ASSET_CARDS_SOLD_OUT' | null;
  standings: WinnerStanding[] | null;
  recentLogs: TransactionLogEntry[];
}

export interface RoomPlayerInfo {
  id: string;
  name: string;
  avatar: string;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  seatIndex: number;
}

export interface RoomState {
  roomCode: string;
  hostId: string;
  status: 'LOBBY' | 'IN_GAME';
  players: RoomPlayerInfo[];
  settings: GameSettings;
  game: GameState | null;
}

export interface CardCatalog {
  startupAssets: AssetCardDefinition[];
  goldAssets: AssetCardDefinition[];
  bizNewsCards: BizNewsCardDefinition[];
  byAssetId: Record<string, AssetCardDefinition>;
  byBizNewsId: Record<string, BizNewsCardDefinition>;
}

export interface GameConfigData {
  meta: {
    gameTitle: string;
    currencySymbol: string;
    currencyName: string;
    minPlayers: number;
    maxPlayers: number;
    startUpModeDefault?: StartUpMode;
  };
  scaling?: {
    basePlayerThreshold: number;
    multiplierFormula: string;
    roundingRule: 'LARGEST_REMAINDER';
  };
  components: {
    totalCardsTarget: number;
    goldDeckDuplicateTarget: number;
  };
  bank: {
    totalBills: { value: number };
    denominations: Array<{
      value: BillDenomination;
      label: string;
      color: string;
      initialCount: number;
    }>;
    payoutPolicy: {
      mode: 'LARGEST_FIRST_AUTO_CHANGE';
    };
  };
  industries: Array<{
    id: Industry;
    label: string;
    color: string;
    icon: string;
    cardBack: string;
  }>;
  industryDieFaces: IndustryDieFace[];
  turnRules: {
    maxNumberRolls: number;
    maxPurchasesPerTurn: number;
    marketSlots: number;
  };
  rollPayouts: Array<{
    id: RollComboId;
    label: string;
    payout: number;
    rank: number;
  }>;
  industryBonus: Array<{
    cards: number;
    bonus: number;
  }>;
  pendingRuleFlags: {
    stockCountsForCrashCards: {
      value: boolean;
    };
    bubbleBurstEffect: {
      mode: 'PAY_PER_ASSET_IN_ROLLED_INDUSTRY';
      amount: number;
    };
    demergerDiscardRule: {
      value: 'HIGHEST_VALUE';
    };
    antitrustAmountPerAsset: {
      value: number;
    };
    globalRecessionPerIndustry: {
      value: number;
      maxTotal: number;
    };
  };
}
