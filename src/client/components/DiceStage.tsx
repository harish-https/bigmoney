import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import * as THREE from 'three';
import {
  CheckCircle2,
  Dices,
  Lock,
  RotateCw,
  SkipForward,
} from 'lucide-react';
import type { DiceState, IndustryDieFace, TurnPhase } from '../../shared/types';
import { soundEngine } from '../utils/sound';
import { INDUSTRY_META, IndustryIcon } from './RetroArt';

const INDUSTRY_FACES: IndustryDieFace[] = [
  'Sports',
  'Food',
  'Travel',
  'Entertainment',
  'Technology',
  'BizNews',
];

function createPipTexture(value: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 120);

  ctx.fillStyle = value === 1 ? '#dc2626' : '#111827';
  const r = value === 1 ? 14 : 10.5;
  const coords: Record<number, Array<[number, number]>> = {
    1: [[64, 64]],
    2: [
      [34, 34],
      [94, 94],
    ],
    3: [
      [34, 34],
      [64, 64],
      [94, 94],
    ],
    4: [
      [34, 34],
      [94, 34],
      [34, 94],
      [94, 94],
    ],
    5: [
      [34, 34],
      [94, 34],
      [64, 64],
      [34, 94],
      [94, 94],
    ],
    6: [
      [34, 28],
      [94, 28],
      [34, 64],
      [94, 64],
      [34, 100],
      [94, 100],
    ],
  };
  for (const [x, y] of coords[value] ?? []) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIndustryTexture(face: IndustryDieFace): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const bg = face === 'BizNews' ? '#18181b' : INDUSTRY_META[face].color;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 22px "DM Sans", sans-serif';
  const label =
    face === 'BizNews' ? 'BIZ\nNEWS' : face.slice(0, 5).toUpperCase();
  const lines = label.split('\n');
  lines.forEach((line, i) => {
    ctx.fillText(line, 64, lines.length > 1 ? 50 + i * 28 : 64);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function rotationForTopIndex(topIdx: number): [number, number, number] {
  switch (topIdx) {
    case 0:
      return [0, 0, Math.PI / 2];
    case 1:
      return [0, 0, -Math.PI / 2];
    case 2:
      return [0, 0, 0];
    case 3:
      return [Math.PI, 0, 0];
    case 4:
      return [-Math.PI / 2, 0, 0];
    case 5:
    default:
      return [Math.PI / 2, 0, 0];
  }
}

function DiePips2D({ value }: { value: number }) {
  const spots: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = new Set(spots[value] ?? []);
  return (
    <div className="grid grid-cols-3 grid-rows-3 gap-1 w-8 h-8 p-1">
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`rounded-full ${
            active.has(idx)
              ? value === 1
                ? 'bg-red-600'
                : 'bg-zinc-900'
              : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
}

export function DiceStage({
  dice,
  phase,
  isMyTurn,
  activePlayerName,
  rollTriggerId,
  rollingMask,
  reducedMotion,
  onRollInitial,
  onToggleKeep,
  onReroll,
  onCollect,
  onPassBuy,
}: {
  dice: DiceState;
  phase: TurnPhase;
  isMyTurn: boolean;
  activePlayerName: string;
  rollTriggerId: number;
  rollingMask: boolean[];
  reducedMotion: boolean;
  onRollInitial: () => void;
  onToggleKeep: (index: number) => void;
  onReroll: () => void;
  onCollect: () => void;
  onPassBuy: () => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneCtxRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    meshes: THREE.Mesh[];
    animState: {
      active: boolean;
      start: number;
      duration: number;
      mask: boolean[];
      targets: Array<[number, number, number]>;
      spins: Array<[number, number, number]>;
    };
  } | null>(null);

  useEffect(() => {
    if (reducedMotion) return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return;
    }

    const width = container.clientWidth || 380;
    const height = 96;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 7.2, 6.2);
    camera.lookAt(0, 0, 0);

    const ambient = new THREE.AmbientLight(0xffffff, 1.35);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xfff3c4, 1.4);
    dir.position.set(4, 10, 5);
    scene.add(dir);

    const pipMaterials = [1, 2, 3, 4, 5, 6].map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: createPipTexture(v),
          roughness: 0.35,
          metalness: 0.08,
        }),
    );
    const indMaterials = INDUSTRY_FACES.map(
      (f) =>
        new THREE.MeshStandardMaterial({
          map: createIndustryTexture(f),
          roughness: 0.3,
          metalness: 0.25,
        }),
    );

    const numGeo = new THREE.BoxGeometry(1.12, 1.12, 1.12);
    const indGeo = new THREE.BoxGeometry(1.3, 1.3, 1.3);

    const meshes: THREE.Mesh[] = [];
    const xPositions = [-3.6, -2.2, -0.8, 0.6, 2.0, 3.65];

    for (let i = 0; i < 6; i++) {
      const isInd = i === 5;
      const mesh = new THREE.Mesh(
        isInd ? indGeo : numGeo,
        isInd ? indMaterials : pipMaterials,
      );
      mesh.position.set(xPositions[i], 0, 0);
      scene.add(mesh);
      meshes.push(mesh);
    }

    const animState = {
      active: false,
      start: 0,
      duration: 720,
      mask: [false, false, false, false, false, false],
      targets: xPositions.map((): [number, number, number] => [0, 0, 0]),
      spins: xPositions.map((): [number, number, number] => [0, 0, 0]),
    };

    sceneCtxRef.current = { renderer, scene, camera, meshes, animState };

    let rafId = 0;
    const renderLoop = (now: number) => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;

      if (ctx.animState.active) {
        const elapsed = now - ctx.animState.start;
        const t = Math.min(1, elapsed / ctx.animState.duration);
        const arc =
          t < 0.72
            ? Math.sin((t / 0.72) * Math.PI) * 2.1
            : Math.abs(Math.sin(((t - 0.72) / 0.28) * Math.PI)) *
              0.48 *
              (1 - t);
        const ease = 1 - Math.pow(1 - t, 3);

        ctx.meshes.forEach((m, idx) => {
          const [tx, ty, tz] = ctx.animState.targets[idx];
          if (ctx.animState.mask[idx]) {
            m.position.y = arc;
            const [sx, sy, sz] = ctx.animState.spins[idx];
            m.rotation.set(
              tx + sx * (1 - ease),
              ty + sy * (1 - ease),
              tz + sz * (1 - ease),
            );
          } else {
            m.rotation.set(tx, ty, tz);
          }
        });

        if (t >= 1) {
          ctx.animState.active = false;
          ctx.meshes.forEach((m, idx) => {
            const [tx, ty, tz] = ctx.animState.targets[idx];
            m.position.y = 0;
            m.rotation.set(tx, ty, tz);
          });
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 380;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      sceneCtxRef.current = null;
    };
  }, [reducedMotion]);

  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    const targets: Array<[number, number, number]> = [];
    for (let i = 0; i < 5; i++) {
      targets.push(rotationForTopIndex(dice.numberDice[i] - 1));
    }
    const indIdx = dice.industryDie
      ? Math.max(0, INDUSTRY_FACES.indexOf(dice.industryDie))
      : 0;
    targets.push(rotationForTopIndex(indIdx));

    ctx.animState.targets = targets;

    if (rollTriggerId > 0) {
      ctx.animState.active = true;
      ctx.animState.start = performance.now();
      ctx.animState.mask = [...rollingMask];
      ctx.animState.spins = targets.map(() => [
        Math.PI * (4 + Math.floor(Math.random() * 3)),
        Math.PI * (3 + Math.floor(Math.random() * 3)),
        Math.PI * (2 + Math.floor(Math.random() * 3)),
      ]);
    } else {
      ctx.meshes.forEach((m, idx) => {
        const [tx, ty, tz] = targets[idx];
        m.position.y = 0;
        m.rotation.set(tx, ty, tz);
      });
    }
  }, [dice.numberDice, dice.industryDie, rollTriggerId, rollingMask]);

  const rollsRemaining = Math.max(0, 3 - dice.rollsUsed);
  const allKept = dice.keptNumberDice.every(Boolean);
  const canRerollSome =
    isMyTurn && phase === 'NUMBER_REROLLS' && rollsRemaining > 0 && !allKept;

  let instruction = '';
  if (!isMyTurn) {
    instruction = `Watching ${activePlayerName}…`;
  } else if (phase === 'TURN_START') {
    instruction = 'Tap ROLL to roll all 6 dice.';
  } else if (phase === 'NUMBER_REROLLS') {
    const val = dice.lastEvaluation?.payout ?? 0;
    const label = dice.lastEvaluation?.label ?? 'No Combo';
    instruction = allKept
      ? `${label} (+$${val}Z) — unlock a die or tap Collect.`
      : `${label} (+$${val}Z) — tap dice to keep, then Reroll (${rollsRemaining} left) or Collect.`;
  } else if (phase === 'BUY_OR_PASS') {
    instruction = 'Tap a glowing Market card to buy, or tap End Turn.';
  } else if (phase === 'BIZ_NEWS_CHOICE') {
    instruction = 'Choose an option in the Biz News prompt.';
  }

  return (
    <div className="rounded-2xl royal-inset p-3 space-y-2 border-2 border-amber-400/60">
      {/* 3D WebGL Dice Cup / Mat */}
      {!reducedMotion && (
        <div
          ref={mountRef}
          className="w-full h-[96px] rounded-xl bg-gradient-to-b from-emerald-950/90 to-black/80 border-2 border-amber-400/50 shadow-inner overflow-hidden"
        />
      )}

      {/* Interactive Dice Slots */}
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2 items-end">
        {dice.numberDice.map((val, idx) => {
          const kept = dice.keptNumberDice[idx];
          const canToggle = isMyTurn && phase === 'NUMBER_REROLLS';
          return (
            <motion.button
              key={idx}
              type="button"
              disabled={!canToggle}
              animate={{ y: kept ? -6 : 0 }}
              whileTap={canToggle ? { scale: 0.94 } : undefined}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              onClick={() => {
                if (!canToggle) return;
                soundEngine.playKeepDie(!kept);
                onToggleKeep(idx);
              }}
              className={`min-h-[52px] flex flex-col items-center justify-center p-1.5 rounded-xl border-2 transition ${
                kept
                  ? 'bg-amber-100 border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.75)]'
                  : 'bg-[#fdf6e3] border-amber-900/50'
              } ${
                canToggle
                  ? 'cursor-pointer hover:border-amber-300'
                  : 'cursor-default opacity-90'
              }`}
            >
              <DiePips2D value={val} />
              <span
                className={`mt-1 text-[9px] font-black uppercase flex items-center gap-0.5 ${
                  kept ? 'text-amber-800' : 'text-zinc-500'
                }`}
              >
                {kept ? (
                  <>
                    <Lock size={9} /> KEPT
                  </>
                ) : (
                  'NUM'
                )}
              </span>
            </motion.button>
          );
        })}

        {/* Industry Die (Fixed) */}
        <div className="min-h-[52px] flex flex-col items-center justify-center p-1.5 rounded-xl border-2 border-amber-400 bg-zinc-950 text-amber-200">
          <div className="w-8 h-8 flex items-center justify-center">
            {dice.industryDie ? (
              <IndustryIcon face={dice.industryDie} size={26} />
            ) : (
              <span className="font-display text-xs text-amber-400/60">?</span>
            )}
          </div>
          <span className="mt-1 text-[9px] font-black uppercase text-amber-300 truncate max-w-full">
            {dice.industryDie ? dice.industryDie.slice(0, 6) : 'IND'}
          </span>
        </div>
      </div>

      {/* Single short instruction line under the dice */}
      <p className="text-xs font-semibold text-amber-100/90 text-center px-1">
        {instruction}
      </p>

      {/* ONE Primary Button */}
      <div>
        {!isMyTurn ? (
          <div className="w-full py-3 px-4 rounded-xl bg-black/45 border border-emerald-800/50 flex items-center justify-center gap-2 text-sm font-bold text-emerald-200/80">
            <Dices size={17} className="text-amber-300" />
            <span>Watching {activePlayerName}…</span>
          </div>
        ) : phase === 'TURN_START' ? (
          <button
            type="button"
            onClick={onRollInitial}
            className="w-full py-3.5 rounded-xl font-display text-base tracking-wider btn-gloss-gold"
          >
            ROLL
          </button>
        ) : phase === 'NUMBER_REROLLS' ? (
          <div className="flex items-center gap-2">
            {canRerollSome ? (
              <>
                <button
                  type="button"
                  onClick={onReroll}
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-display text-base tracking-wider btn-gloss-gold"
                >
                  <RotateCw size={16} /> REROLL ({rollsRemaining})
                </button>
                <button
                  type="button"
                  onClick={onCollect}
                  className="py-3.5 px-3.5 rounded-xl font-display text-xs tracking-wider bg-emerald-900/90 text-emerald-100 border border-emerald-400/50 hover:bg-emerald-800"
                >
                  Collect ${dice.lastEvaluation?.payout ?? 0}Z
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onCollect}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-display text-base tracking-wider btn-gloss-emerald"
              >
                <CheckCircle2 size={16} /> COLLECT $
                {dice.lastEvaluation?.payout ?? 0}Z
              </button>
            )}
          </div>
        ) : phase === 'BUY_OR_PASS' ? (
          <button
            type="button"
            onClick={onPassBuy}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-display text-base tracking-wider btn-gloss-gold"
          >
            <SkipForward size={16} /> END TURN
          </button>
        ) : null}
      </div>
    </div>
  );
}
