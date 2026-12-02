import { goalCells, DIRS, DIR_DELTA, N } from '../constants.js';
import { RobotKnowledge } from '../robot/knowledge.js';
import { runFloodFill } from '../explorers/floodFill.js';
import { runWallFollower } from '../explorers/wallFollower.js';
import { runDFS } from '../explorers/dfsExplorer.js';
import { astar } from '../planners/astar.js';
import { dijkstra } from '../planners/dijkstra.js';
import { bfs } from '../planners/bfs.js';
import { Timeline } from './timeline.js';
import { computeExploreTime, computeExploreTimings, computeSpeedRunTime, PRESETS } from '../motion/profile.js';
import { CELL_SIZE_M } from '../constants.js';

/**
 * @typedef {Object} SimOptions
 * @property {'floodFill'|'wallLeft'|'wallRight'|'dfs'} explorer
 * @property {'astar'|'dijkstra'|'bfs'} planner
 * @property {'ir'|'tof'} sensorModel
 * @property {number} tofRange
 * @property {number} noiseRate
 * @property {'prototype'|'competition'} preset
 * @property {number} turnPenalty
 * @property {boolean} verification
 * @property {number} verificationMaxTrips
 * @property {() => number} [rng]
 */

/**
 * Run a full simulation and return a timeline of events plus results.
 * This is a pure function (no React, no DOM).
 * @param {import('../maze.js').Maze} maze
 * @param {SimOptions} options
 * @returns {{ timeline: Timeline, results: object }}
 */
