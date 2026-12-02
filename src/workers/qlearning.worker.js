import { Maze } from '../engine/maze.js';
import { goalCells } from '../engine/constants.js';

const HEADING = [1, 2, 4, 8];
const DIR_DELTA = { 1: [0, 1], 2: [1, 0], 4: [0, -1], 8: [-1, 0] };

self.onmessage = function (e) {
  const { type, walls, size, options = {} } = e.data;

  if (type !== 'train') return;

  const maze = new Maze(size || 16);
  maze.walls.set(walls);

  const {
    episodes = 500,
    alpha = 0.1,
    gamma = 0.95,
    epsilonStart = 1.0,
    epsilonDecay = 0.995,
  } = options;

  const epsilonEnd = 0.05;
  const { size: sz } = maze;
  const targets = goalCells(sz);
  const targetSet = new Set(targets.map(([x, y]) => y * sz + x));
  const numStates = sz * sz;
  const numActions = 4;

  const Q = new Float32Array(numStates * numActions).fill(0);
  const stepsPerEpisode = [];
  let epsilon = epsilonStart;

  const REPORT_INTERVAL = 50;

  for (let ep = 0; ep < episodes; ep++) {
    let x = 0, y = 0;
    let steps = 0;
    const maxSteps = sz * sz * 4;

    while (!targetSet.has(y * sz + x) && steps < maxSteps) {
      const state = y * sz + x;
      let action;

      if (Math.random() < epsilon) {
        action = Math.floor(Math.random() * numActions);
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
        if (targetSet.has(ny * sz + nx)) reward = 100;
      } else {
        reward = -5;
      }

      const nextState = ny * sz + nx;
      let maxNext = -Infinity;
      for (let a = 0; a < numActions; a++) {
        if (Q[nextState * numActions + a] > maxNext) maxNext = Q[nextState * numActions + a];
      }

      Q[state * numActions + action] += alpha * (reward + gamma * maxNext - Q[state * numActions + action]);
      x = nx; y = ny;
      steps++;
    }

    stepsPerEpisode.push(steps);
    epsilon = Math.max(epsilonEnd, epsilon * epsilonDecay);

    if (ep % REPORT_INTERVAL === 0) {
      self.postMessage({ type: 'progress', episode: ep, epsilon, steps });
    }
  }

  self.postMessage({
    type: 'done',
    Q,
    stepsPerEpisode,
  }, [Q.buffer]);
};
