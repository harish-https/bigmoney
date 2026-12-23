import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Server } from 'socket.io';
import { io as ioClient, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadGameData } from '../src/server/dataLoader.js';
import { GameDatabase } from '../src/server/db.js';
import {
  buildBlindStartupPool,
  buyMarketAsset,
  chooseStartupSlot,
  createGameSession,
  rollInitialDice,
  type InitPlayerInput,
} from '../src/server/engine/gameEngine.js';
import { createSeededRng, type Rng } from '../src/server/engine/rng.js';
import { RoomManager } from '../src/server/roomManager.js';
import type {
  GameAnimationEvent,
  GameSettings,
  RoomState,
} from '../src/shared/types.js';

const { catalog, config } = loadGameData();
const tempDirs: string[] = [];

function blindSettings(overrides: Partial<GameSettings> = {}): GameSettings {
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

afterEach(() => {
  vi.useRealTimers();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Blind Start-Up Pool (N = 2..10, Uniformity & Lifecycle)', () => {
  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])(
    'creates a blind Start-Up pool of exact size N=%i, drops by 1 per pick, and auto-assigns last card',
    (n) => {
      const { session } = createGameSession({
        roomCode: `BLD${n}`,
        players: makePlayers(n),
        settings: blindSettings(),
        catalog,
        config,
        rng: createSeededRng(100 + n),
      });

      expect(session.state.startupMode).toBe('blind_pick');
      expect(session.state.startupPool).toHaveLength(n);
      expect(session.privateStartupSlots).toHaveLength(n);
      // Unpicked slots must NEVER expose cardId
      for (const slot of session.state.startupPool) {
        expect(slot.picked).toBe(false);
        expect(slot.cardId).toBeUndefined();
      }

      // First N-1 players pick one slot each; pool drops by 1 per pick
      for (let step = 0; step < n - 1; step++) {
        const pickerId =
          session.state.players[session.state.setupPickerIndex].id;
        const unpicked = session.state.startupPool.filter((s) => !s.picked);
        expect(unpicked).toHaveLength(n - step);

        const res = chooseStartupSlot(
          session,
          pickerId,
          unpicked[0].slotIndex,
        );
        const remainingAfter = res.state.startupPool.filter((s) => !s.picked);

        if (step < n - 2) {
          expect(remainingAfter).toHaveLength(n - step - 1);
          expect(res.state.phase).toBe('SETUP_STARTUP_CHOICE');
        } else {
          // On the (N-1)-th pick, the last player automatically gets the 1 remaining card!
          expect(remainingAfter).toHaveLength(0);
          expect(res.state.phase).toBe('TURN_START');
          const chosenEvents = res.events.filter(
            (e) => e.type === 'STARTUP_CHOSEN',
          );
          expect(chosenEvents).toHaveLength(2);
          if (chosenEvents[1].type === 'STARTUP_CHOSEN') {
            expect(chosenEvents[1].isLastCard).toBe(true);
            expect(chosenEvents[1].autoAssigned).toBe(true);
          }
        }
      }

      // Nothing left over; every player has exactly 1 Start-Up Asset
      expect(session.state.startupPool.every((s) => s.picked)).toBe(true);
      for (const p of session.state.players) {
        expect(p.assets).toHaveLength(1);
      }
    },
  );

  it('draws industries uniformly across 100,000 simulated pools', () => {
    const rng = createSeededRng(777);
    const counts = new Map<string, number>();
    for (const s of catalog.startupAssets) counts.set(s.id, 0);

    const numPools = 100_000;
    let totalCards = 0;
    for (let i = 0; i < numPools; i++) {
      const n = 2 + (i % 9); // 2..10
      const pool = buildBlindStartupPool(n, catalog.startupAssets, rng);
      if (pool.length !== n) {
        throw new Error(`Expected pool length ${n}, got ${pool.length}`);
      }
      for (const id of pool) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
        totalCards += 1;
      }
    }

    const expectedShare = 1 / catalog.startupAssets.length; // 0.20
    for (const [, count] of counts.entries()) {
      const freq = count / totalCards;
      expect(freq).toBeGreaterThan(expectedShare - 0.005);
      expect(freq).toBeLessThan(expectedShare + 0.005);
    }
  });
});

