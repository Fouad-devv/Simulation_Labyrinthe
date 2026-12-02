import { CELL_SIZE_M, OPPOSITE } from '../constants.js';

/** Robot motion presets */
export const PRESETS = {
  prototype: {
    name: 'Prototype (version A)',
    exploreSpeed: 0.4,
    exploreAccel: 1.5,
    pivotTurn90: 0.35,
    pivotTurn180: 0.6,
    runVMax: 1.5,
    runAccel: 3,
    latAccel: 3,
    turnRadius: 0.09,
  },
  competition: {
    name: 'Compétition (version B)',
    exploreSpeed: 0.7,
    exploreAccel: 3,
    pivotTurn90: 0.25,
    pivotTurn180: 0.45,
    runVMax: 3,
    runAccel: 6,
    latAccel: 8,
    turnRadius: 0.09,
  },
};

/**
 * Trapezoidal velocity profile: accelerate, cruise, decelerate.
 * Returns { time, distance } for moving from v0 to v1 over `dist` metres.
 * If dist is too short to reach vMax, uses triangular profile.
 * @param {number} dist - metres
 * @param {number} v0 - initial speed m/s
 * @param {number} v1 - final speed m/s
 * @param {number} vMax - cruise speed m/s
 * @param {number} accel - acceleration m/s²
 * @returns {{ time: number, peakV: number }}
 */
export function trapezoidTime(dist, v0, v1, vMax, accel) {
  if (dist <= 0) return { time: 0, peakV: v0 };
  // Distance to accelerate from v0 to vMax and decelerate to v1
  const dAccel = (vMax * vMax - v0 * v0) / (2 * accel);
  const dDecel = (vMax * vMax - v1 * v1) / (2 * accel);
  const dCruise = dist - dAccel - dDecel;

  if (dCruise >= 0) {
    // Trapezoidal
    const tAccel = (vMax - v0) / accel;
    const tDecel = (vMax - v1) / accel;
    const tCruise = dCruise / vMax;
    return { time: tAccel + tCruise + tDecel, peakV: vMax };
  } else {
    // Triangular: find peak speed
    // d = (vp² - v0²)/(2a) + (vp² - v1²)/(2a) → vp² = a*d + (v0²+v1²)/2
    const vp = Math.sqrt(accel * dist + (v0 * v0 + v1 * v1) / 2);
    const tAccel = (vp - v0) / accel;
    const tDecel = (vp - v1) / accel;
    return { time: tAccel + tDecel, peakV: vp };
  }
}

/**
 * Time for a smooth 90° turn at radius r with lateral acceleration aLat.
 * v_turn = sqrt(aLat * r), arc length = pi*r/2.
 * @param {number} r - turn radius m
 * @param {number} aLat - lateral accel m/s²
 * @returns {{ time: number, speed: number, arcLength: number }}
 */
export function smoothTurnTime(r, aLat) {
  const v = Math.sqrt(aLat * r);
  const arcLen = Math.PI * r / 2;
  return { time: arcLen / v, speed: v, arcLength: arcLen };
}

/**
 * Compute total speed-run time for a given path (array of [x,y]) and headings.
 * Merges consecutive same-heading cells into straight runs; trapezoidal/triangular
 * profile per run; turn arc time (smoothTurnTime) is included in each non-last
 * segment so that sum(segment.time) === totalTime.
 * @param {[number,number][]} path
 * @param {number[]} headings - headings[i] = heading when at path[i]
 * @param {object} preset
 * @returns {{ totalTime: number, segments: object[] }}
 */
export function computeSpeedRunTime(path, headings, preset) {
  const { runVMax, runAccel, latAccel, turnRadius } = preset;
  const { time: turnTime, speed: vTurn } = smoothTurnTime(turnRadius, latAccel);
  const segments = [];

  if (path.length < 2) return { totalTime: 0, segments };

  // Group consecutive steps with the same direction into straight runs.
  // Step i (0-indexed) goes from path[i] → path[i+1] in direction headings[i+1].
  const runs = [];
  let ri = 0;
  while (ri < path.length - 1) {
    const dir = headings[ri + 1];
    let re = ri;
    while (re + 1 < path.length - 1 && headings[re + 2] === dir) re++;
    runs.push({
      x1: path[ri][0], y1: path[ri][1],
      x2: path[re + 1][0], y2: path[re + 1][1],
      heading: dir,
      dist: (re - ri + 1) * CELL_SIZE_M,
    });
    ri = re + 1;
  }

  let v0 = 0;
  let totalTime = 0;
  for (let j = 0; j < runs.length; j++) {
    const run = runs[j];
    const isLast = j === runs.length - 1;
    const v1 = isLast ? 0 : vTurn;
    const { time: straightTime } = trapezoidTime(run.dist, v0, v1, runVMax, runAccel);
    // Include turn arc time in the segment so sum(seg.time) === totalTime.
    const segTime = isLast ? straightTime : straightTime + turnTime;
    segments.push({ x1: run.x1, y1: run.y1, x2: run.x2, y2: run.y2,
                    heading: run.heading, dist: run.dist, time: segTime, v0, v1 });
    totalTime += segTime;
    v0 = isLast ? 0 : vTurn;
  }

  return { totalTime, segments };
}

/**
 * Compute exploration time for a list of moves.
 * Each move: { type: 'move'|'turn', heading, prevHeading }.
 * @param {object[]} steps
 * @param {object} preset
 * @returns {number} total simulated time (seconds)
 */
export function computeExploreTime(steps, preset) {
  const timings = computeExploreTimings(steps, preset);
  return timings.reduce((s, t) => s + t, 0);
}

/**
 * Per-step timing array: timings[i] = time elapsed arriving at steps[i].
 * timings[0] = 0 (already at start). Sum equals computeExploreTime.
 * @param {object[]} steps
 * @param {object} preset
 * @returns {number[]}
 */
export function computeExploreTimings(steps, preset) {
  const { exploreSpeed, exploreAccel, pivotTurn90, pivotTurn180 } = preset;
  const timings = new Array(steps.length).fill(0);
  for (let i = 1; i < steps.length; i++) {
    const prev = steps[i - 1], curr = steps[i];
    const dx = Math.abs(curr.x - prev.x), dy = Math.abs(curr.y - prev.y);
    const dist = (dx + dy) * CELL_SIZE_M;
    let dt = 0;
    if (prev.heading !== curr.heading) {
      const isUTurn = curr.heading === OPPOSITE[prev.heading];
      dt += isUTurn ? pivotTurn180 : pivotTurn90;
    }
    const { time: moveTime } = trapezoidTime(dist, 0, 0, exploreSpeed, exploreAccel);
    dt += moveTime;
    timings[i] = dt;
  }
  return timings;
}
