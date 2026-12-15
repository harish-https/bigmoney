import { randomInt } from 'node:crypto';

export interface Rng {
  /** Returns an integer in [min, max] inclusive. */
  nextInt(min: number, max: number): number;
}

export const cryptoRng: Rng = {
  nextInt(min: number, max: number): number {
    return randomInt(min, max + 1);
  },
};

export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0;
  return {
    nextInt(min: number, max: number): number {
      // Mulberry32
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      const u = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      return min + Math.floor(u * (max - min + 1));
    },
  };
}

export function shuffleArray<T>(items: readonly T[], rng: Rng): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rng.nextInt(0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