describe('WebSocket Payload Security, Simultaneous Reveals, 20s Timeout & Mid-Pick Reconnect', () => {
  it('never leaks unpicked card identities over WebSocket and reveals identical picks to all clients', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-ws-'));
    tempDirs.push(dir);
    const db = new GameDatabase(path.join(dir, 'ws.sqlite'));
    db.seedCardDefinitions(catalog);

    const httpServer = http.createServer();
    const io = new Server(httpServer);

    const rm = new RoomManager(catalog, config, db, {
      onRoomUpdated: (code, state) => io.to(code).emit('room:state', state),
      onGameEvents: (code, state, events) =>
        io.to(code).emit('game:update', { state, events }),
      onPlayerAutoPlayed: () => {},
    });

    io.on('connection', (socket) => {
      socket.on('room:create', (p, ack) => {
        const res = rm.createRoom({ socketId: socket.id, ...p });
        socket.join(res.roomState.roomCode);
        ack({ ok: true, data: res });
      });
      socket.on('room:join', (p, ack) => {
        const res = rm.joinRoom({ socketId: socket.id, ...p });
        socket.join(res.roomState.roomCode);
        ack({ ok: true, data: res });
      });
      socket.on('room:toggleReady', (ack) => {
        rm.toggleReady(socket.id);
        ack({ ok: true });
      });
      socket.on('room:updateSettings', (patch, ack) => {
        rm.updateSettings(socket.id, patch);
        ack({ ok: true });
      });
      socket.on('room:start', (ack) => {
        rm.startGame(socket.id);
        ack({ ok: true });
      });
      socket.on('game:action', (payload, ack) => {
        rm.handleAction(socket.id, payload);
        ack({ ok: true });
      });
    });

    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const port = (httpServer.address() as { port: number }).port;
    const url = `http://localhost:${port}`;

    const clients: Socket[] = [
      ioClient(url),
      ioClient(url),
      ioClient(url),
    ];
    await Promise.all(
      clients.map((c) => new Promise<void>((res) => c.on('connect', res))),
    );

    const updates: Array<Array<{ state: RoomState; events: GameAnimationEvent[] }>> =
      [[], [], []];
    clients.forEach((c, idx) => {
      c.on('game:update', (payload) => updates[idx].push(payload));
    });

    const emitAck = (sock: Socket, ev: string, payload?: unknown) =>
      new Promise<any>((res) =>
        payload !== undefined
          ? sock.emit(ev, payload, res)
          : sock.emit(ev, res),
      );

    const created = await emitAck(clients[0], 'room:create', {
      name: 'P1',
      avatar: 'frog',
    });
    const code = created.data.roomState.roomCode;
    await emitAck(clients[0], 'room:updateSettings', {
      startingPlayerId: created.data.playerId,
    });
    await emitAck(clients[1], 'room:join', {
      roomCode: code,
      name: 'P2',
      avatar: 'jazz',
    });
    await emitAck(clients[2], 'room:join', {
      roomCode: code,
      name: 'P3',
      avatar: 'diva',
    });
    await emitAck(clients[1], 'room:toggleReady');
    await emitAck(clients[2], 'room:toggleReady');
    await emitAck(clients[0], 'room:start');

    await new Promise((r) => setTimeout(r, 80));

    // Inspect initial WebSocket payload for all 3 clients: NO unpicked cardId anywhere!
    for (let i = 0; i < 3; i++) {
      const initial = updates[i][0].state.game!;
      expect(initial.startupPool).toHaveLength(3);
      for (const slot of initial.startupPool) {
        expect(slot.picked).toBe(false);
        expect('cardId' in slot).toBe(false);
      }
    }

    // P1 picks slot 0 -> all 3 clients get the same cardId for slot 0, slots 1 & 2 remain hidden
    await emitAck(clients[0], 'game:action', {
      type: 'CHOOSE_STARTUP_SLOT',
      slotIndex: 0,
    });
    await new Promise((r) => setTimeout(r, 80));

    const revealedCards = updates.map((u) => {
      const ev = u[1].events.find((e) => e.type === 'STARTUP_CHOSEN');
      return ev?.type === 'STARTUP_CHOSEN' ? ev.cardId : null;
    });
    expect(revealedCards[0]).toBeTruthy();
    expect(revealedCards[1]).toBe(revealedCards[0]);
    expect(revealedCards[2]).toBe(revealedCards[0]);

    for (let i = 0; i < 3; i++) {
      const pool = updates[i][1].state.game!.startupPool;
      expect(pool[0].picked).toBe(true);
      expect(pool[1].picked).toBe(false);
      expect('cardId' in pool[1]).toBe(false);
      expect(pool[2].picked).toBe(false);
      expect('cardId' in pool[2]).toBe(false);
    }

    clients.forEach((c) => c.disconnect());
    await new Promise<void>((r) => io.close(() => r()));
    db.close();
  });

  it('does NOT time out a connected picker, auto-picks a disconnected picker after grace period, and restores mid-pick state on reconnect', () => {
    vi.useFakeTimers();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-to-'));
    tempDirs.push(dir);
    const db = new GameDatabase(path.join(dir, 'to.sqlite'));
    db.seedCardDefinitions(catalog);

    const rm = new RoomManager(catalog, config, db, {
      onRoomUpdated: () => {},
      onGameEvents: () => {},
      onPlayerAutoPlayed: () => {},
    });

    const p1 = rm.createRoom({ socketId: 's1', name: 'P1', avatar: 'frog' });
    const p2 = rm.joinRoom({
      roomCode: p1.roomState.roomCode,
      socketId: 's2',
      name: 'P2',
      avatar: 'jazz',
    });
    const p3 = rm.joinRoom({
      roomCode: p1.roomState.roomCode,
      socketId: 's3',
      name: 'P3',
      avatar: 'diva',
    });
    const p4 = rm.joinRoom({
      roomCode: p1.roomState.roomCode,
      socketId: 's4',
      name: 'P4',
      avatar: 'chef',
    });
    rm.updateSettings('s1', { startingPlayerId: p1.playerId });
    rm.toggleReady('s2');
    rm.toggleReady('s3');
    rm.toggleReady('s4');
    rm.startGame('s1');

    // Connected picker has NO Start-Up timer even after 120 seconds!
    let room = rm.getRoomStateForPublicCheck(p1.roomState.roomCode)!;
    expect(room.game!.turnDeadlineAt).toBeNull();
    vi.advanceTimersByTime(120_000);
    room = rm.getRoomStateForPublicCheck(p1.roomState.roomCode)!;
    expect(room.game!.players[0].assets).toHaveLength(0);
    expect(room.game!.players[room.game!.setupPickerIndex].id).toBe(p1.playerId);

    // Now P1 disconnects -> after 60s grace period, server auto-picks a random card and reveals it!
    rm.handleDisconnect('s1');
    vi.advanceTimersByTime(61_000);
    room = rm.getRoomStateForPublicCheck(p1.roomState.roomCode)!;
    expect(room.game!.players[0].assets).toHaveLength(1);
    expect(room.game!.startupPool.filter((s) => !s.picked)).toHaveLength(3);
    expect(room.game!.players[room.game!.setupPickerIndex].id).toBe(p2.playerId);

    // P2 disconnects & reconnects mid-pick -> exact state restored with unpicked slots still hidden
    rm.handleDisconnect('s2');
    const reconnected = rm.reconnectPlayer({
      roomCode: p1.roomState.roomCode,
      reconnectToken: p2.reconnectToken,
      socketId: 's2-rejoined',
    });
    expect(reconnected.roomState.game!.setupPickerIndex).toBe(1);
    const hidden = reconnected.roomState.game!.startupPool.filter(
      (s) => !s.picked,
    );
    expect(hidden).toHaveLength(3);
    for (const s of hidden) {
      expect(s.cardId).toBeUndefined();
    }
    expect(p3.playerId && p4.playerId).toBeTruthy();

    db.close();
  });
});

