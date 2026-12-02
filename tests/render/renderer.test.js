import { describe, it, expect } from 'vitest';
import { MazeRenderer } from '../../src/render/mazeRenderer.js';
import { generateMaze } from '../../src/engine/generators/index.js';
import { N, E } from '../../src/engine/constants.js';

// ---------------------------------------------------------------------------
// Lightweight recording canvas — tracks stroke() calls without native deps.
// ---------------------------------------------------------------------------
function createRecordingCanvas(w, h) {
  const strokes = [];
  let _strokeStyle = '';
  let _lineWidth   = 1;
  let _curPath     = [];

  const ctx = {
    get strokeStyle()      { return _strokeStyle; },
    set strokeStyle(v)     { _strokeStyle = v; },
    get fillStyle()        { return ''; },
    set fillStyle(v)       {},
    get lineWidth()        { return _lineWidth; },
    set lineWidth(v)       { _lineWidth = v; },
    get globalAlpha()      { return 1; },
    set globalAlpha(v)     {},
    get lineCap()          { return ''; },
    set lineCap(v)         {},
    get lineJoin()         { return ''; },
    set lineJoin(v)        {},
    get shadowColor()      { return ''; },
    set shadowColor(v)     {},
    get shadowBlur()       { return 0; },
    set shadowBlur(v)      {},
    get font()             { return ''; },
    set font(v)            {},
    get textAlign()        { return ''; },
    set textAlign(v)       {},
    get textBaseline()     { return ''; },
    set textBaseline(v)    {},

    setTransform()  {},
    scale()         {},
    save()          {},
    restore()       {},
    translate()     {},
    rotate()        {},
    fillRect()      {},
    clearRect()     {},
    strokeRect()    {},
    fillText()      {},
    measureText()   { return { width: 0 }; },
    arcTo()         {},
    arc()           {},
    closePath()     {},
    setLineDash()   {},
    getLineDash()   { return []; },

    beginPath() { _curPath = []; },
    moveTo(x, y) { _curPath = [{ op: 'm', x, y }]; },
    lineTo(x, y) { _curPath.push({ op: 'l', x, y }); },

    stroke() {
      let sx = 0, sy = 0;
      for (const pt of _curPath) {
        if (pt.op === 'm') { sx = pt.x; sy = pt.y; }
        else if (pt.op === 'l') {
          strokes.push({ x1: sx, y1: sy, x2: pt.x, y2: pt.y, style: _strokeStyle, lw: _lineWidth });
          sx = pt.x; sy = pt.y;
        }
      }
    },

    fill() {},
  };

  return {
    width: w, height: h,
    getContext: (type) => (type === '2d' ? ctx : null),
    style: { width: '', height: '' },
    get _strokes() { return strokes; },
  };
}

// A stroke counts as a wall (not grid/background/post) when it is:
//   • bright colour (not the grid #0F1626 or background #070B14)
//   • thicker than a grid line
function isWallStroke(s) {
  if (s.style === '#0F1626' || s.style === '#070B14') return false;
  if (s.style.startsWith('#E63946')) return false; // post dots
  if (s.lw <= 0.5) return false;
  return true;
}

// Does any recorded wall stroke pass through (px, py) within `tol` pixels?
function wallStrokeCovers(strokes, px, py, tol = 3) {
  for (const s of strokes) {
    if (!isWallStroke(s)) continue;
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1) continue;
    const t = Math.max(0, Math.min(1, ((px - s.x1) * dx + (py - s.y1) * dy) / len2));
    const nearX = s.x1 + t * dx;
    const nearY = s.y1 + t * dy;
    if (Math.sqrt((nearX - px) ** 2 + (nearY - py) ** 2) <= tol) return true;
  }
  return false;
}

const SIZE    = 6;
const CELL_PX = 60;
const TOTAL   = CELL_PX * (SIZE + 1);

