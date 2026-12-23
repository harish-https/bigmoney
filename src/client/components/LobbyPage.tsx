import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Copy,
  Crown,
  HelpCircle,
  Link2,
  Play,
  Settings,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BASE_MAX_PLAYERS,
  MAX_PLAYERS,
  MIN_PLAYERS,
} from '../../shared/constants';
import type { GameSettings, RoomState } from '../../shared/types';
import {
  AmbientBackdrop,
  type BackgroundQuality,
} from './AmbientBackdrop';
import { HowToPlayModal } from './HowToPlayModal';
import {
  AVATAR_OPTIONS,
  QUICK_PICK_PLAYERS,
  RetroAvatar,
} from './RetroArt';

export function LobbyPage({
  room,
  myPlayerId,
  initialRoomCode,
  savedSession,
  errorMessage,
  onCreateRoom,
  onJoinRoom,
  onReconnectSaved,
  onLeaveRoom,
  onToggleReady,
  onUpdateSettings,
  onStartGame,
  reducedMotion,
  onToggleReducedMotion,
  soundEnabled,
  onToggleSound,
  bgQuality,
  onCycleBgQuality,
  onAutoDowngradeBg,
}: {
  room: RoomState | null;
  myPlayerId: string | null;
  initialRoomCode: string;
  savedSession: { roomCode: string; reconnectToken: string; name: string } | null;
  errorMessage: string | null;
  onCreateRoom: (name: string, avatar: string) => void;
  onJoinRoom: (roomCode: string, name: string, avatar: string) => void;
  onReconnectSaved: () => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onStartGame: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  bgQuality: BackgroundQuality;
  onCycleBgQuality: () => void;
  onAutoDowngradeBg: () => void;
}) {
  const [name, setName] = useState('Harine');
  const [avatar, setAvatar] = useState<string>('diva');
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [previewTakenNames, setPreviewTakenNames] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  // Preview taken names when entering a 5-char room code to join
  useEffect(() => {
    const code = joinCode.trim().toUpperCase();
    if (room || code.length !== 5) {
      setPreviewTakenNames([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/rooms/${encodeURIComponent(code)}/preview`)
      .then((r) => r.json())
      .then((data: { exists?: boolean; takenNames?: string[] }) => {
        if (!cancelled && data?.exists && Array.isArray(data.takenNames)) {
          setPreviewTakenNames(data.takenNames);
        } else if (!cancelled) {
          setPreviewTakenNames([]);
        }
      })
      .catch(() => {
        if (!cancelled) setPreviewTakenNames([]);
      });
    return () => {
      cancelled = true;
    };
  }, [joinCode, room]);

  const takenSet = new Set(
    (room
      ? room.players.map((p) => p.name)
      : previewTakenNames
    ).map((n) => n.trim().toLowerCase()),
  );

  const shareUrl = room
    ? `${window.location.origin}/?room=${room.roomCode}`
    : '';

  const copyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const me = room?.players.find((p) => p.id === myPlayerId);
  const isHost = Boolean(room && myPlayerId && room.hostId === myPlayerId);
  const canStart =
    isHost &&
    room &&
    room.players.length >= MIN_PLAYERS &&
    room.players.every((p) => p.isHost || p.ready);

  return (
    <div className="relative min-h-[100dvh] w-full flex flex-col items-center justify-center p-4 sm:p-6">
      <AmbientBackdrop
        reducedMotion={reducedMotion}
        bgQuality={bgQuality}
        onAutoDowngrade={onAutoDowngradeBg}
      />
      <HowToPlayModal
        open={showGuide}
        reducedMotion={reducedMotion}
        onClose={() => setShowGuide(false)}
      />

      {/* Top Bar */}
      <div className="relative z-10 w-full max-w-4xl flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl gold-text">
            BIG MONEY
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/90 border border-amber-400/40 text-amber-200 text-xs font-bold hover:bg-emerald-900"
          >
            <HelpCircle size={15} /> How to Play
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="p-2 rounded-lg bg-emerald-950/80 border border-amber-400/30 text-amber-200 hover:bg-emerald-900"
            title={soundEnabled ? 'Mute sound' : 'Enable sound'}
          >
            {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            type="button"
            onClick={onCycleBgQuality}
            title="Background effects quality (High / Low / Off)"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border bg-emerald-950/85 text-amber-200 border-amber-400/35 hover:bg-emerald-900 capitalize"
          >
            BG: {bgQuality}
          </button>
          <button
            type="button"
            onClick={onToggleReducedMotion}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              reducedMotion
                ? 'bg-amber-400 text-emerald-950 border-amber-200'
                : 'bg-emerald-950/80 text-emerald-200 border-emerald-500/30 hover:bg-emerald-900'
            }`}
          >
            {reducedMotion ? 'Reduced Motion: ON' : '60fps'}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="relative z-10 w-full max-w-4xl mb-4 px-4 py-3 rounded-xl bg-red-950/85 border border-red-400/60 text-red-100 text-sm">
          {errorMessage}
        </div>
      )}

      {!room ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {/* Left: Identity, Quick-Pick Names & Avatar */}
          <div className="rounded-3xl bg-[#092117]/95 gold-border p-6">
            <h2 className="font-display text-lg text-amber-300 mb-3 flex items-center gap-2">
              <Sparkles size={18} /> YOUR PLAYER CARD
            </h2>

            <label className="block text-xs uppercase tracking-wider text-emerald-200/80 mb-1.5">
              Quick-Pick Player Name
            </label>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {QUICK_PICK_PLAYERS.map((qp) => {
                const isTaken = takenSet.has(qp.name.toLowerCase());
                const isSelected =
                  name.trim().toLowerCase() === qp.name.toLowerCase();
                return (
                  <button
                    key={qp.name}
                    type="button"
                    disabled={isTaken}
                    onClick={() => {
                      setName(qp.name);
                      setAvatar(qp.avatar);
                    }}
                    title={
                      isTaken
                        ? `${qp.name} is already taken in this room`
                        : `Select ${qp.name}`
                    }
                    className={`flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-xs font-bold border transition ${
                      isTaken
                        ? 'bg-zinc-800/70 text-zinc-500 border-zinc-700 cursor-not-allowed opacity-55'
                        : isSelected
                          ? 'bg-amber-400 text-emerald-950 border-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                          : 'bg-[#04110b] text-amber-100 border-emerald-700/50 hover:border-amber-300'
                    }`}
                  >
                    <span
                      style={{
                        backgroundColor: isTaken ? '#52525b' : qp.color,
                        borderColor: qp.ring,
                      }}
                      className="w-6 h-6 rounded-full border text-[10px] font-black text-white flex items-center justify-center"
                    >
                      {qp.initial}
                    </span>
                    <span>{qp.name}</span>
                  </button>
                );
              })}
            </div>

            <label className="block text-xs uppercase tracking-wider text-emerald-200/80 mb-1.5">
              Or Type Your Own Name
            </label>
            <input
              type="text"
              value={name}
              maxLength={20}
              onChange={(e) => setName(e.target.value)}
              placeholder="Leave blank for seat default (e.g. Hars, Jissu)"
              className="w-full px-4 py-2.5 rounded-xl bg-[#04110b] border border-amber-400/40 text-amber-50 focus:outline-none focus:border-amber-300 mb-5"
            />

            <label className="block text-xs uppercase tracking-wider text-emerald-200/80 mb-2">
              Choose Avatar
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {AVATAR_OPTIONS.map((opt) => {
                const selected = avatar === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAvatar(opt.id)}
                    className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border transition ${
                      selected
                        ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.25)]'
                        : 'bg-[#05140d] border-emerald-700/40 hover:border-amber-400/40'
                    }`}
                  >
                    <RetroAvatar avatar={opt.id} size={42} />
                    <span className="text-xs font-semibold text-amber-100">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Create or Join */}
          <div className="rounded-3xl bg-[#092117]/95 gold-border p-6 flex flex-col justify-between gap-5">
            {savedSession && (
              <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-between gap-3">
                <div className="text-xs">
                  <div className="font-bold text-amber-200">
                    Active session found: {savedSession.roomCode}
                  </div>
                  <div className="text-emerald-200/80">
                    Rejoin as {savedSession.name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onReconnectSaved}
                  className="px-3.5 py-2 rounded-lg btn-gloss-gold font-bold text-xs shrink-0"
                >
                  Reconnect
                </button>
              </div>
            )}

            <div>
              <h2 className="font-display text-lg text-amber-300 mb-2">
                HOST A NEW TABLE
              </h2>
              <p className="text-sm text-emerald-100/75 mb-4">
                {MIN_PLAYERS}–{MAX_PLAYERS} players · Real-time Zillions · Royal casino table.
              </p>
              <button
                type="button"
                onClick={() => onCreateRoom(name, avatar)}
                className="w-full py-3.5 rounded-xl font-display text-base tracking-wider btn-gloss-gold"
              >
                CREATE ROOM
              </button>
            </div>

            <div className="border-t border-amber-400/20 pt-5">
              <h2 className="font-display text-lg text-amber-300 mb-2">
                JOIN BY CODE
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  maxLength={5}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="5-CHAR"
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#04110b] border border-amber-400/40 font-display text-lg tracking-[0.25em] uppercase text-amber-200 focus:outline-none focus:border-amber-300"
                />
                <button
                  type="button"
                  onClick={() => onJoinRoom(joinCode, name, avatar)}
                  disabled={joinCode.trim().length !== 5}
                  className="px-6 py-2.5 rounded-xl font-display text-sm tracking-wider btn-gloss-emerald disabled:opacity-40"
                >
                  JOIN
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-3 gap-6"
        >
          {/* Room Header & Players */}
          <div className="lg:col-span-2 rounded-3xl bg-[#092117]/95 gold-border p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-amber-400/25 mb-4">
              <div>
                <div className="text-xs uppercase tracking-widest text-emerald-300/80">
                  Room Code
                </div>
                <div className="font-display text-3xl tracking-[0.22em] text-amber-300">
                  {room.roomCode}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyShareLink}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#04110b] border border-amber-400/40 text-amber-200 text-xs font-semibold hover:bg-emerald-950"
                >
                  {copied ? <Check size={15} /> : <Link2 size={15} />}
                  {copied ? 'Link Copied!' : 'Copy Share Link'}
                  <Copy size={13} className="opacity-60" />
                </button>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="px-3.5 py-2 rounded-xl bg-red-950/60 border border-red-400/40 text-red-200 text-xs font-semibold hover:bg-red-900/70"
                >
                  Leave
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="font-display text-sm text-amber-200 flex items-center gap-2">
                <Users size={16} /> PLAYERS ({room.players.length}/{MAX_PLAYERS})
              </h3>
              <div className="flex items-center gap-2">
                {room.players.length > BASE_MAX_PLAYERS && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400/20 text-amber-200 border border-amber-300/60">
                    Custom scaling
                  </span>
                )}
                <span className="text-xs text-emerald-200/70">
                  {MIN_PLAYERS}–{MAX_PLAYERS} players required
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              {room.players.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between p-3 rounded-xl border ${
                    p.id === myPlayerId
                      ? 'bg-emerald-900/40 border-amber-400/60'
                      : 'bg-[#04110b]/80 border-emerald-700/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <RetroAvatar avatar={p.avatar} size={40} />
                    <div>
                      <div className="font-bold text-amber-50 flex items-center gap-1.5">
                        {p.name}
                        {p.isHost && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] uppercase bg-amber-400/20 text-amber-300 border border-amber-400/40">
                            <Crown size={11} /> Host
                          </span>
                        )}
                        {p.id === myPlayerId && (
                          <span className="text-[11px] text-emerald-300">(You)</span>
                        )}
                      </div>
                      <div className="text-xs text-emerald-200/60">
                        {p.connected ? 'Connected' : 'Reconnecting…'}
                      </div>
                    </div>
                  </div>

                  <div>
                    {p.isHost ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-400/20 text-amber-200">
                        Host Ready
                      </span>
                    ) : p.ready ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/25 text-emerald-200 border border-emerald-400/40">
                        Ready
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-zinc-800 text-zinc-400">
                        Not Ready
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              {!isHost && me && (
                <button
                  type="button"
                  onClick={onToggleReady}
                  className={`px-6 py-3 rounded-xl font-display text-sm tracking-wider transition ${
                    me.ready
                      ? 'bg-zinc-800 text-zinc-200 border border-zinc-600'
                      : 'btn-gloss-emerald'
                  }`}
                >
                  {me.ready ? 'CANCEL READY' : 'MARK READY'}
                </button>
              )}

              {isHost && (
                <button
                  type="button"
                  onClick={onStartGame}
                  disabled={!canStart}
                  title={
                    canStart
                      ? 'Start game'
                      : `Need ${MIN_PLAYERS}–${MAX_PLAYERS} ready players`
                  }
                  className="ml-auto flex items-center gap-2 px-7 py-3.5 rounded-xl font-display text-base tracking-wider btn-gloss-gold disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Play size={18} fill="currentColor" /> START GAME
                </button>
              )}
            </div>
          </div>

          {/* Host Settings Panel */}
          <div className="rounded-3xl bg-[#092117]/95 gold-border p-6 space-y-4">
            <h3 className="font-display text-sm text-amber-300 flex items-center gap-2">
              <Settings size={16} /> TABLE SETTINGS
            </h3>
            {!isHost && (
              <p className="text-xs text-emerald-200/70">
                Host controls table rules.
              </p>
            )}

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                disabled={!isHost}
                checked={room.settings.assetSoldOutEndsGame}
                onChange={(e) =>
                  onUpdateSettings({ assetSoldOutEndsGame: e.target.checked })
                }
                className="mt-1 accent-amber-400"
              />
              <div>
                <div className="text-sm font-bold text-amber-100">
                  Asset cards sold out
                </div>
                <div className="text-xs text-emerald-200/70">
                  Game ends immediately when a Market slot cannot be refilled (default ON).
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                disabled={!isHost}
                checked={room.settings.duplicatesAllowed}
                onChange={(e) =>
                  onUpdateSettings({ duplicatesAllowed: e.target.checked })
                }
                className="mt-1 accent-amber-400"
              />
              <div>
                <div className="text-sm font-bold text-amber-100">
                  Duplicates allowed
                </div>
                <div className="text-xs text-emerald-200/70">
                  House rule: repeat verified Asset cards to fill the deck (default ON).
                </div>
              </div>
            </label>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-emerald-200/80 mb-1">
                Start-Up Pick Mode
              </label>
              <select
                disabled={!isHost}
                value={room.settings.startUpMode}
                onChange={(e) =>
                  onUpdateSettings({
                    startUpMode: e.target.value as 'blind_pick' | 'classic_face_up',
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#04110b] border border-amber-400/35 text-sm text-amber-100 disabled:opacity-60"
              >
                <option value="blind_pick">Blind Pick (Random N Face-Down)</option>
                <option value="classic_face_up">Classic Face-Up (Choose 1 of 5)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-emerald-200/80 mb-1">
                Starting Player
              </label>
              <select
                disabled={!isHost}
                value={room.settings.startingPlayerId ?? ''}
                onChange={(e) =>
                  onUpdateSettings({
                    startingPlayerId: e.target.value || null,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#04110b] border border-amber-400/35 text-sm text-amber-100 disabled:opacity-60"
              >
                <option value="">Random Player</option>
                {room.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-emerald-200/80 mb-1">
                Turn Timer (Optional)
              </label>
              <select
                disabled={!isHost}
                value={room.settings.turnTimerSeconds ?? ''}
                onChange={(e) =>
                  onUpdateSettings({
                    turnTimerSeconds: e.target.value
                      ? Number(e.target.value)
                      : null,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#04110b] border border-amber-400/35 text-sm text-amber-100 disabled:opacity-60"
              >
                <option value="">No Timer</option>
                <option value="30">30 seconds</option>
                <option value="45">45 seconds</option>
                <option value="60">60 seconds</option>
                <option value="90">90 seconds</option>
              </select>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
