/**
 * Timeline of simulation events with simulated timestamps.
 * Events are appended by the simulation runner.
 * Snapshots are stored every SNAPSHOT_INTERVAL events for fast seeking.
 */

export const SNAPSHOT_INTERVAL = 50;

/**
 * @typedef {Object} SimEvent
 * @property {string} type - 'move'|'turn'|'sense'|'flood'|'phaseStart'|'phaseEnd'|'planExpand'|'runSegment'|'pathFound'
 * @property {number} simTime - simulated time in seconds
 * @property {object} data - event-specific payload
 */

export class Timeline {
  constructor(size = 16) {
    /** @type {SimEvent[]} */
    this.events = [];
    /** @type {{ eventIdx: number, floodEventIdx: number, visitedMask: Uint8Array }[]} */
    this.snapshots = [];
    this.currentSimTime = 0;
    this.size = size;
    this._lastFloodIdx = -1;
    this._visitedMask = new Uint8Array(size * size);
  }

  /**
   * @param {string} type
   * @param {object} data
   * @param {number} [dt] - time delta since last event
   */
  push(type, data, dt = 0) {
    this.currentSimTime += dt;
    this.events.push({ type, simTime: this.currentSimTime, data });

    if (type === 'flood') this._lastFloodIdx = this.events.length - 1;
    if (type === 'move') this._visitedMask[data.y * this.size + data.x] = 1;

    if (this.events.length % SNAPSHOT_INTERVAL === 0) {
      this.snapshots.push({
        eventIdx: this.events.length - 1,
        floodEventIdx: this._lastFloodIdx,
        visitedMask: new Uint8Array(this._visitedMask),
      });
    }
  }

  /** Find the nearest snapshot at or before eventIdx */
  nearestSnapshot(eventIdx) {
    let best = { eventIdx: -1, floodEventIdx: -1, visitedMask: null };
    for (const s of this.snapshots) {
      if (s.eventIdx <= eventIdx) best = s;
      else break;
    }
    return best;
  }

  get length() { return this.events.length; }

  /**
   * Reconstruct robot state at a given event index.
   * Uses O(SNAPSHOT_INTERVAL) lookup via snapshots.
   * @param {number} idx
   * @returns {{ robot: {x,y,heading}, known: boolean[], flood: Int16Array|null, wallMap: Uint8Array|null, knownMask: Uint8Array|null }}
   */
  stateAt(idx) {
    const clampedIdx = Math.max(0, Math.min(idx, this.events.length - 1));
    const n = this.size;

    // Robot position: scan backwards for last move or runSegment
    let rx = 0, ry = 0, rh = 1;
    for (let i = clampedIdx; i >= 0; i--) {
      const ev = this.events[i];
      if (ev.type === 'move') { rx = ev.data.x; ry = ev.data.y; rh = ev.data.heading; break; }
      if (ev.type === 'runSegment') { rx = ev.data.x2; ry = ev.data.y2; rh = ev.data.heading; break; }
    }

    const snap = this.nearestSnapshot(clampedIdx);
    const scanStart = snap.eventIdx + 1; // gap to scan: [scanStart, clampedIdx]

    // known: start from snapshot's visited state, fill the gap
    const visitedArr = snap.visitedMask ? new Uint8Array(snap.visitedMask) : new Uint8Array(n * n);
    for (let i = scanStart; i <= clampedIdx; i++) {
      const ev = this.events[i];
      if (ev.type === 'move') visitedArr[ev.data.y * n + ev.data.x] = 1;
    }
    const known = Array.from(visitedArr, v => v === 1);

    // flood: scan backwards in the gap for the most recent flood event
    let floodData = null;
    for (let i = clampedIdx; i >= scanStart; i--) {
      if (this.events[i].type === 'flood') { floodData = this.events[i].data; break; }
    }
    // fall back to the flood event recorded at snapshot time
    if (!floodData && snap.floodEventIdx >= 0) {
      floodData = this.events[snap.floodEventIdx].data;
    }

    if (floodData) {
      return {
        robot: { x: rx, y: ry, heading: rh },
        known,
        flood: floodData.dist,
        wallMap: floodData.wallMap,
        knownMask: floodData.knownMask,
      };
    }

    // No flood events yet — Manhattan approximation fallback
    const m = Math.floor(n / 2);
    const goalXY = [[m - 1, m - 1], [m, m - 1], [m - 1, m], [m, m]];
    const flood = new Int16Array(n * n);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        flood[y * n + x] = Math.min(...goalXY.map(([gx, gy]) => Math.abs(x - gx) + Math.abs(y - gy)));
      }
    }
    return { robot: { x: rx, y: ry, heading: rh }, known, flood, wallMap: null, knownMask: null };
  }

  /** Find the phase boundaries by type='phaseStart'/'phaseEnd' */
  getPhases() {
    const phases = [];
    let current = null;
    for (let i = 0; i < this.events.length; i++) {
      const ev = this.events[i];
      if (ev.type === 'phaseStart') {
        current = { name: ev.data.name, phase: ev.data.phase, startIdx: i, startTime: ev.simTime };
      } else if (ev.type === 'phaseEnd' && current) {
        phases.push({ ...current, endIdx: i, endTime: ev.simTime });
        current = null;
      }
    }
    return phases;
  }
}
