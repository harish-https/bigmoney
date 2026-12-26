import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import { loadGameData } from './dataLoader.js';
import { GameDatabase } from './db.js';
import { RoomManager } from './roomManager.js';
import type { GameSettings } from '../shared/types.js';

const PORT = Number(process.env.PORT || 3001);

const app = express();
app.set('trust proxy', 1);
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const { config, catalog } = loadGameData();
const db = new GameDatabase();
db.seedCardDefinitions(catalog);

const roomManager = new RoomManager(catalog, config, db, {
  onRoomUpdated: (roomCode, state) => {
    io.to(roomCode).emit('room:state', state);
  },
  onGameEvents: (roomCode, state, events) => {
    io.to(roomCode).emit('game:update', { state, events });
  },
  onStartupHover: (roomCode, playerId, slotIndex) => {
    io.to(roomCode).emit('game:startupHover', { playerId, slotIndex });
  },
  onPlayerAutoPlayed: (roomCode, playerId) => {
    io.to(roomCode).emit('room:notice', {
      message: 'A disconnected player exceeded the 60s grace period and is now auto-played.',
      playerId,
    });
  },
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, game: config.meta.gameTitle });
});

app.get('/api/catalog', (_req, res) => {
  res.json({ config, catalog });
});

app.get('/api/games/:gameId/transactions', (req, res) => {
  const logs = db.getGameTransactions(req.params.gameId);
  res.json({ transactions: logs });
});

app.get('/api/rooms/:roomCode/preview', (req, res) => {
  res.json(roomManager.getRoomPreview(req.params.roomCode));
});

io.on('connection', (socket) => {
  socket.on(
    'room:create',
    (
      payload: { name: string; avatar: string },
      ack?: (res: { ok: boolean; data?: unknown; error?: string }) => void,
    ) => {
      try {
        const result = roomManager.createRoom({
          socketId: socket.id,
          name: payload?.name ?? 'Player 1',
          avatar: payload?.avatar ?? 'frog',
        });
        socket.join(result.roomState.roomCode);
        ack?.({ ok: true, data: result });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to create room.',
        });
      }
    },
  );

  socket.on(
    'room:join',
    (
      payload: { roomCode: string; name: string; avatar: string },
      ack?: (res: { ok: boolean; data?: unknown; error?: string }) => void,
    ) => {
      try {
        const result = roomManager.joinRoom({
          roomCode: payload.roomCode,
          socketId: socket.id,
          name: payload.name,
          avatar: payload.avatar,
        });
        socket.join(result.roomState.roomCode);
        ack?.({ ok: true, data: result });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to join room.',
        });
      }
    },
  );

  socket.on(
    'room:reconnect',
    (
      payload: { roomCode: string; reconnectToken: string },
      ack?: (res: { ok: boolean; data?: unknown; error?: string }) => void,
    ) => {
      try {
        const result = roomManager.reconnectPlayer({
          roomCode: payload.roomCode,
          reconnectToken: payload.reconnectToken,
          socketId: socket.id,
        });
        socket.join(result.roomState.roomCode);
        ack?.({ ok: true, data: result });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to reconnect.',
        });
      }
    },
  );

  socket.on(
    'room:leave',
    (ack?: (res: { ok: boolean }) => void) => {
      roomManager.leaveRoom(socket.id);
      ack?.({ ok: true });
    },
  );

  socket.on(
    'room:updateName',
    (
      payload: { name: string },
      ack?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      try {
        roomManager.updateName(socket.id, payload?.name ?? '');
        ack?.({ ok: true });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to update name.',
        });
      }
    },
  );

  socket.on(
    'room:toggleReady',
    (ack?: (res: { ok: boolean; error?: string }) => void) => {
      try {
        roomManager.toggleReady(socket.id);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to toggle ready.',
        });
      }
    },
  );

  socket.on(
    'room:updateSettings',
    (
      patch: Partial<GameSettings>,
      ack?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      try {
        roomManager.updateSettings(socket.id, patch);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to update settings.',
        });
      }
    },
  );

  socket.on(
    'room:start',
    (ack?: (res: { ok: boolean; error?: string }) => void) => {
      try {
        roomManager.startGame(socket.id);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to start game.',
        });
      }
    },
  );

  socket.on(
    'room:returnToLobby',
    (
      payload: { restartImmediately?: boolean } | undefined,
      ack?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      try {
        roomManager.returnToLobby(socket.id, Boolean(payload?.restartImmediately));
        ack?.({ ok: true });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to return to lobby.',
        });
      }
    },
  );

  socket.on(
    'game:startupHover',
    (payload: { slotIndex: number | null } | undefined) => {
      roomManager.handleStartupHover(socket.id, payload?.slotIndex ?? null);
    },
  );

  socket.on(
    'game:action',
    (
      payload: Parameters<RoomManager['handleAction']>[1],
      ack?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      try {
        roomManager.handleAction(socket.id, payload);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Invalid game action.',
        });
      }
    },
  );

  socket.on('disconnect', () => {
    roomManager.handleDisconnect(socket.id);
  });
});

// Serve built client in production
const clientDist = path.resolve(process.cwd(), 'dist', 'client');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Big Money server listening on http://0.0.0.0:${PORT}`);
});