export function runSimulation(maze, options = {}) {
  const {
    explorer = 'floodFill',
    planner = 'astar',
    sensorModel = 'ir',
    tofRange = 1,
    noiseRate = 0,
    preset: presetName = 'prototype',
    turnPenalty = 0.4,
    verification = true,
    verificationMaxTrips = 200,
    rng = null,
  } = options;

  const preset = PRESETS[presetName];
  const { size } = maze;
  const timeline = new Timeline(size);
  const targets = goalCells(size);
  const knowledge = new RobotKnowledge(size);

  const results = {
    phases: [],
    success: false,
    optimalPathProved: false,
    pathLength: 0,
    pathTurns: 0,
    plannerMs: 0,
    plannerExpanded: 0,
    totalSimTime: 0,
  };

  const cpuStart = performance.now();

  // ── Phase 1: Exploration (start → goal) ─────────────────────────────────────
  timeline.push('phaseStart', { phase: 1, name: 'Exploration' });
  const exploreSteps = _explore(maze, knowledge, targets, explorer, sensorModel, tofRange, noiseRate, rng);
  const exploreTime = computeExploreTime(exploreSteps, preset);
  const phase1 = _buildPhaseResult(exploreSteps, exploreTime, 1, 'Exploration', '#FFB703');
  _pushStepsToTimeline(timeline, exploreSteps, exploreTime, knowledge, targets, 'explore', preset);
  timeline.push('phaseEnd', { phase: 1, ...phase1 }, 0);
  results.phases.push(phase1);

  if (!phase1.success && explorer !== 'floodFill') {
    results.error = exploreSteps.error;
    results.totalSimTime = timeline.currentSimTime;
    return { timeline, results };
  }

  // Chain end-pose from phase 1 to phase 2 start
  const phase1LastStep = exploreSteps[exploreSteps.length - 1];
  const phase1EndPose = phase1LastStep
    ? { x: phase1LastStep.x, y: phase1LastStep.y, heading: phase1LastStep.heading }
    : null;

  // ── Phase 2: Return (goal → start) ──────────────────────────────────────────
  timeline.push('phaseStart', { phase: 2, name: 'Retour' });
  const returnKnowledge = knowledge.clone();
  const returnTargets = [[0, 0]];
  const returnSteps = _explore(maze, returnKnowledge, returnTargets, explorer, sensorModel, tofRange, noiseRate, rng, true, phase1EndPose, targets);
  const returnTime = computeExploreTime(returnSteps, preset);
  const phase2 = _buildPhaseResult(returnSteps, returnTime, 2, 'Retour', '#4EA8DE', returnSteps.length - 1);
  _pushStepsToTimeline(timeline, returnSteps, returnTime, returnKnowledge, returnTargets, 'return', preset, 1);
  timeline.push('phaseEnd', { phase: 2, ...phase2 }, 0);
  results.phases.push(phase2);

  // Merge return knowledge into main
  _mergeKnowledge(knowledge, returnKnowledge);

  // ── Phase 3: Verification ────────────────────────────────────────────────────
  if (verification) {
    timeline.push('phaseStart', { phase: 3, name: 'Vérification' });
    let verSteps = [];
    let optPathProved = false;

    const returnLastStep = returnSteps[returnSteps.length - 1];
    let curX = 0, curY = 0, curHeading = returnLastStep ? returnLastStep.heading : N;

    for (let iter = 0; iter < verificationMaxTrips; iter++) {
      const safeMap = _makeSafeMap(knowledge);
      const pOpen   = bfs(knowledge, 0, 0, targets, null);
      const pClosed = bfs(safeMap,   0, 0, targets, null);
      if (!pOpen || !pClosed) break;
      if (pOpen.cost === pClosed.cost) { optPathProved = true; break; }

      const targetCell = _firstUnknownEdgeCell(knowledge, pOpen.path);
      if (!targetCell) { optPathProved = true; break; }
      const [tx, ty] = targetCell;

      const verTripSteps = _explore(
        maze, knowledge, [targetCell],
        'floodFill', sensorModel, tofRange, noiseRate, rng,
        false, { x: curX, y: curY, heading: curHeading }, null
      );

      if (verTripSteps.length > 0) {
        const lastStep = verTripSteps[verTripSteps.length - 1];
        curX = lastStep.x; curY = lastStep.y; curHeading = lastStep.heading;
        verSteps = verSteps.concat(verTripSteps.slice(1));
      }
      // Sense all 4 directions at current position to resolve the unknown edge
      for (const dir of DIRS) knowledge.sense(curX, curY, dir, maze.hasWall(curX, curY, dir));
    }

    if (!optPathProved) {
      const safeMap = _makeSafeMap(knowledge);
      const pOpen   = bfs(knowledge, 0, 0, targets, null);
      const pClosed = bfs(safeMap,   0, 0, targets, null);
      if (pOpen && pClosed && pOpen.cost === pClosed.cost) optPathProved = true;
    }

    results.optimalPathProved = optPathProved;
    const verTime = computeExploreTime(verSteps, preset);
    const phase3 = _buildPhaseResult(verSteps, verTime, 3, 'Vérification', '#B388FF');
    _pushStepsToTimeline(timeline, verSteps, verTime, knowledge, targets, 'verify', preset);
    timeline.push('phaseEnd', { phase: 3, ...phase3, optimalPathProved: optPathProved }, 0);
    results.phases.push(phase3);
  }

  // ── Phase 4: Path computation ─────────────────────────────────────────────
  timeline.push('phaseStart', { phase: 4, name: 'Calcul du chemin' });
  const planTrace = { expanded: [] };
  const planCpuStart = performance.now();

  const safeMapPlan = _makeSafeMap(knowledge);
  let planResult = null;
  if (planner === 'bfs') {
    planResult = bfs(safeMapPlan, 0, 0, targets, planTrace);
  } else if (planner === 'dijkstra') {
    planResult = dijkstra(safeMapPlan, 0, 0, N, targets, turnPenalty, planTrace);
  } else {
    planResult = astar(safeMapPlan, 0, 0, N, targets, turnPenalty, 1.0, planTrace);
  }

  results.plannerMs = performance.now() - planCpuStart;
  results.plannerExpanded = planTrace.expanded.length;

  if (!planResult) {
    timeline.push('phaseEnd', { phase: 4, error: 'Chemin introuvable' }, 0);
    results.totalSimTime = timeline.currentSimTime;
    return { timeline, results };
  }

  // Push plan expand events spread over a fixed visual window so playback doesn't freeze
  const PLAN_VISUAL_DURATION = 1.5;
  const planDt = planTrace.expanded.length > 0 ? PLAN_VISUAL_DURATION / planTrace.expanded.length : 0;
  for (const state of planTrace.expanded) {
    const cellIdx = typeof state === 'number' && state >= size * size ? Math.floor(state / 4) : state;
    const ex = cellIdx % size, ey = Math.floor(cellIdx / size);
    timeline.push('planExpand', { x: ex, y: ey }, planDt);
  }
  timeline.push('pathFound', { path: planResult.path, headings: planResult.headings, cost: planResult.cost }, 0);

  const pathHeadings = planResult.headings ?? _headingsFromPath(planResult.path);

  // Pick the fastest path for the speed run: planner's path vs BFS shortest path.
  // This guarantees speed-run(any planner) ≤ speed-run(BFS).
  let runPath = planResult.path;
  let runHeadings = pathHeadings;
  if (planner !== 'bfs') {
    const bfsBaseline = bfs(safeMapPlan, 0, 0, targets, null);
    if (bfsBaseline) {
      const bfsH = _headingsFromPath(bfsBaseline.path);
      const { totalTime: bfsT } = computeSpeedRunTime(bfsBaseline.path, bfsH, preset);
      const { totalTime: planT } = computeSpeedRunTime(runPath, runHeadings, preset);
      if (bfsT < planT) { runPath = bfsBaseline.path; runHeadings = bfsH; }
    }
  }

  results.pathLength = runPath.length - 1;
  results.pathTurns = _countTurns(runHeadings);
  results.speedRunPath = runPath;
  results.knowledgeSnapshot = {
    wallMap: new Uint8Array(knowledge.wallMap),
    knownMask: new Uint8Array(knowledge.knownMask),
    size: knowledge.size,
  };

  timeline.push('phaseEnd', { phase: 4, path: planResult.path }, 0);
  results.phases.push({ phase: 4, name: 'Calcul du chemin', time: planTrace.expanded.length > 0 ? PLAN_VISUAL_DURATION : 0, expanded: planTrace.expanded.length });

  // ── Phase 5: Speed run ───────────────────────────────────────────────────────
  timeline.push('phaseStart', { phase: 5, name: 'Course rapide' });
  const { totalTime: runTime, segments } = computeSpeedRunTime(runPath, runHeadings, preset);

  for (const seg of segments) {
    timeline.push('runSegment', { ...seg }, seg.time);
  }

  const phase5 = {
    phase: 5, name: 'Course rapide', color: '#2EC4B6', time: runTime,
    distance: (runPath.length - 1) * CELL_SIZE_M,
    cells: runPath.length,
    turns: results.pathTurns,
    success: true,
  };
  timeline.push('phaseEnd', { phase: 5, ...phase5 }, 0);
  results.phases.push(phase5);

  results.success = true;
  results.totalSimTime = timeline.currentSimTime;
  results.cpuMs = performance.now() - cpuStart;

  return { timeline, results };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function _explore(maze, knowledge, targets, explorer, sensorModel, tofRange, noiseRate, rng, _isReturn = false, startPose = null, vizGoals = null) {
  if (explorer === 'wallLeft') {
    const r = runWallFollower(maze, knowledge, targets, 'left', startPose);
    r.steps.success = r.success;
    r.steps.error = r.error;
    return r.steps;
  } else if (explorer === 'wallRight') {
    const r = runWallFollower(maze, knowledge, targets, 'right', startPose);
    r.steps.success = r.success;
    r.steps.error = r.error;
    return r.steps;
  } else if (explorer === 'dfs') {
    return runDFS(maze, knowledge, targets, startPose).steps;
  }
  return runFloodFill(maze, knowledge, targets, sensorModel, tofRange, noiseRate, rng, startPose, vizGoals);
}

function _explorePath(maze, knowledge, path, _sensorModel, _tofRange, _noiseRate, _rng) {
  const steps = [];
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i];
    const heading = i < path.length - 1 ? _dirBetween(path[i], path[i + 1]) : N;
    for (const dir of DIRS) knowledge.sense(x, y, dir, maze.hasWall(x, y, dir));
    knowledge.visit(x, y);
    steps.push({ x, y, heading, type: 'move' });
  }
  return steps;
}

