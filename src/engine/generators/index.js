import { mulberry32 } from '../rng.js';
import { goalCells, N, E, S, W, DIRS, DIR_DELTA, TURN_LEFT, TURN_RIGHT, OPPOSITE } from '../constants.js';
import { generateBacktracker } from './backtracker.js';
import { generatePrim } from './prim.js';
import { generateKruskal } from './kruskal.js';
import { generateDivision } from './division.js';
import { addLoops } from './loops.js';
import { enforceAntiFollower } from './antiFollower.js';
import { runFloodFill } from '../explorers/floodFill.js';
import { RobotKnowledge } from '../robot/knowledge.js';

export { generateBacktracker, generatePrim, generateKruskal, generateDivision };

function _wallFollowerReaches(maze, hand) {
  const goal = goalCells(maze.size);
  const goalSet = new Set(goal.map(([x, y]) => maze.idx(x, y)));
  const maxSteps = maze.size * maze.size * 4 * 4;
  const visited = new Set();
  let x = 0, y = 0, heading = N;

  for (let step = 0; step < maxSteps; step++) {
    const stateKey = `${maze.idx(x, y)}:${heading}`;
    if (visited.has(stateKey)) return false;
    visited.add(stateKey);
    if (goalSet.has(maze.idx(x, y))) return true;

    const wallDir  = hand === 'left' ? TURN_LEFT[heading]  : TURN_RIGHT[heading];
    const fwdDir   = heading;
    const otherDir = hand === 'left' ? TURN_RIGHT[heading] : TURN_LEFT[heading];
    const backDir  = OPPOSITE[heading];

    if (!maze.hasWall(x, y, wallDir)) {
      heading = wallDir;
      const [dx, dy] = DIR_DELTA[heading]; x += dx; y += dy;
    } else if (!maze.hasWall(x, y, fwdDir)) {
      const [dx, dy] = DIR_DELTA[fwdDir]; x += dx; y += dy;
    } else if (!maze.hasWall(x, y, otherDir)) {
      heading = otherDir;
      const [dx, dy] = DIR_DELTA[heading]; x += dx; y += dy;
    } else {
      heading = backDir;
    }
  }
  return false;
}

/**
 * Enforce start-cell competition rule: (0,0) must have E, S, W walls and open N exit.
 * Before closing E, bridges (1,0)'s spanning-tree component to prevent disconnection.
 * S and W are already set by Maze._buildPerimeter.
 */
function _enforceStartCell(maze) {
  const { size } = maze;

  if (!maze.hasWall(0, 0, E)) {
    // BFS from (1,0) ignoring the (1,0)→W edge to find the component that would be severed (C2)
    const inC2 = new Uint8Array(size * size);
    const q = [[1, 0]];
    inC2[1] = 1; // idx(1,0) = 1
    let head = 0;
    while (head < q.length) {
      const [cx, cy] = q[head++];
      for (const dir of DIRS) {
        if (cx === 1 && cy === 0 && dir === W) continue; // skip the edge being closed
        if (maze.hasWall(cx, cy, dir)) continue;
        const [dx, dy] = DIR_DELTA[dir];
        const nx = cx + dx, ny = cy + dy;
        if (!maze.inBounds(nx, ny) || inC2[ny * size + nx]) continue;
        inC2[ny * size + nx] = 1;
        q.push([nx, ny]);
      }
    }

    // Open any wall from C2 to C1 (cells outside C2) to reconnect the components
    found: for (let cy = 0; cy < size; cy++) {
      for (let cx = 0; cx < size; cx++) {
        if (!inC2[cy * size + cx]) continue;
        for (const dir of DIRS) {
          if (cx === 1 && cy === 0 && dir === W) continue; // skip the edge being closed
          const [dx, dy] = DIR_DELTA[dir];
          const nx = cx + dx, ny = cy + dy;
          if (!maze.inBounds(nx, ny) || inC2[ny * size + nx]) continue;
          maze.removeWall(cx, cy, dir);
          break found;
        }
      }
    }
  }

  maze.addWall(0, 0, E);
  maze.removeWall(0, 0, N);
}

function _isValid(maze, loops) {
  const { size } = maze;

  // Start cell: S, W, E walls present; N open
  const sw = maze.walls[0];
  if (!(sw & S) || !(sw & W) || !(sw & E) || (sw & N)) return false;

  // All cells reachable (checks goal reachability and full connectivity)
  const goals = goalCells(size);
  const dist = maze.floodFill(goals);
  for (let i = 0; i < size * size; i++) {
    if (dist[i] === -1) return false;
  }

  // Perfect spanning tree: exactly n*n-1 open passages
  if (loops === 0) {
    let open = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (x + 1 < size && !maze.hasWall(x, y, E)) open++;
        if (y + 1 < size && !maze.hasWall(x, y, N)) open++;
      }
    }
    if (open !== size * size - 1) return false;
  }

  return true;
}

/**
 * Run honest flood-fill and compute exploration ratio vs BFS-optimal.
 * @param {import('../maze.js').Maze} maze
 * @param {number[][]} goals
 * @returns {{ ratio: number, deadEndsEntered: number, reached: boolean }}
 */
