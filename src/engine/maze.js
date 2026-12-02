import { N, E, S, W, DIRS, DIR_DELTA, OPPOSITE, goalCells } from './constants.js';

/**
 * Maze: 16×16 (or other size) grid of cells.
 * walls[y * size + x] is a bitmask of present walls (N=1, E=2, S=4, W=8).
 * Perimeter and all interior walls start fully walled.
 */
export class Maze {
  /** @param {number} size */
  constructor(size = 16) {
    this.size = size;
    // Start fully walled
    this.walls = new Uint8Array(size * size).fill(N | E | S | W);
    this._buildPerimeter();
  }

  _buildPerimeter() {
    const { size, walls } = this;
    for (let x = 0; x < size; x++) {
      walls[x] |= S;             // bottom row: south wall
      walls[(size - 1) * size + x] |= N; // top row: north wall
    }
    for (let y = 0; y < size; y++) {
      walls[y * size] |= W;              // left col: west wall
      walls[y * size + size - 1] |= E;  // right col: east wall
    }
  }

  /** @param {number} x @param {number} y @returns {number} */
  idx(x, y) { return y * this.size + x; }

  /** @param {number} x @param {number} y @returns {boolean} */
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.size && y < this.size; }

  /** @param {number} x @param {number} y @param {number} dir @returns {boolean} */
  hasWall(x, y, dir) { return (this.walls[this.idx(x, y)] & dir) !== 0; }

  /**
   * Remove wall between (x,y) and its neighbour in direction dir.
   * Keeps both sides consistent.
   */
  removeWall(x, y, dir) {
    const [dx, dy] = DIR_DELTA[dir];
    const nx = x + dx, ny = y + dy;
    this.walls[this.idx(x, y)] &= ~dir;
    if (this.inBounds(nx, ny)) this.walls[this.idx(nx, ny)] &= ~OPPOSITE[dir];
  }

  /** Add wall between (x,y) and its neighbour in direction dir. */
  addWall(x, y, dir) {
    const [dx, dy] = DIR_DELTA[dir];
    const nx = x + dx, ny = y + dy;
    this.walls[this.idx(x, y)] |= dir;
    if (this.inBounds(nx, ny)) this.walls[this.idx(nx, ny)] |= OPPOSITE[dir];
  }

  /** @returns {Maze} deep copy */
  clone() {
    const m = new Maze(this.size);
    m.walls.set(this.walls);
    return m;
  }

  /**
   * Flood-fill distances from goal cells (BFS) through open walls.
   * unknownOpen: treat unknown walls (not present in walls) as open if true.
   * Returns Int16Array of distances, -1 = unreachable.
   * @param {number[][]} targets
   * @param {Uint8Array} [knownMask] - bitmask of known wall sides per cell; if null all known
   * @param {boolean} [unknownOpen]
   * @returns {Int16Array}
   */
  floodFill(targets, knownMask = null, unknownOpen = false) {
    const { size } = this;
    const dist = new Int16Array(size * size).fill(-1);
    const queue = [];
    for (const [gx, gy] of targets) {
      if (this.inBounds(gx, gy)) {
        dist[this.idx(gx, gy)] = 0;
        queue.push([gx, gy]);
      }
    }
    let head = 0;
    while (head < queue.length) {
      const [x, y] = queue[head++];
      const d = dist[this.idx(x, y)];
      for (const dir of DIRS) {
        const [dx, dy] = DIR_DELTA[dir];
        const nx = x + dx, ny = y + dy;
        if (!this.inBounds(nx, ny)) continue;
        if (dist[this.idx(nx, ny)] !== -1) continue;
        // Check wall
        const wallPresent = (this.walls[this.idx(x, y)] & dir) !== 0;
        if (knownMask) {
          const known = (knownMask[this.idx(x, y)] & dir) !== 0;
          if (known) {
            if (wallPresent) continue;
          } else {
            if (!unknownOpen) continue; // treat unknown as wall
          }
        } else {
          if (wallPresent) continue;
        }
        dist[this.idx(nx, ny)] = d + 1;
        queue.push([nx, ny]);
      }
    }
    return dist;
  }

  /** Validate competition rules. Returns array of error strings (empty = valid). */
  validate() {
    const errors = [];
    const { size } = this;

    // 1. Perimeter closed
    for (let x = 0; x < size; x++) {
      if (!this.hasWall(x, 0, S)) errors.push('Périmètre ouvert : bas');
      if (!this.hasWall(x, size - 1, N)) errors.push('Périmètre ouvert : haut');
    }
    for (let y = 0; y < size; y++) {
      if (!this.hasWall(0, y, W)) errors.push('Périmètre ouvert : gauche');
      if (!this.hasWall(size - 1, y, E)) errors.push('Périmètre ouvert : droite');
    }

    // 2. Start cell: (0,0) faces north, 3 walls
    const startWalls = this.walls[0];
    if (!(startWalls & S)) errors.push('Case départ : mur Sud manquant');
    if (!(startWalls & W)) errors.push('Case départ : mur Ouest manquant');
    if (!(startWalls & E)) errors.push('Case départ : mur Est manquant');
    if (startWalls & N) errors.push('Case départ : sortie Nord bloquée');

    // 3. Goal reachable from (0,0)
    const goal = goalCells(size);
    const dist = this.floodFill(goal);
    if (dist[0] === -1) errors.push('Arrivée non accessible depuis le départ');

    // 4. Every post (except centre post) touches at least one wall
    // A post at (px, py) in [0..size] × [0..size] touches cells:
    // SW=(px-1,py-1), SE=(px,py-1), NW=(px-1,py), NE=(px,py)
    // The post "touches a wall" if any adjacent cell-wall bitmask uses it.
    const cx = size / 2, cy = size / 2;
    for (let py = 0; py <= size; py++) {
      for (let px = 0; px <= size; px++) {
        if (px === cx && py === cy) continue; // centre post exempt
        let touches = false;
        // Check the 4 possible walls connecting to this post
        // East wall of (px-1, py-1): connects post (px-1,py-1)-(px,py-1) — no
        // We check walls that have this post as an endpoint
        // Post (px,py) is corner of cells. Horizontal walls: N of (px-1,py-1) == between row py-1 and py on column px-1
        // Vertical walls: E of (px-1,py-1) == between col px-1 and px on row py-1
        // Post touched if: N wall of cell (px-1,py-1), or S wall of (px-1,py), etc.
        // Simpler: a post at (px,py) is touched by:
        // - N wall of (px-1, py-1) — i.e. east end of that wall
        // - N wall of (px, py-1)   — west end
        // - E wall of (px-1, py-1) — north end
        // - E wall of (px-1, py)   — south end
        // Each post is touched by up to 4 wall segments.
        // Check all 8 representations (N/S and E/W are the same wall seen from both sides)
        // so border posts at py=0 or px=0 are covered by the S/W side checks.
        const checks = [
          [px - 1, py - 1, N],
          [px,     py - 1, N],
          [px - 1, py,     S],  // same walls as the two N-checks above, seen from above
          [px,     py,     S],
          [px - 1, py - 1, E],
          [px - 1, py,     E],
          [px,     py - 1, W],  // same walls as the two E-checks above, seen from right
          [px,     py,     W],
        ];
        for (const [cx2, cy2, d] of checks) {
          if (this.inBounds(cx2, cy2) && this.hasWall(cx2, cy2, d)) {
            touches = true; break;
          }
        }
        if (!touches) errors.push(`Poteau (${px},${py}) sans mur`);
      }
    }

    return errors;
  }

  /**
   * Check if the goal is reachable by a wall follower (left-hand rule).
   * Returns true if wall follower can reach the goal.
   */
  isGoalReachableByWallFollower() {
    const goal = goalCells(this.size);
    const goalSet = new Set(goal.map(([x, y]) => this.idx(x, y)));
    const maxSteps = this.size * this.size * 4 * 4;
    let x = 0, y = 0, dir = N;
    for (let step = 0; step < maxSteps; step++) {
      if (goalSet.has(this.idx(x, y))) return true;
      // Left-hand rule
      const left = { [N]: W, [W]: S, [S]: E, [E]: N }[dir];
      const [ldx, ldy] = DIR_DELTA[left];
      if (!this.hasWall(x, y, left)) {
        x += ldx; y += ldy; dir = left;
      } else if (!this.hasWall(x, y, dir)) {
        const [dx, dy] = DIR_DELTA[dir];
        x += dx; y += dy;
      } else {
        const right = { [N]: E, [E]: S, [S]: W, [W]: N }[dir];
        const opp = OPPOSITE[dir];
        if (!this.hasWall(x, y, right)) {
          dir = right;
        } else {
          dir = opp;
        }
      }
    }
    return goalSet.has(this.idx(x, y));
  }
}