function _dirBetween([x1, y1], [x2, y2]) {
  if (x2 > x1) return 2; // E
  if (x2 < x1) return 8; // W
  if (y2 > y1) return 1; // N
  return 4; // S
}

function _headingsFromPath(path) {
  const h = new Array(path.length).fill(N);
  for (let i = 1; i < path.length; i++) h[i] = _dirBetween(path[i - 1], path[i]);
  return h;
}

function _countTurns(headings) {
  let turns = 0;
  for (let i = 1; i < headings.length; i++) if (headings[i] !== headings[i - 1]) turns++;
  return turns;
}

function _buildPhaseResult(steps, time, phase, name, color, moveCount = null) {
  const cells = new Set(steps.map(s => `${s.x},${s.y}`)).size;
  let turns = 0;
  for (let i = 1; i < steps.length; i++) if (steps[i].heading !== steps[i - 1]?.heading) turns++;
  const dist = Math.max(0, moveCount ?? steps.length) * CELL_SIZE_M;
  const success = steps.success !== undefined ? steps.success : true;
  return { phase, name, color, time, distance: dist, cells, turns, success };
}

function _pushStepsToTimeline(timeline, steps, _totalTime, knowledge, _targets, phase, preset = null, startFrom = 0) {
  if (steps.length <= startFrom) return;
  const timings = preset
    ? computeExploreTimings(steps, preset)
    : steps.map(() => _totalTime / Math.max(steps.length, 1));
  for (let i = startFrom; i < steps.length; i++) {
    const step = steps[i];
    if (step.sensed) {
      timeline.push('sense', { x: step.sensed.x, y: step.sensed.y, walls: step.sensed.walls, mask: step.sensed.mask }, 0);
    }
    if (step.flood) {
      timeline.push('flood', { dist: step.flood.dist, wallMap: step.flood.wallMap, knownMask: step.flood.knownMask }, 0);
    }
    timeline.push(step.type || 'move', {
      x: step.x, y: step.y, heading: step.heading,
      visitCount: knowledge.visitCount[step.y * knowledge.size + step.x],
      phase,
    }, timings[i]);
  }
}

