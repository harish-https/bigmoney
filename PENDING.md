# Big Money — Pending Verification Items (`PENDING_VERIFICATION`)

This document tracks rule details, card counts, bill splits, and placeholder values that have not yet been verified against a complete physical box inventory.

---

## 1. Component Counts & Bank Split (`data/game-config.json`)

| Item | Current Value | Status | Notes |
| :--- | :--- | :--- | :--- |
| Total card count | `47` | `VERIFIED` | 5 Start-Up + gold-backed + Biz News |
| Total Bank bills | `120` | `VERIFIED` | `$1Z`, `$5Z`, `$10Z` bills |
| Bank `$1Z` / `$5Z` / `$10Z` split | `30 / 30 / 60` | `PENDING_VERIFICATION` | Configurable placeholder split in `data/game-config.json`. |
| Bank payout & change policy | `LARGEST_FIRST_AUTO_CHANGE` | `IMPLEMENTATION_NOTE` | Not specified in rulebook; configurable in `src/server/engine/bank.ts`. |

---

## 2. Rulebook Clarifications (`data/game-config.json`)

| Item | Current Value | Status | Notes |
| :--- | :--- | :--- | :--- |
| `stockCountsForCrashCards` | `false` (OFF) | `PENDING_VERIFICATION` | Whether Stock Certificates count as Assets for Biz News crash cards is not stated in the rulebook excerpt; defaults to `false`. |
| `antitrustAmountPerAsset` | `$5Z` | `PENDING_VERIFICATION` | Rulebook tie-break rule is verified; exact fine per Asset is a placeholder (`custom: true`). |
| `bubbleBurstEffect` | `$10Z` per Asset in rolled industry | `PENDING_VERIFICATION` | Rulebook confirms Industry Die roll (reroll Biz News); exact penalty/effect is a placeholder (`custom: true`). |
| `demergerDiscardRule` | `HIGHEST_VALUE` | `PENDING_VERIFICATION` | Rulebook confirms Industry Die roll & player tie-break; which Asset is discarded is a placeholder. |
| `globalRecessionPerIndustry` | `$10Z` per industry (`max: $50Z`) | `PENDING_VERIFICATION` | Max `$50Z` if owning >= 1 of all 5 industries is verified; per-industry amount is a placeholder (`custom: true`). |

---

## 3. Custom Cards (`CARDS.md`)

All non-verified custom Property, Stock Certificate, and Biz News cards are flagged `"custom": true` in `data/cards.json` and `data/biz-news.json`, and listed in `CARDS.md` so the owner can swap them with official card text/values as verified.
