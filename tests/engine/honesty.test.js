import { describe, it, expect } from 'vitest';
import { generateMaze } from '../../src/engine/generators/index.js';
import { RobotKnowledge } from '../../src/engine/robot/knowledge.js';
import { runFloodFill } from '../../src/engine/explorers/floodFill.js';
import { goalCells, DIRS, DIR_DELTA } from '../../src/engine/constants.js';

describe('Flood-fill explorer — honesty (no real-maze cheating)', () => {

  it('blindfold: hasWall only called at visited cells (IR sensor)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const realMaze = generateMaze({ size: 6, seed });
      const knowledge = new RobotKnowledge(realMaze.size);
      const goals = goalCells(realMaze.size);

      const readCells = [];
      const proxy = new Proxy(realMaze, {
        get(target, prop) {
          if (prop === 'hasWall') {
            return (cx, cy, dir) => {
              readCells.push(`${cx},${cy}`);
              return target.hasWall(cx, cy, dir);
            };
          }
          return typeof target[prop] === 'function' ? target[prop].bind(target) : target[prop];
        },
      });

      readCells.length = 0;
      const steps = runFloodFill(proxy, knowledge, goals, 'ir');
      const visitedSet = new Set(steps.map(s => `${s.x},${s.y}`));

      for (const cellKey of readCells) {
        expect(visitedSet.has(cellKey), `seed ${seed}: hasWall called at unvisited cell ${cellKey}`).toBe(true);
      }
    }
  });

  it('flood-honesty: chosen move always goes to minimum flood-dist neighbour', () => {
    const SIZE = 6;
    for (let seed = 1; seed <= 10; seed++) {
      const realMaze = generateMaze({ size: SIZE, seed });
      const knowledge = new RobotKnowledge(SIZE);
      const goals = goalCells(SIZE);
      const steps = runFloodFill(realMaze, knowledge, goals, 'ir');

      for (let i = 0; i < steps.length - 1; i++) {
        const { x, y } = steps[i];
        const { dist, wallMap, knownMask } = steps[i].flood;

        const nextX = steps[i + 1].x;
        const nextY = steps[i + 1].y;
        const chosenDist = dist[nextY * SIZE + nextX];

        // Find minimum flood dist reachable from (x,y) using knowledge snapshot at step i
        let minDist = Infinity;
        for (const dir of DIRS) {
          const [dx, dy] = DIR_DELTA[dir];
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
          const ci = y * SIZE + x;
          const known = (knownMask[ci] & dir) !== 0;
          const wall  = (wallMap[ci]  & dir) !== 0;
          if (known && wall) continue;
          const nd = dist[ny * SIZE + nx];
          if (nd === -1) continue;
          if (nd < minDist) minDist = nd;
        }

        expect(chosenDist, `seed ${seed} step ${i}: moved to dist ${chosenDist}, min was ${minDist}`).toBe(minDist);
      }
    }
  });

});
