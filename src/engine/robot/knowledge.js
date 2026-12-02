import { N, E, S, W, DIRS, DIR_DELTA, OPPOSITE } from '../constants.js';

/**
 * The robot's internal map.
 * Per cell, tracks which wall sides are known and what their value is.
 * Bit layout: same as Maze.walls (N=1, E=2, S=4, W=8).
 * knownMask[i]: bits set = that side is known.
 * wallMap[i]:   bits set = that side is a wall (only meaningful if also known).
 */
export class RobotKnowledge {
  /** @param {number} size */
  constructor(size = 16) {
    this.size = size;
    this.wallMap = new Uint8Array(size * size);
    this.knownMask = new Uint8Array(size * size);
    this.visitCount = new Uint8Array(size * size);
    this._initPerimeter();
  }

  _initPerimeter() {
    const { size } = this;
    for (let x = 0; x < size; x++) {
      this._setKnown(x, 0, S, true);
      this._setKnown(x, size - 1, N, true);
    }
    for (let y = 0; y < size; y++) {
      this._setKnown(0, y, W, true);
      this._setKnown(size - 1, y, E, true);
    }
  }

  idx(x, y) { return y * this.size + x; }
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.size && y < this.size; }

  /** @param {number} x @param {number} y @param {number} dir @param {boolean} isWall */
  _setKnown(x, y, dir, isWall) {
    const i = this.idx(x, y);
    this.knownMask[i] |= dir;
    if (isWall) this.wallMap[i] |= dir;
    else this.wallMap[i] &= ~dir;
    // Mirror to neighbour
    const [dx, dy] = DIR_DELTA[dir];
    const nx = x + dx, ny = y + dy;
    if (this.inBounds(nx, ny)) {
      const opp = OPPOSITE[dir];
      const j = this.idx(nx, ny);
      this.knownMask[j] |= opp;
      if (isWall) this.wallMap[j] |= opp;
      else this.wallMap[j] &= ~opp;
    }
  }

  /**
   * Record a sensor reading for cell (x,y) in direction dir.
   * @param {number} x @param {number} y @param {number} dir @param {boolean} isWall
   */
  sense(x, y, dir, isWall) {
    if ((this.knownMask[this.idx(x, y)] & dir) === 0) {
      this._setKnown(x, y, dir, isWall);
    }
  }

  isKnown(x, y, dir) { return (this.knownMask[this.idx(x, y)] & dir) !== 0; }
  isWall(x, y, dir) { return (this.wallMap[this.idx(x, y)] & dir) !== 0; }

  /** Mark cell visited */
  visit(x, y) { this.visitCount[this.idx(x, y)]++; }

  /** Clone the knowledge object */
  clone() {
    const k = new RobotKnowledge(this.size);
    k.wallMap.set(this.wallMap);
    k.knownMask.set(this.knownMask);
    k.visitCount.set(this.visitCount);
    return k;
  }

  /**
   * Flood-fill distances from targets on the robot's map.
   * unknownOpen: treat unknown walls as open (optimistic).
   * @param {number[][]} targets
   * @param {boolean} [unknownOpen=true]
   * @returns {Int16Array}
   */
  floodFill(targets, unknownOpen = true) {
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
        const known = this.isKnown(x, y, dir);
        const wall = this.isWall(x, y, dir);
        if (known && wall) continue;
        if (!known && !unknownOpen) continue;
        dist[this.idx(nx, ny)] = d + 1;
        queue.push([nx, ny]);
      }
    }
    return dist;
  }

  /**
   * Check if all cells reachable from start are fully known.
   * @param {number[][]} goalCells
   * @returns {boolean}
   */
  isFullyExplored(goalCells) {
    const optDist = this.floodFill(goalCells, true);
    const safeDist = this.floodFill(goalCells, false);
    return optDist[0] === safeDist[0];
  }
}
