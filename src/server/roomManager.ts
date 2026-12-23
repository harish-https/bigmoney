import { randomInt, randomUUID } from 'node:crypto';
import {
  getDefaultSeatName,
  MAX_PLAYERS,
  MIN_PLAYERS,
} from '../shared/constants.js';
import type {
  CardCatalog,
  GameAnimationEvent,
  GameConfigData,
  GameSettings,
  RoomPlayerInfo,
  RoomState,
} from '../shared/types.js';
import type { GameDatabase } from './db.js';
import {
  autoPlayStep,
  buyMarketAsset,
  chooseStartupAsset,
  chooseStartupSlot,
  collectNumberDice,
  createGameSession,
  passBuyTurn,
  rerollNumberDice,
  rollInitialDice,
  submitPendingChoice,
  toggleKeepDie,
  type EngineActionResult,
  type ServerGameSession,
} from './engine/gameEngine.js';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DISCONNECT_GRACE_MS = 60_000;

interface ManagedPlayer extends RoomPlayerInfo {
  reconnectToken: string;
  socketId: string | null;
  disconnectTimer: NodeJS.Timeout | null;
}

interface ManagedRoom {
  roomCode: string;
  hostId: string;
  status: 'LOBBY' | 'IN_GAME';
  players: ManagedPlayer[];
  settings: GameSettings;
  session: ServerGameSession | null;
  processedActionIds: Set<string>;
  turnTimer: NodeJS.Timeout | null;
  autoPlayTimer: NodeJS.Timeout | null;
}

export interface RoomBroadcastCallbacks {
  onRoomUpdated: (roomCode: string, state: RoomState) => void;
  onGameEvents: (
    roomCode: string,
    state: RoomState,
    events: GameAnimationEvent[],
  ) => void;
  onStartupHover?: (
    roomCode: string,
    playerId: string,
    slotIndex: number | null,
  ) => void;
  onPlayerAutoPlayed: (roomCode: string, playerId: string) => void;
}

function defaultSettings(): GameSettings {
  return {
    assetSoldOutEndsGame: true, // Custom rule, default ON
    duplicatesAllowed: true, // House rule: fill deck with extra copies, default ON
    startUpMode: 'blind_pick', // Default blind pick
    turnTimerSeconds: null,
    soundEnabledByDefault: true,
    startingPlayerId: null,
  };
}

export class RoomManager {
  private rooms = new Map<string, ManagedRoom>();
  private tokenIndex = new Map<
    string,
    { roomCode: string; playerId: string }
  >();
  private socketIndex = new Map<
    string,
    { roomCode: string; playerId: string }
  >();

