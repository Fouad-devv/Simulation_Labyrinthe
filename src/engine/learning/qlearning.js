import { DIR_DELTA, goalCells } from '../constants.js';

/**
 * Q-learning agent for Micromouse.
 * State = cell index. Actions = 4 directions.
 * @param {import('../maze.js').Maze} maze
 * @param {object} opts
 * @param {number} [opts.episodes=500]
 * @param {number} [opts.alpha=0.1]
 * @param {number} [opts.gamma=0.95]
 * @param {number} [opts.epsilonStart=1.0]
 * @param {number} [opts.epsilonEnd=0.05]
 * @param {number} [opts.epsilonDecay=0.995]
 * @param {() => number} [opts.rng]
 * @param {(progress: object) => void} [opts.onProgress]
 * @returns {{ Q: Float32Array, policy: Uint8Array, stepsPerEpisode: number[], totalSteps: number }}
 */
export function runQLearning(maze, opts = {}) {
  const {
    episodes = 500,
    alpha = 0.1,
    gamma = 0.95,
    epsilonStart = 1.0,
    epsilonEnd = 0.05,
    epsilonDecay = 0.995,
    rng = Math.random,
    onProgress = null,
  } = opts;

  const { size } = maze;
  const targets = goalCells(size);
  const goalSet = new Set(targets.map(([x, y]) => y * size + x));
  const numStates = size * size;
  const numActions = 4; // N E S W → indices 0 1 2 3
  const HEADING = [1, 2, 4, 8];

  const Q = new Float32Array(numStates * numActions).fill(0);
  const stepsPerEpisode = [];
  let epsilon = epsilonStart;
  let totalSteps = 0;

  for (let ep = 0; ep < episodes; ep++) {
    let x = 0, y = 0;
    let steps = 0;
    const maxSteps = size * size * 4;

    while (!goalSet.has(y * size + x) && steps < maxSteps) {
      const state = y * size + x;
      let action;

      // ε-greedy
      if (rng() < epsilon) {
        action = Math.floor(rng() * numActions);
      } else {
        let best = -Infinity, bestA = 0;
        for (let a = 0; a < numActions; a++) {
          if (Q[state * numActions + a] > best) { best = Q[state * numActions + a]; bestA = a; }
        }
        action = bestA;
      }

      const dir = HEADING[action];
      const [dx, dy] = DIR_DELTA[dir];
      let nx = x, ny = y;
      let reward = -1;

      if (!maze.hasWall(x, y, dir)) {
        nx = x + dx; ny = y + dy;
        if (goalSet.has(ny * size + nx)) reward = 100;
      } else {
        reward = -5; // hit wall
      }

      const nextState = ny * size + nx;
      let maxNext = -Infinity;
      for (let a = 0; a < numActions; a++) {
        if (Q[nextState * numActions + a] > maxNext) maxNext = Q[nextState * numActions + a];
      }

      Q[state * numActions + action] += alpha * (reward + gamma * maxNext - Q[state * numActions + action]);
      x = nx; y = ny;
      steps++;
      totalSteps++;
    }

    stepsPerEpisode.push(steps);
    epsilon = Math.max(epsilonEnd, epsilon * epsilonDecay);

    if (onProgress && ep % 50 === 0) {
      onProgress({ episode: ep, epsilon, steps, totalSteps });
    }
  }

  // Extract greedy policy
  const policy = new Uint8Array(numStates);
  for (let s = 0; s < numStates; s++) {
    let best = -Infinity, bestA = 0;
    for (let a = 0; a < numActions; a++) {
      if (Q[s * numActions + a] > best) { best = Q[s * numActions + a]; bestA = a; }
    }
    policy[s] = HEADING[bestA];
  }

  return { Q, policy, stepsPerEpisode, totalSteps };
}

/**
 * Extract greedy path from Q-table.
 * @param {Float32Array} Q
 * @param {number} size
 * @param {number[][]} targets
 * @returns {[number,number][]}
 */
export function greedyPath(Q, size, targets) {
  const targetSet = new Set(targets.map(([x, y]) => y * size + x));
  const HEADING = [1, 2, 4, 8];
  const path = [[0, 0]];
  const visited = new Set([0]);
  let x = 0, y = 0;
  const maxSteps = size * size * 2;

  for (let step = 0; step < maxSteps; step++) {
    const state = y * size + x;
    if (targetSet.has(state)) break;
    let best = -Infinity, bestA = 0;
    for (let a = 0; a < 4; a++) {
      if (Q[state * 4 + a] > best) { best = Q[state * 4 + a]; bestA = a; }
    }
    const dir = HEADING[bestA];
    const [dx, dy] = DIR_DELTA[dir];
    x += dx; y += dy;
    const idx = y * size + x;
    if (visited.has(idx)) break;
    visited.add(idx);
    path.push([x, y]);
  }
  return path;
}
