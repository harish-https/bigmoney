export const MIN_PLAYERS = 2;
export const BASE_MAX_PLAYERS = 5;
export const MAX_PLAYERS = 10;

export const DEFAULT_SEAT_NAMES: readonly string[] = [
  'Player 1',
  'Player 2',
  'Player 3',
  'Player 4',
  'Player 5',
  'Hars',
  'Jissu',
  'Player 8',
  'Player 9',
  'Player 10',
];

export function getDefaultSeatName(seatIndex: number): string {
  return DEFAULT_SEAT_NAMES[seatIndex] ?? `Player ${seatIndex + 1}`;
}
