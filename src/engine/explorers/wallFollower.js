import { DIRS, DIR_DELTA, TURN_LEFT, TURN_RIGHT, OPPOSITE } from '../constants.js';

/**
 * Wall follower explorer (left-hand or right-hand rule).
 * Detects infinite loops by tracking (cell, heading) pairs.
 * @param {import('../maze.js').Maze} realMaze
 * @param {import('../robot/knowledge.js').RobotKnowledge} knowledge
 * @param {number[][]} targets
 * @param {'left'|'right'} hand
 * @returns {{ steps: object[], success: boolean, error?: string }}
 */
export function runWallFollower(realMaze, knowledge, targets, hand = 'left', startPose = null) {
  const { size } = knowledge;
  const targetSet = new Set(targets.map(([gx, gy]) => gy * size + gx));
  const maxSteps = size * size * 4 * 4;
  const visited = new Set(); // "cellIdx:heading"

  let x = startPose?.x ?? 0;
  let y = startPose?.y ?? 0;
  let heading = startPose?.heading ?? 1;
  const steps = [];

  for (let step = 0; step < maxSteps; step++) {
    const stateKey = `${y * size + x}:${heading}`;
    if (visited.has(stateKey)) {
      return { steps, success: false, error: 'Échec : boucle infinie' };
    }
    visited.add(stateKey);

    // Sense walls around current cell
    for (const dir of DIRS) {
      const isWall = realMaze.hasWall(x, y, dir);
      knowledge.sense(x, y, dir, isWall);
    }
    knowledge.visit(x, y);
    steps.push({ x, y, heading, type: 'move' });

    if (targetSet.has(y * size + x)) return { steps, success: true };

    // Wall-follower logic
    const wallDir = hand === 'left' ? TURN_LEFT[heading] : TURN_RIGHT[heading];
    const fwdDir = heading;
    const otherDir = hand === 'left' ? TURN_RIGHT[heading] : TURN_LEFT[heading];
    const backDir = OPPOSITE[heading];

    if (!knowledge.isWall(x, y, wallDir)) {
      // Can move to the wall side → turn that way and step forward
      heading = wallDir;
      const [dx, dy] = DIR_DELTA[heading];
      x += dx; y += dy;
    } else if (!knowledge.isWall(x, y, fwdDir)) {
      // Go straight
      const [dx, dy] = DIR_DELTA[fwdDir];
      x += dx; y += dy;
    } else if (!knowledge.isWall(x, y, otherDir)) {
      heading = otherDir;
      const [dx, dy] = DIR_DELTA[heading];
      x += dx; y += dy;
    } else {
      // U-turn
      heading = backDir;
    }
  }

  return { steps, success: false, error: 'Limite de pas atteinte' };
}
