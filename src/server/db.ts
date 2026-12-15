import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  CardCatalog,
  GameAnimationEvent,
  GameState,
  RoomState,
  TransactionLogEntry,
} from '../shared/types.js';

export class GameDatabase {
  private db: DatabaseSync;

  constructor(dbPath = path.resolve(process.cwd(), 'data', 'bigmoney.sqlite')) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        avatar TEXT NOT NULL,
        reconnect_token TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS rooms (
        room_code TEXT PRIMARY KEY,
        host_id TEXT NOT NULL,
        status TEXT NOT NULL,
        settings_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS room_players (
        room_code TEXT NOT NULL,
        user_id TEXT NOT NULL,
        seat_index INTEGER NOT NULL,
        ready INTEGER NOT NULL DEFAULT 0,
        is_host INTEGER NOT NULL DEFAULT 0,
        connected INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (room_code, user_id)
      );

      CREATE TABLE IF NOT EXISTS games (
        game_id TEXT PRIMARY KEY,
        room_code TEXT NOT NULL,
        phase TEXT NOT NULL,
        turn_number INTEGER NOT NULL,
        active_player_id TEXT,
        end_reason TEXT,
        state_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS card_definitions (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        verification_status TEXT NOT NULL,
        definition_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS player_cards (
        instance_id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL,
        player_id TEXT NOT NULL,
        card_id TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bank (
        game_id TEXT PRIMARY KEY,
        bills_10 INTEGER NOT NULL,
        bills_5 INTEGER NOT NULL,
        bills_1 INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL,
        seq INTEGER NOT NULL,
        type TEXT NOT NULL,
        actor_player_id TEXT,
        target_player_id TEXT,
        amount INTEGER,
        bills_delta_json TEXT,
        card_id TEXT,
        note TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dice_rolls (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id TEXT NOT NULL,
        turn_number INTEGER NOT NULL,
        player_id TEXT NOT NULL,
        rolls_used INTEGER NOT NULL,
        number_dice_json TEXT NOT NULL,
        industry_die TEXT NOT NULL,
        combo_id TEXT NOT NULL,
        payout INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS biz_news_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id TEXT NOT NULL,
        turn_number INTEGER NOT NULL,
        card_id TEXT NOT NULL,
        rolled_die_seq_json TEXT NOT NULL,
        resolved_industry TEXT,
        penalties_json TEXT NOT NULL,
        discards_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
    `);
  }

  seedCardDefinitions(catalog: CardCatalog): void {
    const stmt = this.db.prepare(`
      INSERT INTO card_definitions (id, category, verification_status, definition_json)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        category = excluded.category,
        verification_status = excluded.verification_status,
        definition_json = excluded.definition_json
    `);

    for (const c of catalog.startupAssets) {
      stmt.run(c.id, 'STARTUP', c.custom ? 'CUSTOM' : 'VERIFIED', JSON.stringify(c));
    }
    for (const c of catalog.goldAssets) {
      stmt.run(c.id, c.cardType, c.custom ? 'CUSTOM' : 'VERIFIED', JSON.stringify(c));
    }
    for (const c of catalog.bizNewsCards) {
      stmt.run(c.id, 'BIZ_NEWS', c.custom ? 'CUSTOM' : 'VERIFIED', JSON.stringify(c));
    }
  }

  upsertUser(user: {
    id: string;
    displayName: string;
    avatar: string;
    reconnectToken: string;
  }): void {
    this.db
      .prepare(
        `INSERT INTO users (id, display_name, avatar, reconnect_token, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           display_name = excluded.display_name,
           avatar = excluded.avatar`,
      )
      .run(
        user.id,
        user.displayName,
        user.avatar,
        user.reconnectToken,
        Date.now(),
      );
  }

  saveRoom(room: RoomState): void {
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO rooms (room_code, host_id, status, settings_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(room_code) DO UPDATE SET
           host_id = excluded.host_id,
           status = excluded.status,
           settings_json = excluded.settings_json,
           updated_at = excluded.updated_at`,
      )
      .run(
        room.roomCode,
        room.hostId,
        room.status,
        JSON.stringify(room.settings),
        now,
        now,
      );

    this.db
      .prepare(`DELETE FROM room_players WHERE room_code = ?`)
      .run(room.roomCode);

    const insertPlayer = this.db.prepare(
      `INSERT INTO room_players (room_code, user_id, seat_index, ready, is_host, connected)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    for (const p of room.players) {
      insertPlayer.run(
        room.roomCode,
        p.id,
        p.seatIndex,
        p.ready ? 1 : 0,
        p.isHost ? 1 : 0,
        p.connected ? 1 : 0,
      );
    }
  }

  saveGameSnapshot(
    state: GameState,
    newLogs: TransactionLogEntry[],
    events: GameAnimationEvent[],
  ): void {
    const now = Date.now();
    const activeId = state.players[state.activePlayerIndex]?.id ?? null;

    this.db
      .prepare(
        `INSERT INTO games (game_id, room_code, phase, turn_number, active_player_id, end_reason, state_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(game_id) DO UPDATE SET
           phase = excluded.phase,
           turn_number = excluded.turn_number,
           active_player_id = excluded.active_player_id,
           end_reason = excluded.end_reason,
           state_json = excluded.state_json,
           updated_at = excluded.updated_at`,
      )
      .run(
        state.gameId,
        state.roomCode,
        state.phase,
        state.turnNumber,
        activeId,
        state.endReason,
        JSON.stringify(state),
        now,
        now,
      );

    this.db
      .prepare(
        `INSERT INTO bank (game_id, bills_10, bills_5, bills_1, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(game_id) DO UPDATE SET
           bills_10 = excluded.bills_10,
           bills_5 = excluded.bills_5,
           bills_1 = excluded.bills_1,
           updated_at = excluded.updated_at`,
      )
      .run(state.gameId, state.bank[10], state.bank[5], state.bank[1], now);

    this.db
      .prepare(`DELETE FROM player_cards WHERE game_id = ?`)
      .run(state.gameId);
    const insertCard = this.db.prepare(
      `INSERT INTO player_cards (instance_id, game_id, player_id, card_id)
       VALUES (?, ?, ?, ?)`,
    );
    for (const p of state.players) {
      for (const a of p.assets) {
        insertCard.run(a.instanceId, state.gameId, p.id, a.cardId);
      }
    }

    const insertTx = this.db.prepare(
      `INSERT OR IGNORE INTO transactions
       (id, game_id, seq, type, actor_player_id, target_player_id, amount, bills_delta_json, card_id, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const log of newLogs) {
      insertTx.run(
        log.id,
        state.gameId,
        log.seq,
        log.type,
        log.actorPlayerId ?? null,
        log.targetPlayerId ?? null,
        log.amount ?? null,
        log.billsDelta ? JSON.stringify(log.billsDelta) : null,
        log.cardId ?? null,
        log.note,
        log.timestamp,
      );
    }

    const insertRoll = this.db.prepare(
      `INSERT INTO dice_rolls
       (game_id, turn_number, player_id, rolls_used, number_dice_json, industry_die, combo_id, payout, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertBiz = this.db.prepare(
      `INSERT INTO biz_news_events
       (game_id, turn_number, card_id, rolled_die_seq_json, resolved_industry, penalties_json, discards_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    for (const ev of events) {
      if (ev.type === 'DICE_ROLLED') {
        insertRoll.run(
          state.gameId,
          state.turnNumber,
          ev.playerId,
          ev.rollsUsed,
          JSON.stringify(ev.numberDice),
          ev.industryDie,
          ev.evaluation.comboId,
          ev.evaluation.payout,
          now,
        );
      } else if (ev.type === 'BIZ_NEWS_TRIGGERED') {
        insertBiz.run(
          state.gameId,
          state.turnNumber,
          ev.card.id,
          JSON.stringify(ev.rolledDieSequence),
          ev.resolvedIndustry,
          JSON.stringify(ev.penalties),
          JSON.stringify(ev.discards),
          now,
        );
      }
    }
  }

  getGameTransactions(gameId: string): TransactionLogEntry[] {
    const rows = this.db
      .prepare(
        `SELECT id, seq, type, actor_player_id, target_player_id, amount, bills_delta_json, card_id, note, created_at
         FROM transactions WHERE game_id = ? ORDER BY seq ASC`,
      )
      .all(gameId) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      seq: Number(r.seq),
      type: String(r.type) as TransactionLogEntry['type'],
      actorPlayerId: r.actor_player_id ? String(r.actor_player_id) : undefined,
      targetPlayerId: r.target_player_id ? String(r.target_player_id) : undefined,
      amount: r.amount != null ? Number(r.amount) : undefined,
      billsDelta: r.bills_delta_json
        ? JSON.parse(String(r.bills_delta_json))
        : undefined,
      cardId: r.card_id ? String(r.card_id) : undefined,
      note: String(r.note),
      timestamp: Number(r.created_at),
    }));
  }

  close(): void {
    this.db.close();
  }
}
