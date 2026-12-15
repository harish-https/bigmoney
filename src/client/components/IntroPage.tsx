import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import * as THREE from 'three';
import { SkipForward, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../utils/sound';

const FEATURED_ASSETS = [
  { name: 'Candy Factory', industry: 'FOOD', value: '$15', color: '#16a34a', tint: '#dcfce7', isStock: false },
  { name: 'Space Port', industry: 'TECH', value: '$15', color: '#9333ea', tint: '#f3e8ff', isStock: false },
  { name: 'Private Island', industry: 'TRAVEL', value: '$10', color: '#0284c7', tint: '#e0f2fe', isStock: false },
  { name: 'Movie Studio', industry: 'ENTERTAIN', value: '$15', color: '#ec4899', tint: '#fce7f3', isStock: false },
  { name: 'Record Label', industry: 'STOCK', value: '$100', color: '#d97706', tint: '#fef3c7', isStock: true },
] as const;

function makeBanknoteTexture(denom: 1 | 5 | 10): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const bg = denom === 1 ? '#bbf7d0' : denom === 5 ? '#22c55e' : '#14532d';
  const fg = denom === 1 ? '#064e3b' : '#fef08a';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = denom === 10 ? '#fbbf24' : '#14532d';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px "Bungee", sans-serif';
  ctx.fillText(`$${denom}Z`, 128, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeCashMachineScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#052e16';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 32px "Bungee", sans-serif';
  ctx.fillText('BIG MONEY', 128, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeFeaturedCardTexture(item: (typeof FEATURED_ASSETS)[number]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 340;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = item.isStock ? '#fffbeb' : '#fdf6e3';
  ctx.fillRect(0, 0, 256, 340);
  ctx.strokeStyle = item.isStock ? '#b45309' : '#18181b';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 330);

  // Header strip
  ctx.fillStyle = item.color;
  ctx.fillRect(14, 14, 228, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px "DM Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.industry, 24, 33);

  // Value circle
  ctx.fillStyle = item.isStock ? '#db2777' : item.color;
  ctx.beginPath();
  ctx.arc(204, 78, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 20px "Bungee", sans-serif';
  ctx.fillText(item.value, 204, 79);

  // Art block
  ctx.fillStyle = item.tint;
  ctx.fillRect(22, 122, 212, 130);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 122, 212, 130);
  ctx.fillStyle = item.color;
  ctx.beginPath();
  ctx.arc(128, 187, 40, 0, Math.PI * 2);
  ctx.fill();

  // Title
  ctx.fillStyle = '#18181b';
  ctx.font = '900 22px "Fredoka", sans-serif';
  ctx.fillText(item.name, 128, 294);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeCardBackTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 340;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 340);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.5, '#f59e0b');
  grad.addColorStop(1, '#b45309');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 340);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 330);
  ctx.fillStyle = '#451a03';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px "Bungee", sans-serif';
  ctx.fillText('$Z', 128, 170);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSparkleSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 251, 235, 1)');
  grad.addColorStop(0.35, 'rgba(251, 191, 36, 0.85)');
  grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function sampleTitleTargets(width: number): Array<{ x: number; y: number }> {
  const off = document.createElement('canvas');
  off.width = 720;
  off.height = 240;
  const ctx = off.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const isNarrow = width < 520;
  ctx.font = isNarrow
    ? '900 84px "Bungee", "Arial Black", sans-serif'
    : '900 92px "Bungee", "Arial Black", sans-serif';

  if (isNarrow) {
    ctx.fillText('BIG', 360, 72);
    ctx.fillText('MONEY', 360, 168);
  } else {
    ctx.fillText('BIG MONEY', 360, 120);
  }

  const data = ctx.getImageData(0, 0, off.width, off.height).data;
  const pts: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < off.height; y += 5) {
    for (let x = 0; x < off.width; x += 5) {
      if (data[(y * off.width + x) * 4 + 3] > 128) {
        // Map to 3D world coords
        pts.push({
          x: ((x - 360) / 360) * 5.2,
          y: ((120 - y) / 120) * 1.75,
        });
      }
    }
  }
  return pts;
}

