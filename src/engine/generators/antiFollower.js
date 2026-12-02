import { N, E, S, W } from '../constants.js';

/**
 * Post (px,py) is a lattice point (corner of cells).
 *
 * Horizontal wall segment between posts (px,py)-(px+1,py):
 *   = N wall of cell (px, py-1)  [cell to the south of the wall]
 *   removeWall / addWall: cell (px, py-1), direction N
 *
 * Vertical wall segment between posts (px,py)-(px,py+1):
 *   = E wall of cell (px-1, py)  [cell to the west of the wall]
 *   removeWall / addWall: cell (px-1, py), direction E
 */

function hasHWall(maze, px, py) {
  const cx = px, cy = py - 1;
  if (cx >= 0 && cy >= 0 && cx < maze.size && cy < maze.size) return maze.hasWall(cx, cy, N);
  return false;
}

function hasVWall(maze, px, py) {
  const cx = px - 1, cy = py;
  if (cx >= 0 && cy >= 0 && cx < maze.size && cy < maze.size) return maze.hasWall(cx, cy, E);
  return false;
}

function addHWall(maze, px, py) {
  const cx = px, cy = py - 1;
  if (cx >= 0 && cy >= 0 && cx < maze.size && cy < maze.size) maze.addWall(cx, cy, N);
}

function addVWall(maze, px, py) {
  const cx = px - 1, cy = py;
  if (cx >= 0 && cy >= 0 && cx < maze.size && cy < maze.size) maze.addWall(cx, cy, E);
}

function removeHWall(maze, px, py) {
  const cx = px, cy = py - 1;
  if (cx >= 0 && cy >= 0 && cx < maze.size && cy < maze.size) maze.removeWall(cx, cy, N);
}

function removeVWall(maze, px, py) {
  const cx = px - 1, cy = py;
  if (cx >= 0 && cy >= 0 && cx < maze.size && cy < maze.size) maze.removeWall(cx, cy, E);
}

/** Count wall segments touching post (px,py). */
function wallCountAtPost(maze, px, py) {
  let count = 0;
  if (hasVWall(maze, px, py))     count++; // north vertical seg: (px,py)-(px,py+1)
  if (hasVWall(maze, px, py - 1)) count++; // south vertical seg: (px,py-1)-(px,py)
  if (hasHWall(maze, px, py))     count++; // east horizontal seg: (px,py)-(px+1,py)
  if (hasHWall(maze, px - 1, py)) count++; // west horizontal seg: (px-1,py)-(px,py)
  return count;
}

/**
 * Ensure the goal is NOT reachable by a wall follower.
 *
 * Strategy (ring-post / moat approach):
 * 1. Ring posts: lattice points (px,py) with px,py in {m-1, m, m+1}, except centre (m,m).
 * 2. Close all ring walls (segments between adjacent ring posts) to form a closed goal box.
 * 3. Open exactly one ring wall as the entrance.
 * 4. Remove all outward walls (ring-post to non-ring-post segments), provided the other post
 *    still has ≥1 wall after removal. Return true if all outward walls were removed.
 *
 * @param {import('../maze.js').Maze} maze
 * @returns {boolean}
 */
export function enforceAntiFollower(maze) {
  const n = maze.size;
  const m = n / 2; // e.g. 8 for 16×16

  const ringVals = [m - 1, m, m + 1];
  const isRingPost = (px, py) =>
    ringVals.includes(px) && ringVals.includes(py) && !(px === m && py === m);

  // ── Step 1: Close all ring walls (between adjacent ring posts) ──────────────
  // Enumerate all wall segments between adjacent ring posts
  const ringWalls = []; // { type, x, y } for removeWall/addWall API

  for (const px of ringVals) {
    for (const py of ringVals) {
      if (!isRingPost(px, py)) continue;
      // East neighbor (px+1,py): horizontal segment (px,py)-(px+1,py)
      if (isRingPost(px + 1, py)) {
        const key = `H:${px},${py}`;
        // avoid duplicates (each segment added once)
        if (!ringWalls.find(w => w.key === key)) {
          ringWalls.push({ key, type: 'H', hx: px, hy: py });
        }
      }
      // North neighbor (px,py+1): vertical segment (px,py)-(px,py+1)
      if (isRingPost(px, py + 1)) {
        const key = `V:${px},${py}`;
        if (!ringWalls.find(w => w.key === key)) {
          ringWalls.push({ key, type: 'V', vx: px, vy: py });
        }
      }
    }
  }

  // Close all ring walls
  for (const w of ringWalls) {
    if (w.type === 'H') addHWall(maze, w.hx, w.hy);
    else addVWall(maze, w.vx, w.vy);
  }

  // ── Step 2: Open exactly one ring wall as the entrance ──────────────────────
  // Choose the south wall of the bottom ring row: segment (m-1, m-1)-(m, m-1) or (m, m-1)-(m+1, m-1)
  // These are horizontal walls at the south side of the ring.
  // Open (m, m-1)-(m+1, m-1) → i.e. removeHWall(m, m-1)
  removeHWall(maze, m, m - 1);

  // ── Step 3: Remove all outward walls ────────────────────────────────────────
  const outwardSeen = new Set();
  let allRemoved = true;

  for (const px of ringVals) {
    for (const py of ringVals) {
      if (!isRingPost(px, py)) continue;

      const neighbors = [
        { qx: px,     qy: py + 1, type: 'V', vx: px,     vy: py     },
        { qx: px,     qy: py - 1, type: 'V', vx: px,     vy: py - 1 },
        { qx: px + 1, qy: py,     type: 'H', hx: px,     hy: py     },
        { qx: px - 1, qy: py,     type: 'H', hx: px - 1, hy: py     },
      ];

      for (const nb of neighbors) {
        if (isRingPost(nb.qx, nb.qy)) continue; // ring wall, leave alone

        const key = nb.type === 'V' ? `V:${nb.vx},${nb.vy}` : `H:${nb.hx},${nb.hy}`;
        if (outwardSeen.has(key)) continue;
        outwardSeen.add(key);

        const exists = nb.type === 'V'
          ? hasVWall(maze, nb.vx, nb.vy)
          : hasHWall(maze, nb.hx, nb.hy);
        if (!exists) continue;

        const otherCount = wallCountAtPost(maze, nb.qx, nb.qy);
        if (otherCount <= 1) {
          allRemoved = false;
          continue;
        }

        if (nb.type === 'V') removeVWall(maze, nb.vx, nb.vy);
        else removeHWall(maze, nb.hx, nb.hy);
      }
    }
  }

  return allRemoved;
}
