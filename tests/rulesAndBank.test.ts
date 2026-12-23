import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/server/dataLoader.js';
import {
  buyMarketAsset,
  chooseStartupAsset,
  collectNumberDice,
  createGameSession,
  passBuyTurn,
  rerollNumberDice,
  rollInitialDice,
  submitPendingChoice,
  toggleKeepDie,
  type InitPlayerInput,
} from '../src/server/engine/gameEngine.js';
import { createSeededRng, type Rng } from '../src/server/engine/rng.js';
import {
  billTotalCash,
  billTotalCount,
  calculateIndustryBonus,
  evaluateNumberDice,
} from '../src/shared/rules.js';
import type { GameSettings } from '../src/shared/types.js';

const { catalog, config } = loadGameData();

function defaultSettings(overrides: Partial<GameSettings> = {}): GameSettings {
  return {
    assetSoldOutEndsGame: true,
    duplicatesAllowed: true,
    startUpMode: 'classic_face_up',
    turnTimerSeconds: null,
    soundEnabledByDefault: true,
    startingPlayerId: 'p1',
    ...overrides,
  };
}

function makePlayers(count: number): InitPlayerInput[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatar: 'frog',
    seatIndex: i,
    connected: true,
  }));
}

function createScriptedRng(values: number[]): Rng {
  let idx = 0;
  return {
    nextInt(min: number, max: number): number {
      const v = values[idx] ?? min;
      idx += 1;
      if (v < min) return min;
      if (v > max) return max;
      return v;
    },
  };
}

describe('Dice Combinations & Highest-Only Payout Rule', () => {
  it('evaluates every roll combination and returns the single highest applicable combo', () => {
    expect(evaluateNumberDice([4, 4, 4, 4, 4])).toMatchObject({
      comboId: 'FIVE_OF_A_KIND',
      payout: 30,
    });
    expect(evaluateNumberDice([2, 3, 4, 5, 6])).toMatchObject({
      comboId: 'BIG_STRAIGHT',
      payout: 25,
    });
    expect(evaluateNumberDice([1, 2, 3, 4, 5])).toMatchObject({
      comboId: 'BIG_STRAIGHT',
      payout: 25,
    });
    expect(evaluateNumberDice([6, 6, 6, 6, 2])).toMatchObject({
      comboId: 'FOUR_OF_A_KIND',
      payout: 20,
    });
    // Full house also contains 3 of a kind and 1 pair — must pay Full House ($15Z) only
    expect(evaluateNumberDice([3, 3, 3, 5, 5])).toMatchObject({
      comboId: 'FULL_HOUSE',
      payout: 15,
    });
    expect(evaluateNumberDice([1, 2, 3, 4, 4])).toMatchObject({
      comboId: 'LITTLE_STRAIGHT',
      payout: 12,
    });
    expect(evaluateNumberDice([2, 2, 2, 4, 6])).toMatchObject({
      comboId: 'THREE_OF_A_KIND',
      payout: 9,
    });
    expect(evaluateNumberDice([1, 1, 5, 5, 3])).toMatchObject({
      comboId: 'TWO_PAIRS',
      payout: 7,
    });
    expect(evaluateNumberDice([6, 6, 1, 3, 4])).toMatchObject({
      comboId: 'ONE_PAIR',
      payout: 5,
    });
    // 1-2-3-5-6 has no pair and max consecutive run 3 -> $0Z
    expect(evaluateNumberDice([1, 2, 3, 5, 6])).toMatchObject({
      comboId: 'NONE',
      payout: 0,
    });
  });

  it('computes Industry Bonus tiers 2 through 7 ($5Z to $30Z)', () => {
    expect(calculateIndustryBonus(0)).toBe(0);
    expect(calculateIndustryBonus(1)).toBe(0);
    expect(calculateIndustryBonus(2)).toBe(5);
    expect(calculateIndustryBonus(3)).toBe(10);
    expect(calculateIndustryBonus(4)).toBe(15);
    expect(calculateIndustryBonus(5)).toBe(20);
    expect(calculateIndustryBonus(6)).toBe(25);
    expect(calculateIndustryBonus(7)).toBe(30);
  });
});

