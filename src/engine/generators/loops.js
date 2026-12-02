import { DIRS, DIR_DELTA } from '../constants.js';
import { randInt } from '../rng.js';

/**
 * Add `count` extra openings (loops) to the maze.
 * A wall is only removed if both of its endpoint posts still have at least one wall.
 * @param {import('../maze.js').Maze} maze
 * @param {number} count
 * @param {() => number} rng
 */
export function addLoops(maze, count, rng) {
  const { size } = maze;
  // Collect all interior walls
  const candidates = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      for (const dir of [DIRS[0], DIRS[1]]) { // N and E only to avoid duplicates
        const [dx, dy] = DIR_DELTA[dir];
        const nx = x + dx, ny = y + dy;
        if (!maze.inBounds(nx, ny)) continue;
        if (maze.hasWall(x, y, dir)) {
          candidates.push([x, y, dir]);
        }
      }
    }
  }

  let added = 0;
  let tries = 0;
  const maxTries = count * 20;
  while (added < count && tries < maxTries && candidates.length > 0) {
    tries++;
    const idx = randInt(rng, candidates.length);
    const [x, y, dir] = candidates[idx];
    candidates.splice(idx, 1);
    if (!maze.hasWall(x, y, dir)) continue;
    if (bothPostsKeepWall(maze, x, y, dir)) {
      maze.removeWall(x, y, dir);
      added++;
    }
  }
}

/**
 * Check that removing the wall between (x,y) and its dir-neighbour
 * leaves both endpoint posts with at least one wall.
 */
function bothPostsKeepWall(maze, x, y, dir) {
  // For N wall of (x,y): posts are (x,y+1) and (x+1,y+1)
  // For E wall of (x,y): posts are (x+1,y) and (x+1,y+1)
  // We simulate removal and check
  const clone = maze.clone();
  clone.removeWall(x, y, dir);
  const posts = wallEndpointPosts(x, y, dir);
  for (const [px, py] of posts) {
    if (!postHasWall(clone, px, py)) return false;
  }
  return true;
}

function wallEndpointPosts(x, y, dir) {
  if (dir === 1) { // N
    return [[x, y + 1], [x + 1, y + 1]];
  } else { // E
    return [[x + 1, y], [x + 1, y + 1]];
  }
}

function postHasWall(maze, px, py) {
  const { size: _size } = maze;
  // Check the 4 possible walls around post (px,py)
  const checks = [
    [px - 1, py - 1, 1], // N of SW cell
    [px, py - 1, 1],     // N of SE cell
    [px - 1, py - 1, 2], // E of SW cell
    [px - 1, py, 2],     // E of NW cell
  ];
  for (const [cx, cy, d] of checks) {
    if (maze.inBounds(cx, cy) && maze.hasWall(cx, cy, d)) return true;
  }
  return false;
}