export function IntroPage({
  onEnterLobby,
  reducedMotion,
}: {
  onEnterLobby: () => void;
  reducedMotion: boolean;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const skipRequestedRef = useRef(false);
  const audioUnlockedRef = useRef(false);

  const [loaded, setLoaded] = useState(reducedMotion);
  const [titleReady, setTitleReady] = useState(reducedMotion);
  const [showWordmarkOverlay, setShowWordmarkOverlay] = useState(reducedMotion);
  const [muted, setMuted] = useState(true);

  const unlockAudio = () => {
    audioUnlockedRef.current = true;
    soundEngine.enabled = true;
    setMuted(false);
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (muted) {
      unlockAudio();
      soundEngine.playKaChing();
    } else {
      audioUnlockedRef.current = false;
      soundEngine.enabled = false;
      setMuted(true);
    }
  };

  const handleSkip = () => {
    if (!audioUnlockedRef.current && muted) {
      // First tap can unmute only if user didn't explicitly keep muted; keep muted safe unless toggle clicked, or allow skip cleanly
    }
    skipRequestedRef.current = true;
    setShowWordmarkOverlay(true);
    setTitleReady(true);
  };

  useEffect(() => {
    if (reducedMotion) {
      setLoaded(true);
      setShowWordmarkOverlay(true);
      setTitleReady(true);
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setLoaded(true);
      setShowWordmarkOverlay(true);
      setTitleReady(true);
      return;
    }

    const setNativeResolution = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const maxDprBy4K = Math.min(3840 / Math.max(1, w), 2160 / Math.max(1, h));
      const dpr = Math.min(window.devicePixelRatio || 1, maxDprBy4K, 3);
      renderer.setPixelRatio(Math.max(1, dpr));
      renderer.setSize(w, h);
    };
    setNativeResolution();
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#020704');
    scene.fog = new THREE.FogExp2('#030d08', 0.032);

    const camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.1,
      100,
    );
    camera.position.set(0, 1.4, 9.2);

    // Warm golden lighting
    const ambient = new THREE.AmbientLight(0xfff1c9, 0.65);
    scene.add(ambient);
    const keyLight = new THREE.SpotLight(0xffd269, 65, 40, Math.PI / 4, 0.55);
    keyLight.position.set(4, 9, 8);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x22c55e, 14, 30);
    rimLight.position.set(-6, 3, -4);
    scene.add(rimLight);

    // Preload textures
    const billTextures = [
      makeBanknoteTexture(1),
      makeBanknoteTexture(5),
      makeBanknoteTexture(10),
    ];
    const screenTex = makeCashMachineScreenTexture();
    const cardBackTex = makeCardBackTexture();
    const cardFrontTextures = FEATURED_ASSETS.map(makeFeaturedCardTexture);
    const sparkleTex = makeSparkleSpriteTexture();
    const targets = sampleTitleTargets(window.innerWidth);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.85,
      roughness: 0.22,
    });
    const darkGoldMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      metalness: 0.8,
      roughness: 0.35,
    });

    // === SCENE 1: RETRO CASH MACHINE ===
    const machineGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.3, 1.7), goldMat);
    machineGroup.add(body);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 2.1), darkGoldMat);
    base.position.y = -1.25;
    machineGroup.add(base);
    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.05),
      new THREE.MeshBasicMaterial({ map: screenTex }),
    );
    screenMesh.position.set(0, 0.35, 0.87);
    machineGroup.add(screenMesh);
    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.16, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x050505 }),
    );
    slot.position.set(0, -0.45, 0.85);
    machineGroup.add(slot);
    scene.add(machineGroup);

    const bills: Array<{
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      vrx: number;
      vry: number;
    }> = [];
    const billGeo = new THREE.PlaneGeometry(1.15, 0.58);
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(
        billGeo,
        new THREE.MeshStandardMaterial({
          map: billTextures[i % 3],
          side: THREE.DoubleSide,
          roughness: 0.55,
        }),
      );
      m.position.set(0, -0.45, 0.9);
      m.visible = false;
      scene.add(m);
      bills.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 0.12,
        vy: 0.04 + Math.random() * 0.09,
        vz: 0.05 + Math.random() * 0.08,
        vrx: (Math.random() - 0.5) * 0.12,
        vry: (Math.random() - 0.5) * 0.12,
      });
    }

    // === SCENE 2: COIN RAIN ===
    const coinGroup = new THREE.Group();
    coinGroup.visible = false;
    const coinGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.07, 18);
    const coins: Array<{ mesh: THREE.Mesh; vy: number; floorY: number }> = [];
    for (let i = 0; i < 64; i++) {
      const coin = new THREE.Mesh(coinGeo, goldMat);
      coin.position.set(
        (Math.random() - 0.5) * 8.5,
        3.5 + Math.random() * 5.5,
        (Math.random() - 0.5) * 5.5,
      );
      coin.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      coinGroup.add(coin);
      coins.push({
        mesh: coin,
        vy: -(0.04 + Math.random() * 0.05),
        floorY: -2.1 + Math.random() * 0.65,
      });
    }
    scene.add(coinGroup);

    // === SCENE 3: 5 FEATURED CARDS ===
    const cardsGroup = new THREE.Group();
    cardsGroup.visible = false;
    const cardGeo = new THREE.BoxGeometry(1.45, 1.95, 0.04);
    const cardMeshes: THREE.Mesh[] = FEATURED_ASSETS.map((_, idx) => {
      const sideMat = goldMat;
      const frontMat = new THREE.MeshStandardMaterial({
        map: cardFrontTextures[idx],
        roughness: 0.35,
      });
      const backMat = new THREE.MeshStandardMaterial({
        map: cardBackTex,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(cardGeo, [
        sideMat,
        sideMat,
        sideMat,
        sideMat,
        frontMat,
        backMat,
      ]);
      mesh.position.set((idx - 2) * 1.75, 0.2, -2);
      mesh.rotation.y = Math.PI;
      cardsGroup.add(mesh);
      return mesh;
    });
    scene.add(cardsGroup);

    // === SCENE 4: GRAND MANSION & SEARCHLIGHTS ===
    const mansionGroup = new THREE.Group();
    mansionGroup.visible = false;
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(7.5, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.9 }),
    );
    hill.position.y = -6.8;
    mansionGroup.add(hill);

    const mansionBody = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.2, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7 }),
    );
    mansionBody.position.set(0, 0.8, -2);
    mansionGroup.add(mansionBody);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(4.2, 1.4, 4),
      darkGoldMat,
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 2.55, -2);
    mansionGroup.add(roof);

    const windowMaterials: THREE.MeshBasicMaterial[] = [];
    for (let row = 0; row < 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const wMat = new THREE.MeshBasicMaterial({ color: 0x1f2937 });
        windowMaterials.push(wMat);
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.55), wMat);
        win.position.set(col * 1.0, 0.4 + row * 0.9, -0.68);
        mansionGroup.add(win);
      }
    }

    // Sweeping searchlight cones
    const beamGeo = new THREE.ConeGeometry(1.5, 11, 20, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamLeft = new THREE.Mesh(beamGeo, beamMat);
    beamLeft.position.set(-3.2, 4.2, -3.5);
    const beamRight = new THREE.Mesh(beamGeo, beamMat);
    beamRight.position.set(3.2, 4.2, -3.5);
    mansionGroup.add(beamLeft, beamRight);
    scene.add(mansionGroup);

    // === SCENE 5: GOLD DUST WORDMARK PARTICLE CLOUD ===
    const maxParticleCount = Math.min(2400, Math.max(1200, targets.length * 2));
    const pPositions = new Float32Array(maxParticleCount * 3);
    const pStarts = new Float32Array(maxParticleCount * 3);
    const pTargets = new Float32Array(maxParticleCount * 3);

    for (let i = 0; i < maxParticleCount; i++) {
      const sx = (Math.random() - 0.5) * 14;
      const sy = (Math.random() - 0.5) * 8;
      const sz = (Math.random() - 0.5) * 8;
      pStarts[i * 3] = sx;
      pStarts[i * 3 + 1] = sy;
      pStarts[i * 3 + 2] = sz;
      pPositions[i * 3] = sx;
      pPositions[i * 3 + 1] = sy;
      pPositions[i * 3 + 2] = sz;

      const t = targets[i % Math.max(1, targets.length)] ?? { x: 0, y: 0 };
      pTargets[i * 3] = t.x;
      pTargets[i * 3 + 1] = t.y + 0.35;
      pTargets[i * 3 + 2] = 0;
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(pPositions, 3),
    );
    const particleMat = new THREE.PointsMaterial({
      size: 0.2,
      map: sparkleTex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xfde047,
    });
    const particleCloud = new THREE.Points(particleGeo, particleMat);
    particleCloud.visible = false;
    scene.add(particleCloud);

    // Compile shaders once before starting timer so cutscene never stutters
    renderer.compile(scene, camera);
    setLoaded(true);

    let rafId = 0;
    let lastFrameTime = performance.now();
    let qualityFactor = 1.0;
    let slowFrames = 0;
    let sfxStage = 0;
    let wordmarkShown = false;
    let playShown = false;

    const startTime = performance.now();

    const animate = (now: number) => {
      const dt = now - lastFrameTime;
      lastFrameTime = now;

      // Adaptive quality: lower particle count if FPS drops below ~45fps
      if (dt > 23) {
        slowFrames += 1;
        if (slowFrames > 6 && qualityFactor > 0.45) {
          qualityFactor = Math.max(0.45, qualityFactor - 0.25);
          particleGeo.setDrawRange(
            0,
            Math.floor(maxParticleCount * qualityFactor),
          );
          slowFrames = 0;
        }
      } else {
        slowFrames = Math.max(0, slowFrames - 1);
      }

      const elapsedSec = skipRequestedRef.current
        ? 13.6
        : (now - startTime) / 1000;

      // Audio cues if user tapped to unmute
      if (audioUnlockedRef.current) {
        if (sfxStage < 1 && elapsedSec >= 0.4) {
          sfxStage = 1;
          soundEngine.playKaChing();
          soundEngine.playBillRustle();
        } else if (sfxStage < 2 && elapsedSec >= 3.1) {
          sfxStage = 2;
          soundEngine.playCoinBurst();
        } else if (sfxStage < 3 && elapsedSec >= 5.6) {
          sfxStage = 3;
          soundEngine.playCardFlip();
        } else if (sfxStage < 4 && elapsedSec >= 12.2) {
          sfxStage = 4;
          soundEngine.playTurnChime();
        }
      }

      // Scene visibility & choreography
      machineGroup.visible = elapsedSec < 3.15;
      coinGroup.visible = elapsedSec >= 2.9 && elapsedSec < 5.7;
      cardsGroup.visible = elapsedSec >= 5.4 && elapsedSec < 8.7;
      mansionGroup.visible = elapsedSec >= 8.4 && elapsedSec < 11.2;
      particleCloud.visible = elapsedSec >= 10.9;

      if (elapsedSec < 3.0) {
        // Scene 1: Cash Machine
        const p = elapsedSec / 3.0;
        camera.position.set(Math.sin(p * 1.2) * 0.4, 0.8, 7.2 - p * 0.6);
        camera.lookAt(0, 0, 0);
        machineGroup.rotation.y = Math.sin(p * Math.PI) * 0.25;
        bills.forEach((b, idx) => {
          if (elapsedSec > 0.45 + idx * 0.04) {
            b.mesh.visible = true;
            b.mesh.position.x += b.vx;
            b.mesh.position.y += b.vy;
            b.mesh.position.z += b.vz;
            b.mesh.rotation.x += b.vrx;
            b.mesh.rotation.y += b.vry;
          }
        });
      } else if (elapsedSec < 5.5) {
        // Scene 2: Coin Rain
        bills.forEach((b) => (b.mesh.visible = false));
        const p = (elapsedSec - 3.0) / 2.5;
        camera.position.set(0, 2.2 - p * 1.6, 8.2);
        camera.lookAt(0, -1.2, 0);
        coins.forEach((c) => {
          c.mesh.position.y += c.vy;
          c.mesh.rotation.y += 0.04;
          if (c.mesh.position.y <= c.floorY) {
            c.mesh.position.y = c.floorY;
            c.vy = Math.abs(c.vy) * 0.35;
          } else {
            c.vy -= 0.0022;
          }
        });
      } else if (elapsedSec < 8.5) {
        // Scene 3: 5 Featured Cards Fly & Flip
        const p = (elapsedSec - 5.5) / 3.0;
        camera.position.set(0, 0.4, 8.4 - p * 0.5);
        camera.lookAt(0, 0.15, 0);
        cardMeshes.forEach((m, idx) => {
          const cardStart = idx * 0.14;
          const cp = Math.min(1, Math.max(0, (p - cardStart) / 0.38));
          const ease = 1 - Math.pow(1 - cp, 3);
          m.position.z = -5 + ease * 5.2;
          m.position.y = -1.6 + ease * 1.8;
          m.rotation.y = Math.PI * (1 - ease);
        });
      } else if (elapsedSec < 11.0) {
        // Scene 4: Grand Mansion & Searchlights
        const p = (elapsedSec - 8.5) / 2.5;
        camera.position.set(0, 0.8 + p * 1.6, 8.2 + p * 2.0);
        camera.lookAt(0, 1.1, -2);
        windowMaterials.forEach((wm, idx) => {
          if (p > 0.12 + idx * 0.065) {
            wm.color.setHex(0xfde047);
          }
        });
        beamLeft.rotation.z = Math.sin(now * 0.0024) * 0.55;
        beamRight.rotation.z = -Math.sin(now * 0.0024 + 0.8) * 0.55;
      } else {
        // Scene 5: Dissolve into Gold Dust Particles -> BIG MONEY
        camera.position.set(0, 0.35, 8.8);
        camera.lookAt(0, 0.25, 0);
        const p = Math.min(1, (elapsedSec - 11.0) / 1.9);
        const ease = 1 - Math.pow(1 - p, 3);
        const activeCount = Math.floor(maxParticleCount * qualityFactor);
        const posArr = particleGeo.attributes.position.array as Float32Array;

        for (let i = 0; i < activeCount; i++) {
          const i3 = i * 3;
          const swirl = (1 - ease) * 1.8;
          const ang = i * 0.15 + ease * 5.0;
          posArr[i3] =
            pStarts[i3] +
            (pTargets[i3] - pStarts[i3]) * ease +
            Math.cos(ang) * swirl;
          posArr[i3 + 1] =
            pStarts[i3 + 1] +
            (pTargets[i3 + 1] - pStarts[i3 + 1]) * ease +
            Math.sin(ang) * swirl;
          posArr[i3 + 2] = pStarts[i3 + 2] * (1 - ease);
        }
        particleGeo.attributes.position.needsUpdate = true;

        if (p >= 0.78 && !wordmarkShown) {
          wordmarkShown = true;
          setShowWordmarkOverlay(true);
        }
        if (elapsedSec >= 13.0 && !playShown) {
          playShown = true;
          setTitleReady(true);
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      setNativeResolution();
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [reducedMotion]);

  return (
    <div
      onClick={handleSkip}
      className="relative w-full min-h-[100dvh] overflow-hidden bg-[#020704] cursor-pointer select-none flex flex-col items-center justify-center"
    >
      {/* WebGL Canvas Mount */}
      {!reducedMotion && (
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />
      )}

      {/* Letterboxed Widescreen Cinema Bars */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 h-[7vh] bg-black z-20 border-b border-amber-500/20" />
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 h-[7vh] bg-black z-20 border-t border-amber-500/20" />

      {/* Subtle Film Grain + Depth Vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-10 opacity-15"
        style={{
          backgroundImage:
            'radial-gradient(rgba(254,240,138,0.12) 1px, transparent 0)',
          backgroundSize: '3px 3px',
          boxShadow: 'inset 0 0 140px rgba(0, 0, 0, 0.88)',
        }}
      />

      {/* Elegant Preloader */}
      {!loaded && !reducedMotion && (
        <div className="fixed inset-0 z-50 bg-[#020704] flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-amber-400/30 border-t-amber-300 animate-spin" />
          <span className="font-display text-sm tracking-[0.25em] text-amber-200">
            OPENING THE VAULT…
          </span>
        </div>
      )}

      {/* Corner Controls: Sound Toggle (starts muted) + Skip */}
      <div className="fixed top-[8.5vh] right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleMute}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 border border-amber-400/45 text-amber-200 text-xs font-bold hover:bg-amber-400/20"
        >
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          {muted ? 'Sound Off' : 'Sound On'}
        </button>

        {!titleReady && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSkip();
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-black/75 border border-amber-400/45 text-amber-200 text-xs font-bold hover:bg-amber-400/20"
          >
            Skip <SkipForward size={13} />
          </button>
        )}
      </div>

      {/* Metallic Wordmark Shine Sweep + PLAY Button */}
      <div className="relative z-20 flex flex-col items-center text-center px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{
            opacity: showWordmarkOverlay ? 1 : 0,
            scale: showWordmarkOverlay ? 1 : 0.92,
          }}
          transition={{ duration: 0.55 }}
          className="relative"
        >
          <h1 className="font-display text-5xl sm:text-7xl md:text-8xl gold-text drop-shadow-[0_0_32px_rgba(251,191,36,0.65)]">
            BIG MONEY
          </h1>
        </motion.div>

        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{
            opacity: titleReady ? 1 : 0,
            scale: titleReady ? 1 : 0.9,
            pointerEvents: titleReady ? 'auto' : 'none',
          }}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.96 }}
          transition={{ duration: 0.45 }}
          onClick={(e) => {
            e.stopPropagation();
            onEnterLobby();
          }}
          className="mt-8 px-12 py-3.5 rounded-full font-display text-xl tracking-widest btn-gloss-gold"
        >
          PLAY
        </motion.button>
      </div>

      {/* Bottom RIGHT corner green dedication text */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: showWordmarkOverlay ? 1 : 0 }}
        transition={{ duration: 0.6 }}
        className="fixed bottom-[8.5vh] right-5 z-30 text-xs sm:text-sm font-medium tracking-widest lowercase text-emerald-300 drop-shadow-[0_2px_10px_rgba(74,222,128,0.6)]"
      >
        a gift for froggy
      </motion.div>
    </div>
  );
}