export function computeDifficulty(maze, goals) {
  const { size } = maze;
  const knowledge = new RobotKnowledge(size);
  const steps = runFloodFill(maze, knowledge, goals, 'ir');

  if (steps.length === 0) return { ratio: 0, deadEndsEntered: 0, reached: false };

  const goalIdxSet = new Set(goals.map(([gx, gy]) => gy * size + gx));
  let reachedAt = -1;
  for (let i = 0; i < steps.length; i++) {
    if (goalIdxSet.has(steps[i].y * size + steps[i].x)) { reachedAt = i; break; }
  }
  if (reachedAt < 0) return { ratio: 0, deadEndsEntered: 0, reached: false };

  const dist = maze.floodFill(goals);
  const optMoves = dist[0];
  const ratio = optMoves > 0 ? reachedAt / optMoves : 1;

  // Count revisit transitions as proxy for dead ends entered
  const visitedSet = new Set();
  let deadEndsEntered = 0;
  visitedSet.add(`${steps[0].x},${steps[0].y}`);
  for (let i = 1; i <= reachedAt; i++) {
    const key = `${steps[i].x},${steps[i].y}`;
    if (visitedSet.has(key)) deadEndsEntered++;
    visitedSet.add(key);
  }

  return { ratio, deadEndsEntered, reached: true };
}

function _matchesDifficulty(ratio, deadEnds, difficulty) {
  if (difficulty === 'facile')    return ratio < 1.15;
  if (difficulty === 'moyen')     return ratio >= 1.3 && ratio <= 2.0;
  if (difficulty === 'difficile') return ratio > 2.0 && deadEnds >= 3;
  return true;
}

function _difficultyDist(ratio, deadEnds, difficulty) {
  if (difficulty === 'facile') return ratio < 1.15 ? 0 : ratio - 1.15;
  if (difficulty === 'moyen') {
    if (ratio < 1.3) return 1.3 - ratio;
    if (ratio > 2.0) return ratio - 2.0;
    return 0;
  }
  if (difficulty === 'difficile') {
    const deadPenalty = deadEnds < 3 ? (3 - deadEnds) * 0.5 : 0;
    return ratio > 2.0 ? deadPenalty : (2.0 - ratio + deadPenalty);
  }
  return 0;
}

/**
 * @typedef {Object} GenerateOptions
 * @property {number} [size=16]
 * @property {number} [seed=42]
 * @property {'backtracker'|'prim'|'kruskal'|'division'} [algorithm='kruskal']
 * @property {number} [loops=3]
 * @property {boolean} [antiFollower=false]
 * @property {'facile'|'moyen'|'difficile'|null} [difficulty=null]
 */

function _buildMaze(size, algorithm, seed, loops) {
  const rng = mulberry32(seed);
  let maze;
  switch (algorithm) {
    case 'prim':     maze = generatePrim(size, rng); break;
    case 'kruskal':  maze = generateKruskal(size, rng); break;
    case 'division': maze = generateDivision(size, rng); break;
    default:         maze = generateBacktracker(size, rng);
  }
  _enforceStartCell(maze);
  if (loops > 0) addLoops(maze, loops, rng);
  return maze;
}

/**
 * Generate a maze with the given options.
 * @param {GenerateOptions} options
 * @returns {import('../maze.js').Maze}
 */
export function generateMaze(options = {}) {
  const {
    size = 16,
    seed = 42,
    algorithm = 'kruskal',
    loops = 3,
    antiFollower = false,
    difficulty = null,
  } = options;

  const goals = goalCells(size);
  const maxAttempts = difficulty ? 200 : 50;
  let bestMaze = null, bestDist = Infinity;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const attemptSeed = (seed + attempt * 7919) >>> 0;
    const candidate = _buildMaze(size, algorithm, attemptSeed, loops);

    if (!_isValid(candidate, loops)) continue;

    if (antiFollower) {
      enforceAntiFollower(candidate);
      if (_wallFollowerReaches(candidate, 'left') || _wallFollowerReaches(candidate, 'right')) continue;
    }

    if (!difficulty) return candidate;

    const diff = computeDifficulty(candidate, goals);
    if (!diff.reached) continue;

    candidate._realDifficulty = diff;

    if (_matchesDifficulty(diff.ratio, diff.deadEndsEntered, difficulty)) return candidate;

    const dist = _difficultyDist(diff.ratio, diff.deadEndsEntered, difficulty);
    if (dist < bestDist) { bestDist = dist; bestMaze = candidate; }
  }

  // Fallback: best candidate found (or brute-force a valid maze)
  if (bestMaze) return bestMaze;

  for (let attempt = 0; attempt < 50; attempt++) {
    const attemptSeed = (seed + (maxAttempts + attempt) * 7919) >>> 0;
    const candidate = _buildMaze(size, algorithm, attemptSeed, loops);
    if (_isValid(candidate, loops)) return candidate;
  }

  return _buildMaze(size, algorithm, seed, loops);
}

/** Three built-in demo mazes */
export const DEMO_MAZES = [
  { name: 'Démo Facile', seed: 1001, algorithm: 'backtracker', loops: 5 },
  { name: 'Démo Moyenne', seed: 2718, algorithm: 'prim', loops: 15, antiFollower: true },
  { name: 'Démo Difficile', seed: 3141, algorithm: 'kruskal', loops: 30, antiFollower: true },
];