function _mergeKnowledge(target, source) {
  for (let i = 0; i < target.wallMap.length; i++) {
    const newKnown = source.knownMask[i] & ~target.knownMask[i];
    target.knownMask[i] |= source.knownMask[i];
    target.wallMap[i] = (target.wallMap[i] & ~newKnown) | (source.wallMap[i] & newKnown);
    target.visitCount[i] = Math.max(target.visitCount[i], source.visitCount[i]);
  }
}

// Returns a map adapter where unknown edges are treated as walls (closed/safe).
function _makeSafeMap(knowledge) {
  const { size } = knowledge;
  return {
    size,
    isWall(x, y, dir) {
      const i = y * size + x;
      return (knowledge.knownMask[i] & dir) === 0 || (knowledge.wallMap[i] & dir) !== 0;
    },
    inBounds: (x, y) => knowledge.inBounds(x, y),
    idx: (x, y) => knowledge.idx(x, y),
  };
}

// Returns the first cell on `path` whose outgoing edge to path[i+1] is unknown.
function _firstUnknownEdgeCell(knowledge, path) {
  for (let i = 0; i < path.length - 1; i++) {
    const dir = _dirBetween(path[i], path[i + 1]);
    const [cx, cy] = path[i];
    const ci = cy * knowledge.size + cx;
    if ((knowledge.knownMask[ci] & dir) === 0) return path[i];
  }
  return null;
}