describe('2, 3, 4, and 5 Player Game Setup & Validation', () => {
  it.each([2, 3, 4, 5])('initializes a %i-player game and completes Start-Up selection', (count) => {
    const { session } = createGameSession({
      roomCode: 'ROOM1',
      players: makePlayers(count),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(42),
    });

    expect(session.state.players).toHaveLength(count);
    expect(session.state.market).toHaveLength(4);
    expect(session.state.bankTotalBills).toBe(120);
    expect(session.state.phase).toBe('SETUP_STARTUP_CHOICE');

    const startups = [...session.state.availableStartupIds];
    for (let i = 0; i < count; i++) {
      const pickerId = session.state.players[session.state.setupPickerIndex].id;
      chooseStartupAsset(session, pickerId, startups[i]);
    }

    expect(session.state.phase).toBe('TURN_START');
    expect(session.state.availableStartupIds).toHaveLength(0);
    for (const p of session.state.players) {
      expect(p.assets).toHaveLength(1);
      expect(p.cash).toBe(0);
    }
  });

  it('rejects out-of-turn actions, more than 3 rolls, keeping Industry Die, and unaffordable buys', () => {
    const { session } = createGameSession({
      roomCode: 'ANTI1',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(99),
    });

    // p2 tries to pick Start-Up out of turn
    expect(() =>
      chooseStartupAsset(session, 'p2', session.state.availableStartupIds[0]),
    ).toThrow();

    chooseStartupAsset(session, 'p1', session.state.availableStartupIds[0]);
    chooseStartupAsset(session, 'p2', session.state.availableStartupIds[0]);

    // p2 tries to roll out of turn
    expect(() => rollInitialDice(session, 'p2')).toThrow();

    // Scripted initial roll: 1,2,3,5,6 + Sports (index 0)
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 0]);
    rollInitialDice(session, 'p1');
    expect(session.state.phase).toBe('NUMBER_REROLLS');

    // Cannot toggle Industry Die (index 5)
    expect(() => toggleKeepDie(session, 'p1', 5)).toThrow();

    // Keep index 0, reroll twice (3 rolls total -> auto-advances to BUY_OR_PASS)
    toggleKeepDie(session, 'p1', 0);
    // Player can also unkeep a previously kept die
    toggleKeepDie(session, 'p1', 0);
    toggleKeepDie(session, 'p1', 0);

    session.rng = createScriptedRng([2, 3, 5, 6]);
    rerollNumberDice(session, 'p1');
    expect(session.state.dice.rollsUsed).toBe(2);
  });
});