function renderTestMaze() {
  const maze   = generateMaze({ size: SIZE, seed: 42 });
  const canvas = createRecordingCanvas(TOTAL, TOTAL);
  const renderer = new MazeRenderer(canvas, 1);
  renderer.resize(TOTAL, TOTAL);

  renderer.render({
    maze,
    knowledge:      null,
    knownCells:     null,
    robotX: 0, robotY: 0, robotHeading: 1,
    visitCount:     null,
    floodDist:      null,
    showFloodValues: false,
    planPath:       null,
    planExpanded:   null,
    phaseTrails:    [],
    goalCells:      [[2, 2], [3, 2], [2, 3], [3, 3]],
    camera:         {},
  });

  return { maze, canvas, renderer };
}

describe('MazeRenderer — wall drawing', () => {
  it('draws a wall stroke iff maze.hasWall is true (all interior walls)', () => {
    const { maze, canvas, renderer } = renderTestMaze();
    const { cell, baseX, baseY } = renderer._computeLayout(SIZE, {});
    const ws = canvas._strokes;

    // ---- Interior E walls (vertical walls between columns cx and cx+1) ----
    for (let cy = 0; cy < SIZE; cy++) {
      for (let cx = 0; cx < SIZE - 1; cx++) {
        const hasWall = maze.hasWall(cx, cy, E);
        const wallX = baseX + (cx + 1) * cell;
        const wallY = baseY + (SIZE - 1 - cy) * cell + cell / 2;
        const drawn = wallStrokeCovers(ws, wallX, wallY);
        expect(drawn, `E wall (${cx},${cy}) hasWall=${hasWall}`).toBe(hasWall);
      }
    }

    // ---- Interior N walls (horizontal walls between rows cy and cy+1) ----
    for (let cy = 0; cy < SIZE - 1; cy++) {
      for (let cx = 0; cx < SIZE; cx++) {
        const hasWall = maze.hasWall(cx, cy, N);
        const wallX = baseX + cx * cell + cell / 2;
        const wallY = baseY + (SIZE - 1 - cy) * cell;
        const drawn = wallStrokeCovers(ws, wallX, wallY);
        expect(drawn, `N wall (${cx},${cy}) hasWall=${hasWall}`).toBe(hasWall);
      }
    }
  });

  it('no grid-line strokes are drawn (cell interior stays background)', () => {
    const { canvas } = renderTestMaze();

    // Grid lines used colour #0F1626 — none should appear after removal
    const gridStrokes = canvas._strokes.filter(s => s.style === '#0F1626');
    expect(gridStrokes.length, 'no #0F1626 grid strokes').toBe(0);
  });

  it('open-passage midpoint has no stroke at all', () => {
    const { maze, canvas, renderer } = renderTestMaze();
    const { cell, baseX, baseY } = renderer._computeLayout(SIZE, {});
    const ws = canvas._strokes;

    // Find the first open N passage between row cy and cy+1
    let openCx = -1, openCy = -1;
    outer:
    for (let cy = 0; cy < SIZE - 1; cy++) {
      for (let cx = 0; cx < SIZE; cx++) {
        if (!maze.hasWall(cx, cy, N)) { openCx = cx; openCy = cy; break outer; }
      }
    }
    expect(openCx, 'must find at least one open N passage').toBeGreaterThanOrEqual(0);

    // Midpoint of the open N passage (the wall-line position if a wall existed)
    const passX = baseX + openCx * cell + cell / 2;
    const passY = baseY + (SIZE - 1 - openCy) * cell;

    const anyStroke = ws.some(s => {
      if (s.style.startsWith('#E63946')) return false; // posts
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
      const len2 = dx * dx + dy * dy;
      if (len2 < 1) return false;
      const t = Math.max(0, Math.min(1, ((passX - s.x1) * dx + (passY - s.y1) * dy) / len2));
      const nx = s.x1 + t * dx, ny = s.y1 + t * dy;
      return Math.sqrt((nx - passX) ** 2 + (ny - passY) ** 2) <= 2;
    });
    expect(anyStroke, 'open passage midpoint must have no stroke').toBe(false);
  });
});