  constructor(
    private catalog: CardCatalog,
    private config: GameConfigData,
    private db: GameDatabase,
    private callbacks: RoomBroadcastCallbacks,
  ) {}

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 5; i++) {
        code += ROOM_ALPHABET[randomInt(0, ROOM_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Could not generate unique room code.');
  }

  private toRoomState(room: ManagedRoom): RoomState {
    return {
      roomCode: room.roomCode,
      hostId: room.hostId,
      status: room.status,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        ready: p.ready,
        isHost: p.isHost,
        connected: p.connected,
        seatIndex: p.seatIndex,
      })),
      settings: { ...room.settings },
      game: room.session ? structuredClone(room.session.state) : null,
    };
  }

  private persistRoom(room: ManagedRoom): void {
    this.db.saveRoom(this.toRoomState(room));
  }

  private clearRoomTimers(room: ManagedRoom): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    if (room.autoPlayTimer) {
      clearTimeout(room.autoPlayTimer);
      room.autoPlayTimer = null;
    }
  }

  private scheduleTimersForState(room: ManagedRoom): void {
    this.clearRoomTimers(room);
    const session = room.session;
    if (!session || session.state.phase === 'GAME_OVER') return;

    const { state } = session;

    // Check if current actor is auto-played (disconnected past grace period)
    let actorAutoPlayed = false;
    if (state.phase === 'SETUP_STARTUP_CHOICE') {
      const picker = state.players[state.setupPickerIndex];
      actorAutoPlayed = Boolean(picker?.autoPlayed);
    } else if (state.phase === 'BIZ_NEWS_CHOICE') {
      const pending = state.pendingChoices[0];
      const target = state.players.find((p) => p.id === pending?.playerId);
      actorAutoPlayed = Boolean(target?.autoPlayed);
    } else {
      const active = state.players[state.activePlayerIndex];
      actorAutoPlayed = Boolean(active?.autoPlayed);
    }

    if (actorAutoPlayed) {
      room.autoPlayTimer = setTimeout(() => {
        this.runAutoPlay(room.roomCode);
      }, 750);
      return;
    }

    // Otherwise apply optional host turn timer
    if (state.turnDeadlineAt) {
      const delay = Math.max(250, state.turnDeadlineAt - Date.now());
      room.turnTimer = setTimeout(() => {
        this.runAutoPlay(room.roomCode);
      }, delay);
    }
  }

  private runAutoPlay(roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (!room || !room.session) return;
    const res = autoPlayStep(room.session);
    if (!res) return;

    this.db.saveGameSnapshot(res.state, res.newLogs, res.events);
    this.callbacks.onGameEvents(roomCode, this.toRoomState(room), res.events);
    this.scheduleTimersForState(room);
  }

  private migrateHostIfNeeded(room: ManagedRoom): void {
    const currentHost = room.players.find((p) => p.id === room.hostId);
    if (currentHost && currentHost.connected) return;

    const candidate =
      room.players.find((p) => p.connected && p.id !== room.hostId) ??
      room.players[0];
    if (!candidate) return;

    room.hostId = candidate.id;
    for (const p of room.players) {
      p.isHost = p.id === candidate.id;
    }
  }

  createRoom(params: {
    socketId: string;
    name: string;
    avatar: string;
  }): {
    roomState: RoomState;
    playerId: string;
    reconnectToken: string;
  } {
    const cleanName = params.name.trim().slice(0, 20) || 'Player 1';
    const roomCode = this.generateRoomCode();
    const playerId = randomUUID();
    const reconnectToken = randomUUID();

    this.db.upsertUser({
      id: playerId,
      displayName: cleanName,
      avatar: params.avatar,
      reconnectToken,
    });

    const host: ManagedPlayer = {
      id: playerId,
      name: cleanName,
      avatar: params.avatar,
      ready: true,
      isHost: true,
      connected: true,
      seatIndex: 0,
      reconnectToken,
      socketId: params.socketId,
      disconnectTimer: null,
    };

    const room: ManagedRoom = {
      roomCode,
      hostId: playerId,
      status: 'LOBBY',
      players: [host],
      settings: defaultSettings(),
      session: null,
      processedActionIds: new Set(),
      turnTimer: null,
      autoPlayTimer: null,
    };

    this.rooms.set(roomCode, room);
    this.tokenIndex.set(reconnectToken, { roomCode, playerId });
    this.socketIndex.set(params.socketId, { roomCode, playerId });
    this.persistRoom(room);

    return {
      roomState: this.toRoomState(room),
      playerId,
      reconnectToken,
    };
  }

  joinRoom(params: {
    roomCode: string;
    socketId: string;
    name: string;
    avatar: string;
  }): {
    roomState: RoomState;
    playerId: string;
    reconnectToken: string;
  } {
    const code = params.roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      throw new Error(`Room "${code}" not found.`);
    }
    if (room.status !== 'LOBBY') {
      throw new Error('Game already in progress. Use your reconnect link/token to rejoin.');
    }
    if (room.players.length >= MAX_PLAYERS) {
      throw new Error(`Room is full (maximum ${MAX_PLAYERS} players).`);
    }

    const cleanName =
      params.name.trim().slice(0, 20) || getDefaultSeatName(room.players.length);
    const playerId = randomUUID();
    const reconnectToken = randomUUID();

    this.db.upsertUser({
      id: playerId,
      displayName: cleanName,
      avatar: params.avatar,
      reconnectToken,
    });

    const player: ManagedPlayer = {
      id: playerId,
      name: cleanName,
      avatar: params.avatar,
      ready: false,
      isHost: false,
      connected: true,
      seatIndex: room.players.length,
      reconnectToken,
      socketId: params.socketId,
      disconnectTimer: null,
    };

    room.players.push(player);
    this.tokenIndex.set(reconnectToken, { roomCode: code, playerId });
    this.socketIndex.set(params.socketId, { roomCode: code, playerId });
    this.persistRoom(room);

    const state = this.toRoomState(room);
    this.callbacks.onRoomUpdated(code, state);

    return {
      roomState: state,
      playerId,
      reconnectToken,
    };
  }

  reconnectPlayer(params: {
    roomCode: string;
    reconnectToken: string;
    socketId: string;
  }): {
    roomState: RoomState;
    playerId: string;
  } {
    const entry = this.tokenIndex.get(params.reconnectToken);
    const code = params.roomCode.trim().toUpperCase();
    if (!entry || entry.roomCode !== code) {
      throw new Error('Reconnect session expired or invalid.');
    }
    const room = this.rooms.get(code);
    if (!room) {
      throw new Error('Room no longer exists.');
    }
    const player = room.players.find((p) => p.id === entry.playerId);
    if (!player) {
      throw new Error('Player no longer in room.');
    }

    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    if (player.socketId) {
      this.socketIndex.delete(player.socketId);
    }

    player.socketId = params.socketId;
    player.connected = true;
    this.socketIndex.set(params.socketId, { roomCode: code, playerId: player.id });

    if (room.session) {
      const gp = room.session.state.players.find((p) => p.id === player.id);
      if (gp) {
        gp.connected = true;
        gp.autoPlayed = false;
        gp.disconnectedAt = null;
      }
      this.scheduleTimersForState(room);
    }

    this.persistRoom(room);
    const state = this.toRoomState(room);
    this.callbacks.onRoomUpdated(code, state);

    return { roomState: state, playerId: player.id };
  }

  handleDisconnect(socketId: string): void {
    const binding = this.socketIndex.get(socketId);
    if (!binding) return;
    this.socketIndex.delete(socketId);

    const room = this.rooms.get(binding.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) return;

    player.connected = false;
    player.socketId = null;

    if (room.status === 'LOBBY') {
      // In lobby, migrate host immediately if needed; keep slot for reconnect briefly or remove after grace
      this.migrateHostIfNeeded(room);
      this.persistRoom(room);
      this.callbacks.onRoomUpdated(room.roomCode, this.toRoomState(room));

      player.disconnectTimer = setTimeout(() => {
        const currentRoom = this.rooms.get(room.roomCode);
        if (!currentRoom || currentRoom.status !== 'LOBBY') return;
        const idx = currentRoom.players.findIndex((p) => p.id === player.id);
        if (idx !== -1 && !currentRoom.players[idx].connected) {
          this.removePlayerFromLobby(currentRoom, player.id);
        }
      }, DISCONNECT_GRACE_MS);
      return;
    }

    // In-game disconnect: 60-second grace period before auto-play, host migrates automatically
    if (room.session) {
      const gp = room.session.state.players.find((p) => p.id === player.id);
      if (gp) {
        gp.connected = false;
        gp.disconnectedAt = Date.now();
      }
    }
    this.migrateHostIfNeeded(room);
    this.persistRoom(room);
    this.callbacks.onRoomUpdated(room.roomCode, this.toRoomState(room));

    player.disconnectTimer = setTimeout(() => {
      const currentRoom = this.rooms.get(room.roomCode);
      if (!currentRoom || !currentRoom.session) return;
      const gp = currentRoom.session.state.players.find(
        (p) => p.id === player.id,
      );
      if (gp && !gp.connected) {
        gp.autoPlayed = true;
        this.callbacks.onPlayerAutoPlayed(currentRoom.roomCode, player.id);
        this.callbacks.onRoomUpdated(
          currentRoom.roomCode,
          this.toRoomState(currentRoom),
        );
        this.scheduleTimersForState(currentRoom);
      }
    }, DISCONNECT_GRACE_MS);
  }

  private removePlayerFromLobby(room: ManagedRoom, playerId: string): void {
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;
    const [removed] = room.players.splice(idx, 1);
    if (removed.disconnectTimer) clearTimeout(removed.disconnectTimer);
    if (removed.socketId) this.socketIndex.delete(removed.socketId);
    this.tokenIndex.delete(removed.reconnectToken);

    if (room.players.length === 0) {
      this.clearRoomTimers(room);
      this.rooms.delete(room.roomCode);
      return;
    }

    room.players.forEach((p, i) => {
      p.seatIndex = i;
    });
    if (room.hostId === playerId) {
      const nextHost =
        room.players.find((p) => p.connected) ?? room.players[0];
      room.hostId = nextHost.id;
      room.players.forEach((p) => {
        p.isHost = p.id === room.hostId;
      });
    }
    if (room.settings.startingPlayerId === playerId) {
      room.settings.startingPlayerId = null;
    }
    this.persistRoom(room);
    this.callbacks.onRoomUpdated(room.roomCode, this.toRoomState(room));
  }

  leaveRoom(socketId: string): void {
    const binding = this.socketIndex.get(socketId);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room) return;

    // If in lobby or match has ended, remove the player completely from the room
    if (
      room.status === 'LOBBY' ||
      room.session?.state.phase === 'GAME_OVER'
    ) {
      this.removePlayerFromLobby(room, binding.playerId);
      return;
    }

    // Leaving mid-game marks player disconnected & auto-played immediately and migrates host
    this.socketIndex.delete(socketId);
    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) return;
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    player.connected = false;
    player.socketId = null;
    if (room.session) {
      const gp = room.session.state.players.find((p) => p.id === player.id);
      if (gp) {
        gp.connected = false;
        gp.autoPlayed = true;
        gp.disconnectedAt = Date.now();
      }
    }
    this.migrateHostIfNeeded(room);
    this.persistRoom(room);
    this.callbacks.onRoomUpdated(room.roomCode, this.toRoomState(room));
    this.scheduleTimersForState(room);
  }

  private getBinding(socketId: string): {
    room: ManagedRoom;
    player: ManagedPlayer;
  } {
    const binding = this.socketIndex.get(socketId);
    if (!binding) throw new Error('You are not in a room.');
    const room = this.rooms.get(binding.roomCode);
    if (!room) throw new Error('Room not found.');
    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) throw new Error('Player not found.');
    return { room, player };
  }

  updateName(socketId: string, newName: string): void {
    const { room, player } = this.getBinding(socketId);
    if (room.status !== 'LOBBY') return;
    const clean = newName.trim().slice(0, 20);
    if (!clean) return;
    player.name = clean;
    this.db.upsertUser({
      id: player.id,
      displayName: clean,
      avatar: player.avatar,
      reconnectToken: player.reconnectToken,
    });
    this.persistRoom(room);
    this.callbacks.onRoomUpdated(room.roomCode, this.toRoomState(room));
  }

  toggleReady(socketId: string): void {
    const { room, player } = this.getBinding(socketId);
    if (room.status !== 'LOBBY') return;
    player.ready = !player.ready;
    this.persistRoom(room);
    this.callbacks.onRoomUpdated(room.roomCode, this.toRoomState(room));
  }

  updateSettings(socketId: string, patch: Partial<GameSettings>): void {
    const { room, player } = this.getBinding(socketId);
    if (room.status !== 'LOBBY') {
      throw new Error('Cannot change settings after the game has started.');
    }
    if (room.hostId !== player.id) {
      throw new Error('Only the host can update room settings.');
    }

    if (typeof patch.assetSoldOutEndsGame === 'boolean') {
      room.settings.assetSoldOutEndsGame = patch.assetSoldOutEndsGame;
    }
    if (patch.turnTimerSeconds === null || typeof patch.turnTimerSeconds === 'number') {
      room.settings.turnTimerSeconds =
        patch.turnTimerSeconds && patch.turnTimerSeconds > 0
          ? Math.min(180, Math.max(15, patch.turnTimerSeconds))
          : null;
    }
    if (typeof patch.soundEnabledByDefault === 'boolean') {
      room.settings.soundEnabledByDefault = patch.soundEnabledByDefault;
    }
    if (typeof patch.duplicatesAllowed === 'boolean') {
      room.settings.duplicatesAllowed = patch.duplicatesAllowed;
    }
    if (
      patch.startUpMode === 'blind_pick' ||
      patch.startUpMode === 'classic_face_up'
    ) {
      room.settings.startUpMode = patch.startUpMode;
    }
    if (patch.startingPlayerId === null || typeof patch.startingPlayerId === 'string') {
      if (
        patch.startingPlayerId === null ||
        room.players.some((p) => p.id === patch.startingPlayerId)
      ) {
        room.settings.startingPlayerId = patch.startingPlayerId;
      }
    }

    this.persistRoom(room);
    this.callbacks.onRoomUpdated(room.roomCode, this.toRoomState(room));
  }

  startGame(socketId: string): void {
    const { room, player } = this.getBinding(socketId);
    if (room.status !== 'LOBBY') {
      throw new Error('Game has already started.');
    }
    if (room.hostId !== player.id) {
      throw new Error('Only the host can start the game.');
    }
    if (room.players.length < MIN_PLAYERS) {
      throw new Error(`Need at least ${MIN_PLAYERS} players to start.`);
    }
    const notReady = room.players.filter((p) => !p.isHost && !p.ready);
    if (notReady.length > 0) {
      throw new Error('All players must be ready before starting.');
    }

    const { session, result } = createGameSession({
      roomCode: room.roomCode,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        seatIndex: p.seatIndex,
        connected: p.connected,
      })),
      settings: room.settings,
      catalog: this.catalog,
      config: this.config,
    });

    room.session = session;
    room.status = 'IN_GAME';
    room.processedActionIds.clear();
    this.persistRoom(room);
    this.db.saveGameSnapshot(result.state, result.newLogs, result.events);

    this.callbacks.onGameEvents(
      room.roomCode,
      this.toRoomState(room),
      result.events,
    );
    this.scheduleTimersForState(room);
  }

  returnToLobby(socketId: string, restartImmediately = false): void {
    const { room, player } = this.getBinding(socketId);
    if (room.hostId !== player.id) {
      throw new Error('Only the host can restart or return to lobby.');
    }
    this.clearRoomTimers(room);
    room.session = null;
    room.status = 'LOBBY';
    room.processedActionIds.clear();
    for (const p of room.players) {
      p.ready = p.isHost;
    }
    this.persistRoom(room);

    if (restartImmediately) {
      for (const p of room.players) p.ready = true;
      this.startGame(socketId);
      return;
    }

    this.callbacks.onRoomUpdated(room.roomCode, this.toRoomState(room));
  }

  performGameAction(
    socketId: string,
    actionId: string | undefined,
    runner: (session: ServerGameSession, playerId: string) => EngineActionResult,
  ): void {
    const { room, player } = this.getBinding(socketId);
    if (room.status !== 'IN_GAME' || !room.session) {
      throw new Error('No active game in this room.');
    }

    if (actionId) {
      if (room.processedActionIds.has(actionId)) {
        return; // Deduplicate identical action submissions
      }
      room.processedActionIds.add(actionId);
      if (room.processedActionIds.size > 500) {
        const first = room.processedActionIds.values().next().value;
        if (first) room.processedActionIds.delete(first);
      }
    }

    const res = runner(room.session, player.id);
    this.db.saveGameSnapshot(res.state, res.newLogs, res.events);
    this.callbacks.onGameEvents(
      room.roomCode,
      this.toRoomState(room),
      res.events,
    );
    this.scheduleTimersForState(room);
  }

  handleStartupHover(socketId: string, slotIndex: number | null): void {
    const binding = this.socketIndex.get(socketId);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room || !room.session) return;
    const { state } = room.session;
    if (
      state.phase !== 'SETUP_STARTUP_CHOICE' ||
      state.startupMode !== 'blind_pick'
    ) {
      return;
    }
    const picker = state.players[state.setupPickerIndex];
    if (!picker || picker.id !== binding.playerId) return;
    if (
      slotIndex !== null &&
      (!Number.isInteger(slotIndex) ||
        slotIndex < 0 ||
        slotIndex >= state.startupPool.length ||
        state.startupPool[slotIndex].picked)
    ) {
      return;
    }
    this.callbacks.onStartupHover?.(
      room.roomCode,
      binding.playerId,
      slotIndex,
    );
  }

  handleAction(
    socketId: string,
    payload:
      | { type: 'CHOOSE_STARTUP'; cardId: string; actionId?: string }
      | { type: 'CHOOSE_STARTUP_SLOT'; slotIndex: number; actionId?: string }
      | { type: 'ROLL_INITIAL'; actionId?: string }
      | { type: 'TOGGLE_KEEP_DIE'; dieIndex: number; actionId?: string }
      | { type: 'REROLL_NUMBER_DICE'; actionId?: string }
      | { type: 'COLLECT_NUMBER_DICE'; actionId?: string }
      | {
          type: 'SUBMIT_BIZ_CHOICE';
          choiceId: string;
          selection: string;
          actionId?: string;
        }
      | { type: 'BUY_ASSET'; slotIndex: number; actionId?: string }
      | { type: 'PASS_BUY'; actionId?: string },
  ): void {
    this.performGameAction(socketId, payload.actionId, (session, playerId) => {
      switch (payload.type) {
        case 'CHOOSE_STARTUP':
          return chooseStartupAsset(session, playerId, payload.cardId);
        case 'CHOOSE_STARTUP_SLOT':
          return chooseStartupSlot(session, playerId, payload.slotIndex);
        case 'ROLL_INITIAL':
          return rollInitialDice(session, playerId);
        case 'TOGGLE_KEEP_DIE':
          return toggleKeepDie(session, playerId, payload.dieIndex);
        case 'REROLL_NUMBER_DICE':
          return rerollNumberDice(session, playerId);
        case 'COLLECT_NUMBER_DICE':
          return collectNumberDice(session, playerId);
        case 'SUBMIT_BIZ_CHOICE':
          return submitPendingChoice(
            session,
            playerId,
            payload.choiceId,
            payload.selection,
          );
        case 'BUY_ASSET':
          return buyMarketAsset(session, playerId, payload.slotIndex);
        case 'PASS_BUY':
          return passBuyTurn(session, playerId);
      }
    });
  }

  getRoomStateForPublicCheck(roomCode: string): RoomState | null {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    return room ? this.toRoomState(room) : null;
  }

  getRoomPreview(roomCode: string): {
    exists: boolean;
    status?: 'LOBBY' | 'IN_GAME';
    takenNames: string[];
  } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { exists: false, takenNames: [] };
    return {
      exists: true,
      status: room.status,
      takenNames: room.players.map((p) => p.name),
    };
  }
}