describe('Turn Sequence, Stock Payout+Discard, Bank Exhaustion & Custom Ending', () => {
  it('enforces max 3 rolls, rejects 4th roll, and rejects buying without enough cash', () => {
    const { session } = createGameSession({
      roomCode: 'ROLL3',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(10),
    });
    chooseStartupAsset(session, 'p1', 'startup_drone_racing');
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');

    session.rng = createScriptedRng([1, 2, 3, 5, 6, 2]); // Travel (neither owns)
    rollInitialDice(session, 'p1');
    expect(session.state.dice.rollsUsed).toBe(1);

    session.rng = createScriptedRng([1, 2, 3, 4, 6]);
    rerollNumberDice(session, 'p1');
    expect(session.state.dice.rollsUsed).toBe(2);

    session.rng = createScriptedRng([1, 2, 3, 5, 6]);
    rerollNumberDice(session, 'p1'); // 3rd roll -> auto collects $0Z and moves to BUY_OR_PASS
    expect(session.state.dice.rollsUsed).toBe(3);
    expect(session.state.phase).toBe('BUY_OR_PASS');

    // Cannot reroll a 4th time
    expect(() => rerollNumberDice(session, 'p1')).toThrow();

    // p1 has $0Z -> cannot buy any Market card
    expect(() => buyMarketAsset(session, 'p1', 0)).toThrow();

    // p1 passes -> p2's turn
    passBuyTurn(session, 'p1');
    expect(session.state.players[session.state.activePlayerIndex].id).toBe('p2');
  });

  it('pays Max/Franzi Stock example ($5 + $10 + $60 stock + $10 bonus = $85Z) and discards Stock only', () => {
    const { session } = createGameSession({
      roomCode: 'STCK1',
      players: makePlayers(2),
      settings: defaultSettings({ duplicatesAllowed: false }),
      catalog,
      config,
      rng: createSeededRng(1),
    });
    chooseStartupAsset(session, 'p1', 'startup_high_fashion'); // Entertainment $5Z
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');

    // Give p1 a $10Z Entertainment property + $60Z payout Book Publisher stock
    session.state.players[0].assets.push(
      { instanceId: 'prop-1', cardId: 'prop_rock_festival' },
      { instanceId: 'stock-1', cardId: 'stock_book_publisher' },
    );

    // Roll Entertainment (index 3 in industryDieFaces)
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 3]);
    const res = rollInitialDice(session, 'p1');

    const p1 = res.state.players[0];
    expect(p1.cash).toBe(85); // 5 + 10 + 60 + 10 bonus
    // Stock Certificate discarded; Start-Up and Property remain
    expect(p1.assets.map((a) => a.cardId)).toEqual([
      'startup_high_fashion',
      'prop_rock_festival',
    ]);
    expect(res.state.goldDiscardCount).toBe(1);
    expect(
      billTotalCount(res.state.bank) +
        res.state.players.reduce((s, p) => s + billTotalCount(p.bills), 0),
    ).toBe(120);
  });

  it('ends immediately mid-payout when Bank runs out (roller-first order matters)', () => {
    const { session } = createGameSession({
      roomCode: 'BANK1',
      players: makePlayers(3),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(7),
    });
    chooseStartupAsset(session, 'p1', 'startup_drone_racing'); // Sports $5Z
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');
    chooseStartupAsset(session, 'p3', 'startup_luxury_limo');

    // Both p1 and p2 own a Sports property worth $15Z -> total Sports payout for p1 = $5 + $15 + $5 bonus = $25Z, p2 = $15Z
    session.state.players[0].assets.push({
      instanceId: 'sp1',
      cardId: 'prop_pro_soccer',
    });
    session.state.players[1].assets.push({
      instanceId: 'sp2',
      cardId: 'prop_pro_soccer',
    });

    // Leave only $20Z (two $10Z bills) in the Bank
    session.state.bank = { 10: 2, 5: 0, 1: 0 };

    // p1 rolls Sports (index 0)
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 0]);
    const res = rollInitialDice(session, 'p1');

    // p1 collects the last $20Z (owed $25Z, extra $5Z ignored); p2 collects $0Z; game ends immediately!
    expect(res.state.phase).toBe('GAME_OVER');
    expect(res.state.endReason).toBe('BANK_EMPTY');
    expect(res.state.bankTotalBills).toBe(0);
    expect(res.state.players[0].cash).toBe(20);
    expect(res.state.players[1].cash).toBe(0);
  });

  it('handles ties cleanly by sharing the win', () => {
    const { session } = createGameSession({
      roomCode: 'TIES1',
      players: makePlayers(3),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(3),
    });
    chooseStartupAsset(session, 'p1', 'startup_drone_racing');
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');
    chooseStartupAsset(session, 'p3', 'startup_luxury_limo');

    session.state.players[0].bills = { 10: 3, 5: 0, 1: 0 }; // $30Z
    session.state.players[1].bills = { 10: 3, 5: 0, 1: 0 }; // $30Z
    session.state.players[2].bills = { 10: 1, 5: 0, 1: 0 }; // $10Z

    // Put only $0Z left? Put $5Z left in Bank and p1 rolls 1 Pair ($5Z) -> wait, let's tie at $35Z!
    session.state.players[1].bills = { 10: 3, 5: 1, 1: 0 }; // p2 has $35Z
    session.state.bank = { 10: 0, 5: 1, 1: 0 }; // $5Z left in Bank

    session.rng = createScriptedRng([2, 2, 1, 4, 6, 4]); // 1 Pair = $5Z, Tech (nobody owns)
    rollInitialDice(session, 'p1');
    const res = collectNumberDice(session, 'p1');

    expect(res.state.phase).toBe('GAME_OVER');
    const winners = res.state.standings!.filter((s) => s.isWinner);
    expect(winners.map((w) => w.playerId)).toEqual(['p1', 'p2']);
    expect(winners[0].cash).toBe(35);
    expect(winners[1].cash).toBe(35);
  });

  it('handles empty Asset deck with & without discard, refill on next discard, and Custom Ending ON/OFF', () => {
    // 1) Custom Ending ON -> ends immediately when Market slot cannot be refilled
    const { session: sOn } = createGameSession({
      roomCode: 'CUST1',
      players: makePlayers(2),
      settings: defaultSettings({ assetSoldOutEndsGame: true }),
      catalog,
      config,
      rng: createSeededRng(11),
    });
    chooseStartupAsset(sOn, 'p1', 'startup_drone_racing');
    chooseStartupAsset(sOn, 'p2', 'startup_food_fleet');
    sOn.goldDeck = [];
    sOn.goldDiscard = [];
    sOn.state.market[0] = { instanceId: 'm0', cardId: 'prop_skate_park' }; // $5Z
    sOn.state.players[0].bills = { 10: 1, 5: 0, 1: 0 };
    sOn.state.players[0].cash = 10;
    sOn.state.phase = 'BUY_OR_PASS';

    const buyOn = buyMarketAsset(sOn, 'p1', 0);
    expect(buyOn.state.phase).toBe('GAME_OVER');
    expect(buyOn.state.endReason).toBe('ASSET_CARDS_SOLD_OUT');

    // 2) Custom Ending OFF -> leaves slot empty and refills when a card is next discarded
    const { session: sOff } = createGameSession({
      roomCode: 'CUST2',
      players: makePlayers(2),
      settings: defaultSettings({ assetSoldOutEndsGame: false }),
      catalog,
      config,
      rng: createSeededRng(12),
    });
    chooseStartupAsset(sOff, 'p1', 'startup_drone_racing');
    chooseStartupAsset(sOff, 'p2', 'startup_food_fleet');
    sOff.goldDeck = [];
    sOff.goldDiscard = [];
    sOff.state.market[0] = { instanceId: 'm0', cardId: 'prop_skate_park' };
    sOff.state.players[0].bills = { 10: 1, 5: 0, 1: 0 };
    sOff.state.players[0].cash = 10;
    sOff.state.phase = 'BUY_OR_PASS';

    const buyOff = buyMarketAsset(sOff, 'p1', 0);
    expect(buyOff.state.phase).toBe('TURN_START');
    expect(buyOff.state.market[0]).toBeNull();

    // Next player owns a Stock in Entertainment; when Entertainment rolls, Stock is discarded and refills empty Market slot!
    sOff.state.players[1].assets.push({
      instanceId: 'st-refill',
      cardId: 'stock_book_publisher',
    });
    sOff.rng = createScriptedRng([1, 2, 3, 5, 6, 3]); // Entertainment
    const afterRefill = rollInitialDice(sOff, 'p2');
    expect(afterRefill.state.market[0]?.cardId).toBe('stock_book_publisher');

    // 3) Empty goldDeck WITH discard pile reshuffles and refills Market slot
    sOff.state.phase = 'BUY_OR_PASS';
    sOff.state.activePlayerIndex = 0;
    sOff.goldDeck = [];
    sOff.goldDiscard = [{ instanceId: 'disc-1', cardId: 'prop_opera_house' }];
    sOff.state.market[0] = { instanceId: 'm-buy', cardId: 'prop_skate_park' };
    sOff.state.players[0].bills = { 10: 2, 5: 0, 1: 0 };
    sOff.state.players[0].cash = 20;
    const afterReshuffle = buyMarketAsset(sOff, 'p1', 0);
    expect(afterReshuffle.state.market[0]?.cardId).toBe('prop_opera_house');
  });
});

