import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  GameAnimationEvent,
  GameSettings,
  RoomState,
} from '../shared/types';
import { CARD_CATALOG, GAME_CONFIG } from './data/catalog';
import { IntroPage } from './components/IntroPage';
import { LobbyPage } from './components/LobbyPage';
import { GameBoardRoom } from './components/GameBoardRoom';
import { soundEngine } from './utils/sound';

const SESSION_STORAGE_KEY = 'big_money_reconnect_session_v1';
const INTRO_SEEN_KEY = 'big_money_intro_seen_v1';

interface SavedSession {
  roomCode: string;
  playerId: string;
  reconnectToken: string;
  name: string;
}

function readSavedSession(): SavedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSession;
    if (parsed?.roomCode && parsed?.reconnectToken) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function App() {
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(INTRO_SEEN_KEY) !== '1';
  });
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [soundEnabled, setSoundEnabled] = useState(false);

  const [room, setRoom] = useState<RoomState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [savedSession, setSavedSession] = useState<SavedSession | null>(() =>
    readSavedSession(),
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastEvents, setLastEvents] = useState<GameAnimationEvent[]>([]);
  const [eventSeq, setEventSeq] = useState(0);

  const socketRef = useRef<Socket | null>(null);

  const initialRoomCode = (() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').toUpperCase().slice(0, 5);
  })();

  useEffect(() => {
    soundEngine.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (reducedMotion) {
      document.documentElement.classList.add('reduced-motion');
    } else {
      document.documentElement.classList.remove('reduced-motion');
    }
  }, [reducedMotion]);

  useEffect(() => {
    const socket = io({
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      const saved = readSavedSession();
      if (saved) {
        socket.emit(
          'room:reconnect',
          { roomCode: saved.roomCode, reconnectToken: saved.reconnectToken },
          (res: {
            ok: boolean;
            data?: { roomState: RoomState; playerId: string };
          }) => {
            if (res?.ok && res.data) {
              setRoom(res.data.roomState);
              setMyPlayerId(res.data.playerId);
              setShowIntro(false);
              setErrorMessage(null);
            }
          },
        );
      }
    });

    socket.on('room:state', (nextRoom: RoomState) => {
      setRoom(nextRoom);
    });

    socket.on(
      'game:update',
      (payload: { state: RoomState; events: GameAnimationEvent[] }) => {
        setRoom(payload.state);
        setLastEvents(payload.events);
        setEventSeq((n) => n + 1);
      },
    );

    socket.on('room:notice', (notice: { message: string }) => {
      setErrorMessage(notice.message);
      setTimeout(() => setErrorMessage(null), 5000);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const persistSession = (s: SavedSession | null) => {
    setSavedSession(s);
    try {
      if (s) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(s));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleCreateRoom = useCallback((name: string, avatar: string) => {
    setErrorMessage(null);
    socketRef.current?.emit(
      'room:create',
      { name, avatar },
      (res: {
        ok: boolean;
        data?: {
          roomState: RoomState;
          playerId: string;
          reconnectToken: string;
        };
        error?: string;
      }) => {
        if (!res?.ok || !res.data) {
          setErrorMessage(res?.error ?? 'Could not create room.');
          return;
        }
        setRoom(res.data.roomState);
        setMyPlayerId(res.data.playerId);
        persistSession({
          roomCode: res.data.roomState.roomCode,
          playerId: res.data.playerId,
          reconnectToken: res.data.reconnectToken,
          name,
        });
      },
    );
  }, []);

  const handleJoinRoom = useCallback(
    (roomCode: string, name: string, avatar: string) => {
      setErrorMessage(null);
      socketRef.current?.emit(
        'room:join',
        { roomCode, name, avatar },
        (res: {
          ok: boolean;
          data?: {
            roomState: RoomState;
            playerId: string;
            reconnectToken: string;
          };
          error?: string;
        }) => {
          if (!res?.ok || !res.data) {
            setErrorMessage(res?.error ?? 'Could not join room.');
            return;
          }
          setRoom(res.data.roomState);
          setMyPlayerId(res.data.playerId);
          persistSession({
            roomCode: res.data.roomState.roomCode,
            playerId: res.data.playerId,
            reconnectToken: res.data.reconnectToken,
            name,
          });
        },
      );
    },
    [],
  );

  const handleReconnectSaved = useCallback(() => {
    if (!savedSession) return;
    setErrorMessage(null);
    socketRef.current?.emit(
      'room:reconnect',
      {
        roomCode: savedSession.roomCode,
        reconnectToken: savedSession.reconnectToken,
      },
      (res: {
        ok: boolean;
        data?: { roomState: RoomState; playerId: string };
        error?: string;
      }) => {
        if (!res?.ok || !res.data) {
          setErrorMessage(res?.error ?? 'Reconnect failed.');
          persistSession(null);
          return;
        }
        setRoom(res.data.roomState);
        setMyPlayerId(res.data.playerId);
      },
    );
  }, [savedSession]);

  const handleLeaveRoom = useCallback(() => {
    socketRef.current?.emit('room:leave');
    setRoom(null);
    setMyPlayerId(null);
    persistSession(null);
  }, []);

  const emitAction = useCallback(
    (payload: Record<string, unknown>) => {
      const actionId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      socketRef.current?.emit(
        'game:action',
        { ...payload, actionId },
        (res: { ok: boolean; error?: string }) => {
          if (res && !res.ok && res.error) {
            setErrorMessage(res.error);
            setTimeout(() => setErrorMessage(null), 3500);
          }
        },
      );
    },
    [],
  );

  const handleToggleReady = () => {
    socketRef.current?.emit('room:toggleReady');
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    socketRef.current?.emit('room:updateSettings', patch);
  };

  const handleStartGame = () => {
    socketRef.current?.emit('room:start', (res: { ok: boolean; error?: string }) => {
      if (res && !res.ok && res.error) {
        setErrorMessage(res.error);
      }
    });
  };

  const handleReturnToLobby = (restartImmediately: boolean) => {
    socketRef.current?.emit('room:returnToLobby', { restartImmediately });
  };

  const finishIntro = () => {
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      // Ignore storage failures
    }
    setSoundEnabled(soundEngine.enabled);
    setShowIntro(false);
  };

  if (showIntro && !room) {
    return (
      <IntroPage
        reducedMotion={reducedMotion}
        onEnterLobby={finishIntro}
      />
    );
  }

  return (
    <AnimatePresence mode="wait">
      {room && room.status === 'IN_GAME' && room.game && myPlayerId ? (
        <motion.div
          key="game-room"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {errorMessage && (
            <div className="fixed bottom-4 left-4 z-50 px-4 py-2.5 rounded-xl bg-red-950 border border-red-400 text-red-100 text-xs font-bold shadow-lg">
              {errorMessage}
            </div>
          )}
          <GameBoardRoom
            game={room.game}
            myPlayerId={myPlayerId}
            isHost={room.hostId === myPlayerId}
            catalog={CARD_CATALOG}
            config={GAME_CONFIG}
            lastEvents={lastEvents}
            eventSeq={eventSeq}
            reducedMotion={reducedMotion}
            soundEnabled={soundEnabled}
            onToggleReducedMotion={() => setReducedMotion((v) => !v)}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            onLeaveRoom={handleLeaveRoom}
            onChooseStartup={(cardId) =>
              emitAction({ type: 'CHOOSE_STARTUP', cardId })
            }
            onRollInitial={() => emitAction({ type: 'ROLL_INITIAL' })}
            onToggleKeepDie={(dieIndex) =>
              emitAction({ type: 'TOGGLE_KEEP_DIE', dieIndex })
            }
            onRerollNumberDice={() => emitAction({ type: 'REROLL_NUMBER_DICE' })}
            onCollectNumberDice={() => emitAction({ type: 'COLLECT_NUMBER_DICE' })}
            onSubmitBizChoice={(choiceId, selection) =>
              emitAction({ type: 'SUBMIT_BIZ_CHOICE', choiceId, selection })
            }
            onBuyMarketAsset={(slotIndex) =>
              emitAction({ type: 'BUY_ASSET', slotIndex })
            }
            onPassBuyTurn={() => emitAction({ type: 'PASS_BUY' })}
            onPlayAgain={() => handleReturnToLobby(true)}
            onBackToLobby={() => handleReturnToLobby(false)}
          />
        </motion.div>
      ) : (
        <motion.div
          key="lobby"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <LobbyPage
            room={room}
            myPlayerId={myPlayerId}
            initialRoomCode={initialRoomCode}
            savedSession={savedSession}
            errorMessage={errorMessage}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onReconnectSaved={handleReconnectSaved}
            onLeaveRoom={handleLeaveRoom}
            onToggleReady={handleToggleReady}
            onUpdateSettings={handleUpdateSettings}
            onStartGame={handleStartGame}
            reducedMotion={reducedMotion}
            onToggleReducedMotion={() => setReducedMotion((v) => !v)}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((v) => !v)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default App;