describe('Stock Certificate Animation Templates & Multi-Stock Payout Ordering', () => {
  it('defines dedicated verified stock keys and default industry templates for all 5 industries', () => {
    const athletic = catalog.byAssetId['stock_athletic_shoe'];
    const book = catalog.byAssetId['stock_book_publisher'];
    const record = catalog.byAssetId['stock_record_label'];

    expect(athletic.animationKey).toBe('athletic_shoe_dash');
    expect(athletic.animationTheme).toBe('red');
    expect(book.animationKey).toBe('book_publisher_pages');
    expect(book.animationTheme).toBe('pink');
    expect(record.animationKey).toBe('record_label_vinyl');
    expect(record.animationTheme).toBe('pink');

    const stocks = catalog.goldAssets.filter((c) => c.cardType === 'STOCK');
    for (const st of stocks) {
      expect(st.animationKey).toBeTruthy();
      expect(st.animationTheme).toBeTruthy();
    }

    // Verify all 5 industries have default stock templates
    const byKey = new Set(stocks.map((s) => s.animationKey));
    expect(byKey.has('default_sports')).toBe(true);
    expect(byKey.has('default_food')).toBe(true);
    expect(byKey.has('default_travel')).toBe(true);
    expect(byKey.has('default_entertainment')).toBe(true);
    expect(byKey.has('default_technology')).toBe(true);
  });

  it('sequences multiple stocks across players in roller-first clockwise order without altering amounts', () => {
    const { session } = createGameSession({
      roomCode: 'MSTK1',
      players: makePlayers(3),
      settings: blindSettings({ startUpMode: 'classic_face_up' }),
      catalog,
      config,
      rng: createSeededRng(88),
    });

    // Skip classic setup manually
    session.state.players[0].assets.push({
      instanceId: 'su1',
      cardId: 'startup_drone_racing',
    });
    session.state.players[1].assets.push({
      instanceId: 'su2',
      cardId: 'startup_food_fleet',
    });
    session.state.players[2].assets.push({
      instanceId: 'su3',
      cardId: 'startup_luxury_limo',
    });
    session.state.phase = 'BUY_OR_PASS';
    session.state.activePlayerIndex = 0;

    // P1 buys Book Publisher ($30Z) -> emits ASSET_BOUGHT for Stock buy-stamp animation
    session.state.players[0].bills = { 10: 3, 5: 0, 1: 0 };
    session.state.players[0].cash = 30;
    session.state.market[0] = {
      instanceId: 'buy-book',
      cardId: 'stock_book_publisher',
    };
    const buyRes = buyMarketAsset(session, 'p1', 0);
    expect(
      buyRes.events.some(
        (e) => e.type === 'ASSET_BOUGHT' && e.cardId === 'stock_book_publisher',
      ),
    ).toBe(true);

    // Give P2 Record Label ($100Z) and P1 Streaming Network ($80Z) -> both Entertainment!
    session.state.players[0].assets.push({
      instanceId: 'st-p1-stream',
      cardId: 'stock_streaming_network',
    });
    session.state.players[1].assets.push({
      instanceId: 'st-p2-rec',
      cardId: 'stock_record_label',
    });

    // P2 is active roller (index 1); rolls Entertainment (index 3)
    session.state.activePlayerIndex = 1;
    session.state.phase = 'TURN_START';
    session.rng = createScriptedRng([1, 2, 3, 5, 6, 3]);
    const rollRes = rollInitialDice(session, 'p2');

    const payoutEv = rollRes.events.find((e) => e.type === 'INDUSTRY_PAYOUT');
    expect(payoutEv?.type).toBe('INDUSTRY_PAYOUT');
    if (payoutEv?.type === 'INDUSTRY_PAYOUT') {
      // Roller P2 collects first ($100Z), then clockwise P1 collects ($60 + $80 + $5 bonus = $145Z)
      expect(payoutEv.payouts.map((p) => p.playerId)).toEqual(['p2', 'p1']);
      expect(payoutEv.payouts[0].paid).toBe(100);
      expect(payoutEv.payouts[0].discardedStocks).toHaveLength(1);
      expect(payoutEv.payouts[1].paid).toBe(145);
      expect(payoutEv.payouts[1].discardedStocks).toHaveLength(2);
    }
  });
});