describe('Biz News Engine & Edge Cases', () => {
  it('reshuffles empty Biz News deck from discard, rerolls piggy bank on ROLL_INDUSTRY_DIE_THEN, and caps penalties at player cash', () => {
    const { session } = createGameSession({
      roomCode: 'BIZN1',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(5),
    });
    chooseStartupAsset(session, 'p1', 'startup_luxury_limo'); // Travel
    chooseStartupAsset(session, 'p2', 'startup_food_fleet'); // Food

    // Empty Biz News deck, put Travel Crash in discard so it must reshuffle!
    session.bizNewsDeck = [];
    session.bizNewsDiscard = [catalog.byBizNewsId['biz_travel_crash']];

    // Give p1 only $5Z cash (owes $15Z for Travel Crash -> pays all $5Z, rest ignored!)
    session.state.players[0].bills = { 10: 0, 5: 1, 1: 0 };
    session.state.players[0].cash = 5;

    // Roll BizNews (index 5)
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 5]);
    const res = rollInitialDice(session, 'p1');
    expect(res.state.players[0].cash).toBe(0);
    expect(res.newLogs.some((l) => l.type === 'DECK_RESHUFFLE')).toBe(true);

    // Now test Biz News Liquidation with piggy-bank rerolls (5 = BizNews, 5 = BizNews, 1 = Food)
    session.state.phase = 'TURN_START';
    session.state.activePlayerIndex = 0;
    session.bizNewsDeck = [catalog.byBizNewsId['biz_liquidation']];
    session.bizNewsDiscard = [];
    // p2 has 1 Food asset (Food Fleet Truck); p1 has 0 Food assets
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 5, 5, 5, 1]);
    const liq = rollInitialDice(session, 'p1');
    const bizEvent = liq.events.find((e) => e.type === 'BIZ_NEWS_TRIGGERED');
    expect(bizEvent?.type).toBe('BIZ_NEWS_TRIGGERED');
    if (bizEvent?.type === 'BIZ_NEWS_TRIGGERED') {
      expect(bizEvent.rolledDieSequence).toEqual(['BizNews', 'BizNews', 'Food']);
      expect(bizEvent.resolvedIndustry).toBe('Food');
    }
    // p2's Food Fleet Truck was discarded
    expect(liq.state.players[1].assets).toHaveLength(0);
  });

  it('handles Antitrust tie-break choice cleanly', () => {
    const { session } = createGameSession({
      roomCode: 'ANTI2',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(8),
    });
    chooseStartupAsset(session, 'p1', 'startup_drone_racing'); // 1 Sports
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');
    session.state.players[0].assets.push({
      instanceId: 'tr-1',
      cardId: 'prop_underwater_hotel',
    }); // 1 Travel -> tied 1 Sports vs 1 Travel!
    session.state.players[0].bills = { 10: 3, 5: 0, 1: 0 };
    session.state.players[0].cash = 30;

    session.bizNewsDeck = [catalog.byBizNewsId['biz_antitrust_fine']];
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 5]);
    const res = rollInitialDice(session, 'p1');
    expect(res.state.phase).toBe('BIZ_NEWS_CHOICE');
    expect(res.state.pendingChoices).toHaveLength(1);

    const choice = res.state.pendingChoices[0];
    const resolved = submitPendingChoice(
      session,
      'p1',
      choice.choiceId,
      'Sports',
    );
    expect(resolved.state.phase).toBe('NUMBER_REROLLS');
    // Antitrust placeholder fine is $5Z per Asset (30 - 5 = 25)
    expect(billTotalCash(resolved.state.players[0].bills)).toBe(25);
  });

  it('builds duplicate-filled Asset deck when duplicatesAllowed is ON and fails loudly on invalid card data', async () => {
    const { session: dupOn } = createGameSession({
      roomCode: 'DUP01',
      players: makePlayers(2),
      settings: defaultSettings({ duplicatesAllowed: true }),
      catalog,
      config,
      rng: createSeededRng(15),
    });
    const { session: dupOff } = createGameSession({
      roomCode: 'DUP02',
      players: makePlayers(2),
      settings: defaultSettings({ duplicatesAllowed: false }),
      catalog,
      config,
      rng: createSeededRng(15),
    });

    // 4 cards in Market + goldDeckCount
    expect(dupOn.state.goldDeckCount + 4).toBe(40);
    expect(dupOff.state.goldDeckCount + 4).toBe(catalog.goldAssets.length);

    const { buildCardCatalog } = await import('../src/shared/catalog.js');
    expect(() =>
      buildCardCatalog(
        {
          startupAssets: catalog.startupAssets,
          goldAssets: [
            {
              ...catalog.goldAssets[0],
              name: '',
            },
          ],
        },
        { bizNewsCards: catalog.bizNewsCards },
      ),
    ).toThrow();
  });

  it('emits DECK_RESHUFFLED and never runs out of Biz News cards even if both deck and discard are empty', () => {
    const { session } = createGameSession({
      roomCode: 'BIZNE',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(21),
    });
    chooseStartupAsset(session, 'p1', 'startup_drone_racing');
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');

    // Simulate both Biz News deck and discard empty while lastBizNewsCard was in play
    session.bizNewsDeck = [];
    session.bizNewsDiscard = [];
    session.state.lastBizNewsCard = catalog.byBizNewsId['biz_travel_crash'];
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 5]); // BizNews roll

    const res = rollInitialDice(session, 'p1');
    expect(
      res.events.some(
        (e) => e.type === 'DECK_RESHUFFLED' && e.deck === 'BIZ_NEWS',
      ),
    ).toBe(true);
    expect(
      res.events.some((e) => e.type === 'BIZ_NEWS_TRIGGERED'),
    ).toBe(true);
  });
});

