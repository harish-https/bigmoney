import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadGameData } from '../src/server/dataLoader.js';
import { GameDatabase } from '../src/server/db.js';
import { RoomManager } from '../src/server/roomManager.js';

const { catalog, config } = loadGameData();
const tempDirs: string[] = [];

function createTestContext() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bigmoney-test-'));
  tempDirs.push(dir);
  const db = new GameDatabase(path.join(dir, 'test.sqlite'));
  db.seedCardDefinitions(catalog);

  const broadcasts: string[] = [];
  const rm = new RoomManager(catalog, config, db, {
    onRoomUpdated: (code) => broadcasts.push(`room:${code}`),
    onGameEvents: (code) => broadcasts.push(`game:${code}`),
    onPlayerAutoPlayed: (code, pid) => broadcasts.push(`auto:${code}:${pid}`),
  });

  return { db, rm, broadcasts };
}

afterEach(() => {
  vi.useRealTimers();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('RoomManager, Reconnect Grace Period, Host Migration & Anti-Duplicate Protection', () => {
  it('creates 5-char room, joins, migrates host on leave, and prevents duplicate actions', () => {
    const { db, rm } = createTestContext();

    const host = rm.createRoom({ socketId: 'sock-1', name: 'Alice', avatar: 'frog' });
    expect(host.roomState.roomCode).toHaveLength(5);

    const p2 = rm.joinRoom({
      roomCode: host.roomState.roomCode,
      socketId: 'sock-2',
      name: 'Bob',
      avatar: 'tycoon',
    });
    expect(p2.roomState.players).toHaveLength(2);

    // Host updates settings
    rm.updateSettings('sock-1', {
      assetSoldOutEndsGame: false,
      startUpMode: 'classic_face_up',
      startingPlayerId: host.playerId,
    });

    // Non-host cannot start
    rm.toggleReady('sock-2');
    expect(() => rm.startGame('sock-2')).toThrow();

    // Host starts game
    rm.startGame('sock-1');
    const started = rm.getRoomStateForPublicCheck(host.roomState.roomCode)!;
    expect(started.status).toBe('IN_GAME');
    expect(started.game?.phase).toBe('SETUP_STARTUP_CHOICE');

    // Duplicate actionId is safely ignored without mutating twice
    const actionId = 'dedup-pick-1';
    const firstCard = started.game!.availableStartupIds[0];
    rm.handleAction('sock-1', { type: 'CHOOSE_STARTUP', cardId: firstCard, actionId });
    rm.handleAction('sock-1', { type: 'CHOOSE_STARTUP', cardId: firstCard, actionId });
    const afterPick = rm.getRoomStateForPublicCheck(host.roomState.roomCode)!;
    expect(afterPick.game!.players[0].assets).toHaveLength(1);
    expect(afterPick.game!.players[1].assets).toHaveLength(0);

    // Host leaves mid-game -> host migrates automatically to Bob!
    rm.leaveRoom('sock-1');
    const afterLeave = rm.getRoomStateForPublicCheck(host.roomState.roomCode)!;
    expect(afterLeave.hostId).toBe(p2.playerId);

    // Verify SQLite transactions persisted
    const txs = db.getGameTransactions(afterLeave.game!.gameId);
    expect(txs.length).toBeGreaterThanOrEqual(2);

    db.close();
  });

  it('auto-plays disconnected player after 60s grace period and restores state on reconnect', () => {
    vi.useFakeTimers();
    const { db, rm } = createTestContext();

    const p1 = rm.createRoom({ socketId: 's1', name: 'Froggy', avatar: 'frog' });
    const p2 = rm.joinRoom({
      roomCode: p1.roomState.roomCode,
      socketId: 's2',
      name: 'Max',
      avatar: 'jazz',
    });
    rm.updateSettings('s1', { startingPlayerId: p1.playerId });
    rm.toggleReady('s2');
    rm.startGame('s1');

    // p1 disconnects during their Start-Up choice
    rm.handleDisconnect('s1');
    let room = rm.getRoomStateForPublicCheck(p1.roomState.roomCode)!;
    expect(room.game!.players[0].connected).toBe(false);
    expect(room.game!.players[0].autoPlayed).toBe(false);

    // Advance 61 seconds -> grace period expires -> p1 becomes autoPlayed and auto-picks Start-Up
    vi.advanceTimersByTime(61_000);
    room = rm.getRoomStateForPublicCheck(p1.roomState.roomCode)!;
    expect(room.game!.players[0].autoPlayed).toBe(true);
    expect(room.game!.players[0].assets).toHaveLength(1);

    // p1 reconnects with their reconnectToken on a new socket -> full state restored & autoPlayed cleared
    const rejoined = rm.reconnectPlayer({
      roomCode: p1.roomState.roomCode,
      reconnectToken: p1.reconnectToken,
      socketId: 's1-new',
    });
    expect(rejoined.playerId).toBe(p1.playerId);
    expect(rejoined.roomState.game!.players[0].connected).toBe(true);
    expect(rejoined.roomState.game!.players[0].autoPlayed).toBe(false);
    expect(p2.playerId).toBeTruthy();

    db.close();
  });
});
