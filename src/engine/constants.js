/** Direction bitmasks */
export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;

/** All 4 directions in order */
export const DIRS = [N, E, S, W];

/** Direction to [dx, dy] offsets (y grows upward) */
export const DIR_DELTA = {
  [N]: [0, 1],
  [E]: [1, 0],
  [S]: [0, -1],
  [W]: [-1, 0],
};

/** Opposite direction */
export const OPPOSITE = {
  [N]: S,
  [S]: N,
  [E]: W,
  [W]: E,
};

/** Turn left mapping */
export const TURN_LEFT = {
  [N]: W,
  [W]: S,
  [S]: E,
  [E]: N,
};

/** Turn right mapping */
export const TURN_RIGHT = {
  [N]: E,
  [E]: S,
  [S]: W,
  [W]: N,
};

/** Physical dimensions (metres) */
export const CELL_SIZE_M = 0.18;
export const WALL_THICKNESS_M = 0.012;
export const WALL_HEIGHT_M = 0.05;
export const PASSAGE_WIDTH_M = CELL_SIZE_M - WALL_THICKNESS_M; // 0.168 m

/** Default maze size */
export const DEFAULT_SIZE = 16;

/** Goal cells for a 16×16 maze */
export const GOAL_CELLS_16 = [[7, 7], [8, 7], [7, 8], [8, 8]];

/** Compute goal cells for a given maze size */
export function goalCells(size) {
  const c = size / 2;
  return [
    [c - 1, c - 1],
    [c, c - 1],
    [c - 1, c],
    [c, c],
  ];
}

/** Direction name strings */
export const DIR_NAME = {
  [N]: 'N',
  [E]: 'E',
  [S]: 'S',
  [W]: 'W',
};