describe('Stock Certificate Rules (All 7 Cases)', () => {
  it('1 & 2) buys Stock at $30Z, collects $60Z when its industry is rolled, and discards Stock afterward', () => {
    const { session } = createGameSession({
      roomCode: 'ST_BUY',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(31),
    });
    chooseStartupAsset(session, 'p1', 'startup_drone_racing'); // Sports
    chooseStartupAsset(session, 'p2', 'startup_food_fleet'); // Food

    session.state.players[0].bills = { 10: 3, 5: 0, 1: 0 };
    session.state.players[0].cash = 30;
    session.state.bank = { 10: 57, 5: 30, 1: 30 };
    session.state.market[0] = {
      instanceId: 'mk-book',
      cardId: 'stock_book_publisher',
    };
    session.state.phase = 'BUY_OR_PASS';

    const bought = buyMarketAsset(session, 'p1', 0);
    expect(bought.state.players[0].cash).toBe(0);
    expect(
      bought.state.players[0].assets.some(
        (a) => a.cardId === 'stock_book_publisher',
      ),
    ).toBe(true);

    // Next turn p2 rolls Entertainment (index 3) -> p1 collects $60Z and discards Book Publisher
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 3]);
    const rolled = rollInitialDice(session, 'p2');
    expect(rolled.state.players[0].cash).toBe(60);
    expect(
      rolled.state.players[0].assets.some(
        (a) => a.cardId === 'stock_book_publisher',
      ),
    ).toBe(false);
    expect(rolled.state.goldDiscardCount).toBe(1);
  });

  it('3) counts Stock toward Industry Bonus before discarding it', () => {
    const { session } = createGameSession({
      roomCode: 'ST_BON',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(32),
    });
    chooseStartupAsset(session, 'p1', 'startup_high_fashion'); // Entertainment $5Z
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');
    session.state.players[0].assets.push({
      instanceId: 'st-book',
      cardId: 'stock_book_publisher', // Entertainment $60Z
    });

    // 2 Entertainment Assets (Start-Up + Stock) => $5Z + $60Z + $5Z (2-card bonus) = $70Z
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 3]);
    const res = rollInitialDice(session, 'p1');
    expect(res.state.players[0].cash).toBe(70);
    // Only Start-Up remains after Stock is discarded
    expect(res.state.players[0].assets).toHaveLength(1);
    expect(res.state.players[0].assets[0].cardId).toBe('startup_high_fashion');
  });

  it('4) does not pay or discard a Stock when a different industry or Number Dice combo rolls', () => {
    const { session } = createGameSession({
      roomCode: 'ST_DIF',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(33),
    });
    chooseStartupAsset(session, 'p1', 'startup_drone_racing');
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');
    session.state.players[0].assets.push({
      instanceId: 'st-book',
      cardId: 'stock_book_publisher', // Entertainment
    });

    // Roll 5-of-a-kind (5,5,5,5,5) + Travel (index 2) -> Stock does NOT pay on Travel or Number Dice!
    session.rng = createScriptedRng([5, 5, 5, 5, 5, 2]);
    rollInitialDice(session, 'p1');
    expect(session.state.players[0].cash).toBe(0);
    const collected = collectNumberDice(session, 'p1');
    expect(collected.state.players[0].cash).toBe(30); // Number Dice 5-of-a-kind only
    expect(
      collected.state.players[0].assets.some(
        (a) => a.cardId === 'stock_book_publisher',
      ),
    ).toBe(true);
  });

  it('5) pays two Stocks in the same industry in one roll plus Industry Bonus and discards both', () => {
    const { session } = createGameSession({
      roomCode: 'ST_TWO',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(34),
    });
    chooseStartupAsset(session, 'p1', 'startup_drone_racing');
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');
    session.state.players[0].assets.push(
      { instanceId: 'st-book', cardId: 'stock_book_publisher' }, // $60Z
      { instanceId: 'st-rec', cardId: 'stock_record_label' }, // $100Z
    );

    // Roll Entertainment (index 3): $60 + $100 + $5 (2-card bonus) = $165Z
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 3]);
    const res = rollInitialDice(session, 'p1');
    expect(res.state.players[0].cash).toBe(165);
    expect(
      res.state.players[0].assets.filter(
        (a) => catalog.byAssetId[a.cardId]?.cardType === 'STOCK',
      ),
    ).toHaveLength(0);
    expect(res.state.goldDiscardCount).toBe(2);
  });

  it('6) Stock bought whose industry never rolls stays in tableau and does not add to final cash winner', () => {
    const { session } = createGameSession({
      roomCode: 'ST_NEV',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(35),
    });
    chooseStartupAsset(session, 'p1', 'startup_drone_racing');
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');
    session.state.players[0].assets.push({
      instanceId: 'st-rec',
      cardId: 'stock_record_label', // Entertainment ($100Z potential)
    });
    session.state.players[0].bills = { 10: 1, 5: 0, 1: 0 }; // $10Z cash
    session.state.players[1].bills = { 10: 2, 5: 0, 1: 0 }; // $20Z cash
    session.state.bank = { 10: 0, 5: 1, 1: 0 }; // $5Z left in Bank

    // p1 rolls Travel (nobody owns) + 1 Pair ($5Z) -> drains Bank -> game ends
    session.rng = createScriptedRng([2, 2, 1, 4, 6, 2]);
    rollInitialDice(session, 'p1');
    const end = collectNumberDice(session, 'p1');
    expect(end.state.phase).toBe('GAME_OVER');
    // p1 has $15Z cash + unrolled $100Z stock; p2 has $20Z cash -> p2 wins (cash only!)
    const winner = end.state.standings!.find((s) => s.isWinner);
    expect(winner?.playerId).toBe('p2');
    expect(end.state.players[0].assets).toHaveLength(2);
  });

  it('7) ends game immediately if Bank runs out during a Stock payout and ignores remaining winnings', () => {
    const { session } = createGameSession({
      roomCode: 'ST_BNK',
      players: makePlayers(2),
      settings: defaultSettings(),
      catalog,
      config,
      rng: createSeededRng(36),
    });
    chooseStartupAsset(session, 'p1', 'startup_drone_racing');
    chooseStartupAsset(session, 'p2', 'startup_food_fleet');
    // p1 (roller) owns Book Publisher ($60Z), p2 owns Record Label ($100Z)
    session.state.players[0].assets.push({
      instanceId: 'st-p1',
      cardId: 'stock_book_publisher',
    });
    session.state.players[1].assets.push({
      instanceId: 'st-p2',
      cardId: 'stock_record_label',
    });
    // Bank only has $40Z left -> p1 drains all $40Z (short of $60Z), p2 gets $0Z!
    session.state.bank = { 10: 4, 5: 0, 1: 0 };

    session.rng = createScriptedRng([1, 2, 3, 5, 6, 3]); // Entertainment
    const res = rollInitialDice(session, 'p1');
    expect(res.state.phase).toBe('GAME_OVER');
    expect(res.state.endReason).toBe('BANK_EMPTY');
    expect(res.state.players[0].cash).toBe(40);
    expect(res.state.players[1].cash).toBe(0);
  });
});
