import {
  billTotalCash,
  billTotalCount,
  cloneBills,
  emptyBills,
} from '../../shared/rules.js';
import type { BillDenomination, BillStack } from '../../shared/types.js';

const DENOMS: readonly BillDenomination[] = [10, 5, 1];

/**
 * Finds exact subset of bills from `stack` summing to `target`, preferring largest denominations first.
 */
function findExactLargestFirst(
  stack: BillStack,
  target: number,
): BillStack | null {
  if (target === 0) return emptyBills();
  if (target < 0) return null;

  const max10 = Math.min(stack[10], Math.floor(target / 10));
  for (let c10 = max10; c10 >= 0; c10--) {
    const remAfter10 = target - c10 * 10;
    const max5 = Math.min(stack[5], Math.floor(remAfter10 / 5));
    for (let c5 = max5; c5 >= 0; c5--) {
      const remAfter5 = remAfter10 - c5 * 5;
      if (remAfter5 <= stack[1]) {
        return { 10: c10, 5: c5, 1: remAfter5 };
      }
    }
  }
  return null;
}

function addBills(target: BillStack, delta: BillStack): void {
  target[10] += delta[10];
  target[5] += delta[5];
  target[1] += delta[1];
}

function subtractBills(target: BillStack, delta: BillStack): void {
  target[10] -= delta[10];
  target[5] -= delta[5];
  target[1] -= delta[1];
}

/**
 * Swaps equivalent value between `otherStacks` and `pool` so `pool` can make `neededAmount` change
 * without changing any other player's cash total.
 */
function trySwapChangeWithPool(
  pool: BillStack,
  otherStacks: BillStack[],
  neededValue: number,
): boolean {
  // Look for a stack that can supply exact `neededValue` in exchange for larger bills in `pool`
  for (const other of otherStacks) {
    const smallFromOther = findExactLargestFirst(other, neededValue);
    if (!smallFromOther) continue;
    // Pool gives an equal-value combination back (typically a single larger bill or exact match)
    const backFromPool = findExactLargestFirst(pool, neededValue);
    if (!backFromPool) continue;
    subtractBills(other, smallFromOther);
    addBills(other, backFromPool);
    subtractBills(pool, backFromPool);
    addBills(pool, smallFromOther);
    return true;
  }
  return false;
}

/**
 * Rebalances two stacks via a third party if needed to break a $10Z or $5Z bill.
 */
function tryBreakBillAcrossPlayers(
  targetStack: BillStack,
  otherStacks: BillStack[],
  desiredTotal: number,
): boolean {
  // Try breaking one $10Z or $5Z from `targetStack` using `otherStacks`
  for (const bigDenom of [10, 5] as const) {
    if (targetStack[bigDenom] <= 0) continue;
    for (const other of otherStacks) {
      // Find bills in `other` totaling `bigDenom` that don't just use the same bigDenom
      const withoutSame: BillStack = { ...other, [bigDenom]: 0 };
      const change = findExactLargestFirst(withoutSame, bigDenom);
      if (change) {
        targetStack[bigDenom] -= 1;
        other[bigDenom] += 1;
        subtractBills(other, change);
        addBills(targetStack, change);
        if (findExactLargestFirst(targetStack, desiredTotal)) {
          return true;
        }
      }
    }
  }
  return false;
}

export interface BankTransferResult {
  requested: number;
  paid: number;
  netBillsToReceiver: BillStack;
  bankRanOut: boolean;
}

/**
 * Pays `amount` from `bank` to `receiverBills` using largest-denominations-first
 * and automatic change-making.
 *
 * Official rule: If the Bank runs out of bills (0 bills left), the game ends
 * immediately and any extra money owed is ignored.
 */
