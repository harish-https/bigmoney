import type {
  BillStack,
  RollEvaluation,
} from './types.js';

export function emptyBills(): BillStack {
  return { 10: 0, 5: 0, 1: 0 };
}

export function cloneBills(b: BillStack): BillStack {
  return { 10: b[10], 5: b[5], 1: b[1] };
}

export function billTotalCash(b: BillStack): number {
  return b[10] * 10 + b[5] * 5 + b[1];
}

export function billTotalCount(b: BillStack): number {
  return b[10] + b[5] + b[1];
}

/**
 * Evaluates 5 Number Dice (values 1..6) and returns the single highest
 * applicable combination per the official Big Money rulebook.
 */
export function evaluateNumberDice(
  dice: readonly number[],
): RollEvaluation {
  if (dice.length !== 5) {
    throw new Error(`Expected 5 number dice, got ${dice.length}`);
  }

  const counts = new Map<number, number>();
  for (const d of dice) {
    if (d < 1 || d > 6 || !Number.isInteger(d)) {
      throw new Error(`Invalid die face: ${d}`);
    }
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }

  const freq = Array.from(counts.values()).sort((a, b) => b - a);
  const uniqueSorted = Array.from(counts.keys()).sort((a, b) => a - b);

  // Check consecutive run length among unique sorted faces
  let maxRun = 1;
  let currentRun = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    if (uniqueSorted[i] === uniqueSorted[i - 1] + 1) {
      currentRun += 1;
      if (currentRun > maxRun) maxRun = currentRun;
    } else {
      currentRun = 1;
    }
  }

  if (freq[0] === 5) {
    return {
      comboId: 'FIVE_OF_A_KIND',
      label: '5 of a Kind',
      payout: 30,
      rank: 8,
    };
  }

  if (maxRun === 5) {
    return {
      comboId: 'BIG_STRAIGHT',
      label: 'Big Straight',
      payout: 25,
      rank: 7,
    };
  }

  if (freq[0] === 4) {
    return {
      comboId: 'FOUR_OF_A_KIND',
      label: '4 of a Kind',
      payout: 20,
      rank: 6,
    };
  }

  if (freq[0] === 3 && freq[1] === 2) {
    return {
      comboId: 'FULL_HOUSE',
      label: 'Full House',
      payout: 15,
      rank: 5,
    };
  }

  if (maxRun >= 4) {
    return {
      comboId: 'LITTLE_STRAIGHT',
      label: 'Little Straight',
      payout: 12,
      rank: 4,
    };
  }

  if (freq[0] === 3) {
    return {
      comboId: 'THREE_OF_A_KIND',
      label: '3 of a Kind',
      payout: 9,
      rank: 3,
    };
  }

  if (freq[0] === 2 && freq[1] === 2) {
    return {
      comboId: 'TWO_PAIRS',
      label: '2 Pairs',
      payout: 7,
      rank: 2,
    };
  }

  if (freq[0] === 2) {
    return {
      comboId: 'ONE_PAIR',
      label: '1 Pair',
      payout: 5,
      rank: 1,
    };
  }

  return {
    comboId: 'NONE',
    label: 'No Combination',
    payout: 0,
    rank: 0,
  };
}

/**
 * Industry Bonus printed on the board:
 * 2 Assets = $5Z, 3 = $10Z, 4 = $15Z, 5 = $20Z, 6 = $25Z, 7 = $30Z
 * (i.e. $5Z * (cards - 1) for 2+ cards).
 */
export function calculateIndustryBonus(assetCount: number): number {
  if (assetCount < 2) return 0;
  return 5 * (assetCount - 1);
}
