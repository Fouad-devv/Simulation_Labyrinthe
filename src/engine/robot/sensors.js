import { DIRS, DIR_DELTA, TURN_LEFT, TURN_RIGHT } from '../constants.js';

/**
 * Sense the walls around a cell using the IR (left+front+right) model.
 * Returns array of { dir, isWall } readings.
 * @param {import('../maze.js').Maze} maze - real maze
 * @param {number} x @param {number} y @param {number} heading - current heading
 * @param {'ir'|'tof'} model
 * @param {number} tofRange - for tof model, how many cells ahead
 * @param {number} noiseRate - 0-1 probability of a false reading
 * @param {() => number} [rng]
 * @returns {{ dir: number, isWall: boolean, x: number, y: number }[]}
 */
export function senseCell(maze, x, y, heading, model = 'ir', tofRange = 1, noiseRate = 0, rng = null) {
  const readings = [];

  if (model === 'ir') {
    // Sense left, front, right of current heading
    const senseDirs = [TURN_LEFT[heading], heading, TURN_RIGHT[heading]];
    for (const dir of senseDirs) {
      let isWall = maze.hasWall(x, y, dir);
      if (noiseRate > 0 && rng && rng() < noiseRate) isWall = !isWall;
      readings.push({ dir, isWall, x, y });
    }
  } else if (model === 'tof') {
    // Sense left, right (immediate), plus forward N cells
    const leftDir = TURN_LEFT[heading];
    const rightDir = TURN_RIGHT[heading];
    let isWallL = maze.hasWall(x, y, leftDir);
    let isWallR = maze.hasWall(x, y, rightDir);
    if (noiseRate > 0 && rng) {
      if (rng() < noiseRate) isWallL = !isWallL;
      if (rng() < noiseRate) isWallR = !isWallR;
    }
    readings.push({ dir: leftDir, isWall: isWallL, x, y });
    readings.push({ dir: rightDir, isWall: isWallR, x, y });

    // ToF: scan ahead up to tofRange cells
    let cx = x, cy = y;
    const [fdx, fdy] = DIR_DELTA[heading];
    for (let i = 0; i < tofRange; i++) {
      let isWallF = maze.hasWall(cx, cy, heading);
      if (noiseRate > 0 && rng && rng() < noiseRate) isWallF = !isWallF;
      readings.push({ dir: heading, isWall: isWallF, x: cx, y: cy });
      if (isWallF || !maze.inBounds(cx + fdx, cy + fdy)) break;
      cx += fdx; cy += fdy;
    }
  }

  return readings;
}

/**
 * Also sense the back wall (useful for start cell).
 */
export function senseCellAll(maze, x, y, noiseRate = 0, rng = null) {
  const readings = [];
  for (const dir of DIRS) {
    let isWall = maze.hasWall(x, y, dir);
    if (noiseRate > 0 && rng && rng() < noiseRate) isWall = !isWall;
    readings.push({ dir, isWall, x, y });
  }
  return readings;
}
