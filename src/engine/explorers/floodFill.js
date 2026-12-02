import { DIRS, DIR_DELTA, TURN_LEFT, TURN_RIGHT } from '../constants.js';

function _dirPriority(dir, heading) {
  if (dir === heading)             return 0;
  if (dir === TURN_RIGHT[heading]) return 1;
  if (dir === TURN_LEFT[heading])  return 2;
  return 3;
}

/**
 * Modified Flood Fill explorer.
 * Returns an array of exploration steps (each step = one cell move).
 * @param {import('../maze.js').Maze} realMaze
 * @param {import('../robot/knowledge.js').RobotKnowledge} knowledge
 * @param {number[][]} targets
 * @param {'ir'|'tof'} sensorModel
 * @param {number} tofRange
 * @param {number} noiseRate
 * @param {() => number} [rng]
 * @returns {{ x: number, y: number, heading: number }[]} sequence of positions
 */
export function runFloodFill(realMaze, knowledge, targets, sensorModel = 'ir', tofRange = 1, noiseRate = 0, rng = null, startPose = null, vizGoals = null) {
  const { size } = knowledge;
  const maxSteps = size * size * 10;
  let x = startPose?.x ?? 0;
  let y = startPose?.y ?? 0;
  let heading = startPose?.heading ?? 1;
  const steps = [];

  const targetSet = new Set(targets.map(([gx, gy]) => gy * size + gx));

  for (let step = 0; step < maxSteps; step++) {
    // Sense current cell
    _senseAndUpdate(realMaze, knowledge, x, y, heading, sensorModel, tofRange, noiseRate, rng);
    knowledge.visit(x, y);

    const ci = y * size + x;
    const sensed = { x, y, walls: knowledge.wallMap[ci], mask: knowledge.knownMask[ci] };

    // Flood from targets (for navigation); viz flood always from maze goals
    const dist = knowledge.floodFill(targets, true);
    const vizDist = vizGoals ? knowledge.floodFill(vizGoals, true) : dist;
    const flood = {
      dist: new Int16Array(vizDist),
      wallMap: new Uint8Array(knowledge.wallMap),
      knownMask: new Uint8Array(knowledge.knownMask),
    };

    steps.push({ x, y, heading, type: 'move', sensed, flood });

    if (targetSet.has(ci)) break;

    // Choose best neighbour: lowest flood dist, tie-break straight > right > left > back
    let bestDist = Infinity, bestPrio = Infinity, bestDir = null;
    for (const dir of DIRS) {
      const [dx, dy] = DIR_DELTA[dir];
      const nx = x + dx, ny = y + dy;
      if (!knowledge.inBounds(nx, ny)) continue;
      const known = knowledge.isKnown(x, y, dir);
      const wall = known && knowledge.isWall(x, y, dir);
      if (wall) continue;
      const nd = dist[ny * size + nx];
      if (nd === -1) continue;
      const prio = _dirPriority(dir, heading);
      if (nd < bestDist || (nd === bestDist && prio < bestPrio)) {
        bestDist = nd;
        bestPrio = prio;
        bestDir = dir;
      }
    }

    if (bestDir === null) break; // trapped
    const [dx, dy] = DIR_DELTA[bestDir];
    heading = bestDir;
    x += dx; y += dy;
  }

  return steps;
}

function _senseAndUpdate(realMaze, knowledge, x, y, heading, sensorModel, tofRange, noiseRate, rng) {
  const senseDirs = sensorModel === 'tof'
    ? DIRS
    : [TURN_LEFT[heading], heading, TURN_RIGHT[heading]];

  if (sensorModel === 'tof') {
    // Sense left and right immediately, then straight ahead up to tofRange
    const leftDir = TURN_LEFT[heading];
    const rightDir = TURN_RIGHT[heading];
    _readAndRecord(realMaze, knowledge, x, y, leftDir, noiseRate, rng);
    _readAndRecord(realMaze, knowledge, x, y, rightDir, noiseRate, rng);
    let cx = x, cy = y;
    const [fdx, fdy] = DIR_DELTA[heading];
    for (let i = 0; i < tofRange; i++) {
      const isWall = _readAndRecord(realMaze, knowledge, cx, cy, heading, noiseRate, rng);
      if (isWall || !realMaze.inBounds(cx + fdx, cy + fdy)) break;
      cx += fdx; cy += fdy;
    }
  } else {
    for (const dir of senseDirs) {
      _readAndRecord(realMaze, knowledge, x, y, dir, noiseRate, rng);
    }
  }
}

function _readAndRecord(realMaze, knowledge, x, y, dir, noiseRate, rng) {
  let isWall = realMaze.hasWall(x, y, dir);
  if (noiseRate > 0 && rng && rng() < noiseRate) isWall = !isWall;
  knowledge.sense(x, y, dir, isWall);
  return isWall;
}