export function payFromBank(
  bank: BillStack,
  receiverBills: BillStack,
  otherPlayerBills: BillStack[],
  amount: number,
): BankTransferResult {
  if (amount <= 0) {
    return {
      requested: amount,
      paid: 0,
      netBillsToReceiver: emptyBills(),
      bankRanOut: false,
    };
  }

  const bankCash = billTotalCash(bank);
  if (bankCash <= amount) {
    const taken = cloneBills(bank);
    addBills(receiverBills, taken);
    bank[10] = 0;
    bank[5] = 0;
    bank[1] = 0;
    return {
      requested: amount,
      paid: bankCash,
      netBillsToReceiver: taken,
      bankRanOut: true,
    };
  }

  // 1. Direct exact payout from Bank (largest-denominations-first)
  const exact = findExactLargestFirst(bank, amount);
  if (exact) {
    subtractBills(bank, exact);
    addBills(receiverBills, exact);
    return {
      requested: amount,
      paid: amount,
      netBillsToReceiver: exact,
      bankRanOut: billTotalCount(bank) === 0,
    };
  }

  // 2. Bank lacks small bills: overpay slightly and take exact change from receiver
  for (let overpay = amount + 1; overpay <= amount + 9; overpay++) {
    const fromBank = findExactLargestFirst(bank, overpay);
    if (!fromBank) continue;
    const changeNeeded = overpay - amount;
    const fromReceiver = findExactLargestFirst(receiverBills, changeNeeded);
    if (fromReceiver) {
      subtractBills(bank, fromBank);
      addBills(receiverBills, fromBank);
      subtractBills(receiverBills, fromReceiver);
      addBills(bank, fromReceiver);
      return {
        requested: amount,
        paid: amount,
        netBillsToReceiver: {
          10: fromBank[10] - fromReceiver[10],
          5: fromBank[5] - fromReceiver[5],
          1: fromBank[1] - fromReceiver[1],
        },
        bankRanOut: billTotalCount(bank) === 0,
      };
    }
  }

  // 3. Try breaking a bill in Bank via another player's small bills (net $0 change to other players)
  if (tryBreakBillAcrossPlayers(bank, otherPlayerBills, amount)) {
    const afterBreak = findExactLargestFirst(bank, amount);
    if (afterBreak) {
      subtractBills(bank, afterBreak);
      addBills(receiverBills, afterBreak);
      return {
        requested: amount,
        paid: amount,
        netBillsToReceiver: afterBreak,
        bankRanOut: billTotalCount(bank) === 0,
      };
    }
  }

  // 4. Fallback: pay what Bank can form without exceeding `amount` (never invent bills)
  let remaining = amount;
  const fallback = emptyBills();
  for (const denom of DENOMS) {
    const take = Math.min(bank[denom], Math.floor(remaining / denom));
    if (take > 0) {
      fallback[denom] = take;
      remaining -= take * denom;
    }
  }
  // If Bank still has bills and couldn't make change anywhere (extreme edge case where nobody has $1s/$5s),
  // try swapping with pool or paying partial
  if (remaining > 0) {
    trySwapChangeWithPool(bank, otherPlayerBills, remaining);
  }
  subtractBills(bank, fallback);
  addBills(receiverBills, fallback);
  const paid = billTotalCash(fallback);
  return {
    requested: amount,
    paid,
    netBillsToReceiver: fallback,
    bankRanOut: billTotalCount(bank) === 0,
  };
}

export interface PlayerPaymentResult {
  owed: number;
  paid: number;
  netBillsPaid: BillStack;
}

/**
 * Pays `amount` from `payerBills` to `bank`.
 * If player has <= `amount`, pays all their bills and the rest is ignored.
 */
export function payToBank(
  bank: BillStack,
  payerBills: BillStack,
  otherPlayerBills: BillStack[],
  amount: number,
): PlayerPaymentResult {
  if (amount <= 0) {
    return { owed: amount, paid: 0, netBillsPaid: emptyBills() };
  }

  const payerCash = billTotalCash(payerBills);
  if (payerCash <= amount) {
    const paidAll = cloneBills(payerBills);
    addBills(bank, paidAll);
    payerBills[10] = 0;
    payerBills[5] = 0;
    payerBills[1] = 0;
    return {
      owed: amount,
      paid: payerCash,
      netBillsPaid: paidAll,
    };
  }

  // 1. Direct exact payment from payer
  const exact = findExactLargestFirst(payerBills, amount);
  if (exact) {
    subtractBills(payerBills, exact);
    addBills(bank, exact);
    return {
      owed: amount,
      paid: amount,
      netBillsPaid: exact,
    };
  }

  // 2. Payer overpays with larger bill(s) and receives change from Bank
  for (let overpay = amount + 1; overpay <= amount + 9; overpay++) {
    const fromPayer = findExactLargestFirst(payerBills, overpay);
    if (!fromPayer) continue;
    const changeNeeded = overpay - amount;
    const changeFromBank = findExactLargestFirst(bank, changeNeeded);
    if (changeFromBank) {
      subtractBills(payerBills, fromPayer);
      addBills(bank, fromPayer);
      subtractBills(bank, changeFromBank);
      addBills(payerBills, changeFromBank);
      return {
        owed: amount,
        paid: amount,
        netBillsPaid: {
          10: fromPayer[10] - changeFromBank[10],
          5: fromPayer[5] - changeFromBank[5],
          1: fromPayer[1] - changeFromBank[1],
        },
      };
    }
  }

  // 3. Try breaking a larger bill with another player so exact payment can be made
  if (tryBreakBillAcrossPlayers(payerBills, otherPlayerBills, amount)) {
    const afterBreak = findExactLargestFirst(payerBills, amount);
    if (afterBreak) {
      subtractBills(payerBills, afterBreak);
      addBills(bank, afterBreak);
      return {
        owed: amount,
        paid: amount,
        netBillsPaid: afterBreak,
      };
    }
  }

  // 4. Fallback: pay largest subset <= amount
  let remaining = amount;
  const fallback = emptyBills();
  for (const denom of DENOMS) {
    const take = Math.min(payerBills[denom], Math.floor(remaining / denom));
    if (take > 0) {
      fallback[denom] = take;
      remaining -= take * denom;
    }
  }
  subtractBills(payerBills, fallback);
  addBills(bank, fallback);
  return {
    owed: amount,
    paid: billTotalCash(fallback),
    netBillsPaid: fallback,
  };
}
