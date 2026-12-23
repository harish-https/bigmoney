import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadGameData } from '../src/server/dataLoader.js';
import { GameDatabase } from '../src/server/db.js';
import {
  computeScalingMultiplier,
  createGameSession,
  scaleCountsByLargestRemainder,
  type InitPlayerInput,
} from '../src/server/engine/gameEngine.js';
import { createSeededRng } from '../src/server/engine/rng.js';
import { RoomManager } from '../src/server/roomManager.js';
import { MAX_PLAYERS } from '../src/shared/constants.js';
import type { GameSettings } from '../src/shared/types.js';

const { catalog, config } = loadGameData();
const tempDirs: string[] = [];

function createTestContext() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-scale-'));
  tempDirs.push(dir);
  const db = new GameDatabase(path.join(dir, 'scale.sqlite'));
  db.seedCardDefinitions(catalog);
  const rm = new RoomManager(catalog, config, db, {
    onRoomUpdated: () => {},
    onGameEvents: () => {},
    onPlayerAutoPlayed: () => {},
  });
  return { db, rm };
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

function baseSettings(overrides: Partial<GameSettings> = {}): GameSettings {
  return {
    assetSoldOutEndsGame: true,
    duplicatesAllowed: true,
    startUpMode: 'blind_pick',
    turnTimerSeconds: null,
    soundEnabledByDefault: true,
    startingPlayerId: 'p1',
    ...overrides,
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('10-Player Room Join & Seat Defaults', () => {
  it('supports joining up to 10 players with seat defaults (Hars, Jissu, Player 8..10) and rejects 11th', () => {
    const { db, rm } = createTestContext();
    expect(MAX_PLAYERS).toBe(10);

    const host = rm.createRoom({ socketId: 's1', name: 'Host', avatar: 'frog' });
    const code = host.roomState.roomCode;

    for (let seat = 2; seat <= 10; seat++) {
      const joined = rm.joinRoom({
        roomCode: code,
        socketId: `s${seat}`,
        name: seat >= 6 ? '' : `P${seat}`, // test default names for seats 6..10
        avatar: 'jazz',
      });
      expect(joined.roomState.players).toHaveLength(seat);
    }

    const fullRoom = rm.getRoomStateForPublicCheck(code)!;
    expect(fullRoom.players).toHaveLength(10);
    expect(fullRoom.players[5].name).toBe('Hars');
    expect(fullRoom.players[6].name).toBe('Jissu');
    expect(fullRoom.players[7].name).toBe('Player 8');
    expect(fullRoom.players[8].name).toBe('Player 9');
    expect(fullRoom.players[9].name).toBe('Player 10');

    // 11th player rejected with clear message mentioning 10 (never max 5)
    expect(() =>
      rm.joinRoom({
        roomCode: code,
        socketId: 's11',
        name: 'Extra',
        avatar: 'chef',
      }),
    ).toThrow(/maximum 10 players/i);

    db.close();
  });
});

describe('Scaling for > 5 Players (Bank, Asset Deck & Biz News Deck)', () => {
  it.each([
    {
      n: 2,
      m: 1,
      bills: { 10: 60, 5: 30, 1: 30 },
      assetTotal: 40,
      bizTotal: 11,
    },
    {
      n: 5,
      m: 1,
      bills: { 10: 60, 5: 30, 1: 30 },
      assetTotal: 40,
      bizTotal: 11,
    },
    {
      n: 6,
      m: 1.2,
      bills: { 10: 72, 5: 36, 1: 36 },
      assetTotal: 48,
      bizTotal: 13,
    },
    {
      n: 8,
      m: 1.6,
      bills: { 10: 96, 5: 48, 1: 48 },
      assetTotal: 64,
      bizTotal: 18,
    },
    {
      n: 10,
      m: 2,
      bills: { 10: 120, 5: 60, 1: 60 },
      assetTotal: 80,
      bizTotal: 22,
    },
  ])(
    'scales N=$n players (M=$m) accurately for Bank, Asset deck (incl. Stocks), and Biz News deck',
    ({ n, m, bills, assetTotal, bizTotal }) => {
      expect(computeScalingMultiplier(n, config)).toBeCloseTo(m, 6);

      const { session, result } = createGameSession({
        roomCode: `SCL${n}`,
        players: makePlayers(n),
        settings: baseSettings(),
        catalog,
        config,
        rng: createSeededRng(40 + n),
      });

      expect(session.state.scalingMultiplier).toBeCloseTo(m, 6);
      expect(session.state.bank).toEqual(bills);
      expect(session.state.initialBank).toEqual(bills);
      expect(session.state.bankInitialBills).toBe(
        bills[10] + bills[5] + bills[1],
      );

      // Market stays 4 cards; goldDeck + 4 Market = scaled Asset total
      expect(session.state.market.filter(Boolean)).toHaveLength(4);
      expect(session.state.goldDeckCount + 4).toBe(assetTotal);
      expect(session.state.bizNewsDeckCount).toBe(bizTotal);

      // Verify Stocks & Properties match exact largest-remainder scaling of base counts
      const expectedBaseCounts = catalog.goldAssets.map((_, idx) =>
        idx < 13 ? 2 : 1,
      );
      const expectedScaledCounts = scaleCountsByLargestRemainder(
        expectedBaseCounts,
        m,
      );
      const allAssetsInPlay = [
        ...session.goldDeck,
        ...session.state.market.filter(
          (x): x is NonNullable<typeof x> => Boolean(x),
        ),
      ];
      const expectedStockCount = catalog.goldAssets.reduce(
        (sum, def, idx) =>
          def.cardType === 'STOCK' ? sum + expectedScaledCounts[idx] : sum,
        0,
      );
      const stockCount = allAssetsInPlay.filter(
        (a) => catalog.byAssetId[a.cardId]?.cardType === 'STOCK',
      ).length;
      expect(stockCount).toBe(expectedStockCount);
      expect(stockCount).toBeGreaterThanOrEqual(11);

      // Verify GAME_START log records bank per denomination, Asset deck size, and Biz News deck size
      const startLog = result.newLogs.find((l) => l.type === 'GAME_START');
      expect(startLog?.note).toContain(`$10Z×${bills[10]}`);
      expect(startLog?.note).toContain(`$5Z×${bills[5]}`);
      expect(startLog?.note).toContain(`$1Z×${bills[1]}`);
      expect(startLog?.note).toContain(`Asset deck: ${assetTotal} cards`);
      expect(startLog?.note).toContain(`Biz News deck: ${bizTotal} cards`);
    },
  );

  it('preserves proportions with largest-remainder rounding', () => {
    const scaled = scaleCountsByLargestRemainder([2, 2, 1, 1], 1.6);
    // Exact: [3.2, 3.2, 1.6, 1.6], target = round(6 * 1.6) = 10 -> remainders 0.6 on last two -> [3, 3, 2, 2]
    expect(scaled).toEqual([3, 3, 2, 2]);
    expect(scaled.reduce((a, b) => a + b, 0)).toBe(10);
  });
});

describe('Match-End Leave Room, Host Migration, Room Deletion & Play Again', () => {
  it('removes leaving players at GAME_OVER, migrates host, allows Play Again, and deletes room when empty', () => {
    const { db, rm } = createTestContext();
    const p1 = rm.createRoom({ socketId: 's1', name: 'Host', avatar: 'frog' });
    const code = p1.roomState.roomCode;
    const p2 = rm.joinRoom({
      roomCode: code,
      socketId: 's2',
      name: 'Alice',
      avatar: 'diva',
    });
    const p3 = rm.joinRoom({
      roomCode: code,
      socketId: 's3',
      name: 'Bob',
      avatar: 'jazz',
    });

    rm.toggleReady('s2');
    rm.toggleReady('s3');
    rm.startGame('s1');

    // Fast-forward internal game session to GAME_OVER
    const roomObj = (rm as unknown as { rooms: Map<string, any> }).rooms.get(
      code,
    );
    roomObj.session.state.phase = 'GAME_OVER';
    roomObj.session.state.endReason = 'BANK_EMPTY';

    // Host (s1) clicks Leave Room at match end -> removed from room, token cleared, host migrates to s2 (Alice)!
    rm.leaveRoom('s1');
    const afterHostLeft = rm.getRoomStateForPublicCheck(code)!;
    expect(afterHostLeft.players).toHaveLength(2);
    expect(afterHostLeft.hostId).toBe(p2.playerId);
    expect(() =>
      rm.reconnectPlayer({
        roomCode: code,
        reconnectToken: p1.reconnectToken,
        socketId: 's1-retry',
      }),
    ).toThrow();

    // Remaining players (Alice & Bob) are NOT blocked from Play Again!
    rm.returnToLobby('s2', true);
    const restarted = rm.getRoomStateForPublicCheck(code)!;
    expect(restarted.status).toBe('IN_GAME');
    expect(restarted.game?.players).toHaveLength(2);

    // End second game and have remaining players leave -> room is deleted when last leaves
    roomObj.session.state.phase = 'GAME_OVER';
    rm.leaveRoom('s2');
    expect(rm.getRoomStateForPublicCheck(code)?.players).toHaveLength(1);
    rm.leaveRoom('s3');
    expect(rm.getRoomStateForPublicCheck(code)).toBeNull();
    expect(p3.playerId).toBeTruthy();

    db.close();
  });
});
