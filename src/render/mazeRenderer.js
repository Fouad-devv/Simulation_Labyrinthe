/**
 * MazeRenderer — pure JS, no React.
 * Draws a MicroMouse maze onto a <canvas> element.
 */

// eslint-disable-next-line no-unused-vars
import { N, E, S, W, goalCells } from '../engine/constants.js';

/**
 * Compute cell size and canvas base offsets for a given view.
 * Extracted so MazeCanvas can replicate the layout for hit-testing.
 */
export function computeLayout(cssW, cssH, mazeSize, camera) {
  const zoom    = camera?.zoom ?? 1;
  const baseFit = Math.min(cssW, cssH) / (mazeSize + 1);
  const cell    = baseFit * zoom;
  const totalW  = cell * mazeSize;
  const totalH  = cell * mazeSize;
  const baseX   = (cssW - totalW) / 2 + (camera?.offsetX ?? 0);
  const baseY   = (cssH - totalH) / 2 + (camera?.offsetY ?? 0);
  return { cell, baseX, baseY };
}

const WALL_FRAC = 0.08;   // wall thickness as fraction of cell size
const POST_FRAC = 0.10;   // post size as fraction of cell size
const ROBOT_FRAC = 0.60;  // robot body size as fraction of cell size

// Phase colour palette
const PHASE_COLORS = {
  explore: '#FFB703',
  return: '#4EA8DE',
  verify: '#B388FF',
  speedRun: '#2EC4B6',
  default: '#8A9BB5',
};

export class MazeRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {number} [dpr] device pixel ratio (defaults to window.devicePixelRatio)
   */
  constructor(canvas, dpr) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    const defaultDpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
    this.dpr = dpr != null ? dpr : defaultDpr;
    this._cssWidth = 0;
    this._cssHeight = 0;
    this._cellSize = 32;
    this._offsetX = 0;
    this._offsetY = 0;
  }

  /** Resize canvas to new CSS dimensions, applying HiDPI scaling. */
  resize(w, h) {
    const { canvas, dpr } = this;
    this._cssWidth = w;
    this._cssHeight = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    this.ctx.scale(dpr, dpr);
  }

  /** Delegate to the exported standalone function. */
  _computeLayout(mazeSize, camera) {
    return computeLayout(this._cssWidth, this._cssHeight, mazeSize, camera);
  }

  /** Convert cell (x,y) top-left corner to canvas pixels. */
  _cellToCanvas(cx, cy, cell, baseX, baseY, mazeSize) {
    // y=0 is bottom of maze, canvas y grows downward
    return {
      px: baseX + cx * cell,
      py: baseY + (mazeSize - 1 - cy) * cell,
    };
  }

  /**
   * Main render entry point.
   * @param {object} state
   */
  render(state) {
    const ctx = this.ctx;
    const cssW = this._cssWidth;
    const cssH = this._cssHeight;

    if (!cssW || !cssH) return;

    // Reset transform for each frame (ctx.scale was applied once in resize)
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const {
      maze,
      knowledge,
      knownCells,
      robotX = 0,
      robotY = 0,
      robotHeading = 0,
      visitCount,
      floodDist,
      showFloodValues = false,
      planPath,
      planExpanded,
      phaseTrails,
      goalCells: goalCellsArg,
      camera = {},
      hoverWall = null,
    } = state;

    if (!maze) {
      ctx.fillStyle = '#070B14';
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.fillStyle = '#8A9BB5';
      ctx.font = '14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Aucun labyrinthe chargé', cssW / 2, cssH / 2);
      return;
    }

    const size = maze.size;
    const { cell, baseX, baseY } = this._computeLayout(size, camera);
    const wallT = Math.max(1, cell * WALL_FRAC);
    const postS = Math.max(2, cell * POST_FRAC);

    // ----------------------------------------------------------------
    // 1. Background fill
    // ----------------------------------------------------------------
    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, cssW, cssH);

    // ---- Helper: cell canvas rect (top-left px, py) ----
    const cellRect = (cx, cy) => {
      const px = baseX + cx * cell;
      const py = baseY + (size - 1 - cy) * cell;
      return { px, py };
    };

    // ----------------------------------------------------------------
    // 2. Start cell (green tint) + goal cells (red tint)
    // ----------------------------------------------------------------
    {
      const { px, py } = cellRect(0, 0);
      ctx.fillStyle = 'rgba(82, 210, 115, 0.12)';
      ctx.fillRect(px, py, cell, cell);
    }

    const goals = goalCellsArg ?? goalCells(size);
    ctx.fillStyle = 'rgba(230, 57, 70, 0.12)';
    for (const [gx, gy] of goals) {
      const { px, py } = cellRect(gx, gy);
      ctx.fillRect(px, py, cell, cell);
    }

    // ----------------------------------------------------------------
    // 3. Visit-count heatmap — flat light tint only
    // ----------------------------------------------------------------
    if (visitCount) {
      ctx.fillStyle = 'rgba(46, 196, 182, 0.08)';
      for (let cy2 = 0; cy2 < size; cy2++) {
        for (let cx2 = 0; cx2 < size; cx2++) {
          if (visitCount[cy2 * size + cx2] === 0) continue;
          const { px, py } = cellRect(cx2, cy2);
          ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
        }
      }
    }

    // ----------------------------------------------------------------
    // 4. Flood-fill distances
    //    9px font, 0.4 opacity; skip cells under robot or on any trail
    // ----------------------------------------------------------------
    if (showFloodValues && floodDist) {
      // Build set of trail cells to skip
      const trailCellSet = new Set();
      for (const trail of phaseTrails || []) {
        for (const [tcx, tcy] of trail.cells || []) {
          trailCellSet.add(tcy * size + tcx);
        }
      }
      const robotCellIdx = Math.round(robotY) * size + Math.round(robotX);

      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#8A9BB5';
      ctx.globalAlpha = 0.4;
      for (let cy2 = 0; cy2 < size; cy2++) {
        for (let cx2 = 0; cx2 < size; cx2++) {
          const cellIdx = cy2 * size + cx2;
          const d = floodDist[cellIdx];
          if (d < 0) continue;
          if (trailCellSet.has(cellIdx)) continue;
          if (cellIdx === robotCellIdx) continue;
          const { px, py } = cellRect(cx2, cy2);
          ctx.fillText(String(d), px + cell / 2, py + cell / 2);
        }
      }
      ctx.globalAlpha = 1;
    }

    // ----------------------------------------------------------------
    // 5. Walls — always from real maze; color by discovery status
    //    Known (discovered): white #E8EEF7, ~3px
    //    Unknown (not yet seen): grey #4A5568, ~2px
    //    Open passage: nothing drawn
    // ----------------------------------------------------------------
    const useKnowledge = !!knowledge;
    const wallSource = useKnowledge ? knowledge.wallMap : maze.walls;
    const knownMask = useKnowledge ? knowledge.knownMask : null;

    for (let cy2 = 0; cy2 < size; cy2++) {
      for (let cx2 = 0; cx2 < size; cx2++) {
        const idx = cy2 * size + cx2;
        const { px, py } = cellRect(cx2, cy2);

        const drawWall = (dir, x1, y1, x2, y2) => {
          const hasW = (wallSource[idx] & dir) !== 0;
          if (!hasW) return; // open passage → draw nothing

          const known = knownMask
            ? (knownMask[idx] & dir) !== 0
            : (knownCells ? knownCells[idx] : true);

          if (known) {
            ctx.strokeStyle = '#E8EEF7';
            ctx.lineWidth = Math.max(3, wallT * 1.1);
            ctx.lineCap = 'square';
          } else {
            ctx.strokeStyle = '#718096';
            ctx.lineWidth = Math.max(2, wallT * 0.85);
            ctx.lineCap = 'square';
          }

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        };

        // N wall: top edge of cell (py)
        drawWall(N, px, py, px + cell, py);
        // S wall: bottom edge (py + cell)
        drawWall(S, px, py + cell, px + cell, py + cell);
        // W wall: left edge
        drawWall(W, px, py, px, py + cell);
        // E wall: right edge
        drawWall(E, px + cell, py, px + cell, py + cell);
      }
    }

    // ----------------------------------------------------------------
    // 5.5. Hovered wall highlight (editor mode)
    // ----------------------------------------------------------------
    if (hoverWall) {
      const { px: hpx, py: hpy } = cellRect(hoverWall.x, hoverWall.y);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 183, 3, 0.9)';
      ctx.lineWidth   = Math.max(2, wallT * 2);
      ctx.lineCap     = 'round';
      ctx.shadowColor = 'rgba(255, 183, 3, 0.5)';
      ctx.shadowBlur  = wallT * 4;
      ctx.beginPath();
      if      (hoverWall.dir === N) { ctx.moveTo(hpx,        hpy);        ctx.lineTo(hpx + cell, hpy); }
      else if (hoverWall.dir === S) { ctx.moveTo(hpx,        hpy + cell); ctx.lineTo(hpx + cell, hpy + cell); }
      else if (hoverWall.dir === E) { ctx.moveTo(hpx + cell, hpy);        ctx.lineTo(hpx + cell, hpy + cell); }
      else                          { ctx.moveTo(hpx,        hpy);        ctx.lineTo(hpx,        hpy + cell); }
      ctx.stroke();
      ctx.restore();
    }

    // ----------------------------------------------------------------
    // 6. Posts (small squares at every lattice point)
    // ----------------------------------------------------------------
    const half = postS / 2;
    ctx.fillStyle = '#E63946';
    for (let py2 = 0; py2 <= size; py2++) {
      for (let px2 = 0; px2 <= size; px2++) {
        const canvasX = baseX + px2 * cell;
        const canvasY = baseY + (size - py2) * cell;
        ctx.fillRect(canvasX - half, canvasY - half, postS, postS);
      }
    }

    // ----------------------------------------------------------------
    // 7. Phase trails
    //    Exploration (1): amber 2px 0.6; Return (2): blue 2px dashed 0.6
    //    Speed run (5): cyan 4px solid, drawn on top (sorted last)
    //    Faded (opacity set by buildRenderState): 0.2
    // ----------------------------------------------------------------
    if (phaseTrails && phaseTrails.length > 0) {
      // Sort: phase 5 (speed run) drawn last = on top
      const sortedTrails = [...phaseTrails].sort((a, b) =>
        (a.phase === 5 ? 1 : 0) - (b.phase === 5 ? 1 : 0),
      );

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (const trail of sortedTrails) {
        if (!trail.cells || trail.cells.length < 2) continue;

        const color = trail.color ?? PHASE_COLORS[trail.phase] ?? PHASE_COLORS.default;
        const isSpeedRun = trail.phase === 5;
        const isReturn   = trail.phase === 2;

        ctx.strokeStyle = color;
        ctx.lineWidth   = isSpeedRun
          ? Math.max(2.5, cell * 0.13)
          : Math.max(1.5, cell * 0.07);
        ctx.globalAlpha = trail.opacity ?? (isSpeedRun ? 1.0 : 0.6);

        const dashLen = Math.max(3, cell * 0.12);
        ctx.setLineDash(isReturn ? [dashLen, dashLen * 0.8] : []);

        ctx.beginPath();
        for (let i = 0; i < trail.cells.length; i++) {
          const [tcx, tcy] = trail.cells[i];
          const { px: tpx, py: tpy } = cellRect(tcx, tcy);
          const mx = tpx + cell / 2;
          const my = tpy + cell / 2;
          if (i === 0) ctx.moveTo(mx, my);
          else ctx.lineTo(mx, my);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.setLineDash([]);
    }

    // ----------------------------------------------------------------
    // 8. Plan expanded cells (violet overlay)
    // ----------------------------------------------------------------
    if (planExpanded && planExpanded.size > 0) {
      ctx.fillStyle = 'rgba(179, 136, 255, 0.12)';
      for (const idx of planExpanded) {
        const cx2 = idx % size;
        const cy2 = Math.floor(idx / size);
        const { px, py } = cellRect(cx2, cy2);
        ctx.fillRect(px + wallT, py + wallT, cell - wallT * 2, cell - wallT * 2);
      }
    }

    // ----------------------------------------------------------------
    // 9. Plan path (cyan glow line)
    // ----------------------------------------------------------------
    if (planPath && planPath.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Glow pass
      ctx.strokeStyle = 'rgba(46, 196, 182, 0.3)';
      ctx.lineWidth = cell * 0.35;
      ctx.beginPath();
      for (let i = 0; i < planPath.length; i++) {
        const [pcx, pcy] = planPath[i];
        const { px, py } = cellRect(pcx, pcy);
        const mx = px + cell / 2;
        const my = py + cell / 2;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.stroke();
      // Core line
      ctx.strokeStyle = '#2EC4B6';
      ctx.lineWidth = cell * 0.12;
      ctx.beginPath();
      for (let i = 0; i < planPath.length; i++) {
        const [pcx, pcy] = planPath[i];
        const { px, py } = cellRect(pcx, pcy);
        const mx = px + cell / 2;
        const my = py + cell / 2;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.stroke();
      ctx.restore();
    }

    // ----------------------------------------------------------------
    // 10. Robot sprite
    // ----------------------------------------------------------------
    this._drawRobot(ctx, robotX, robotY, robotHeading, cell, cellRect, maze, size);
  }

  /** Draw the robot top-down sprite. */
  _drawRobot(ctx, robotX, robotY, heading, cell, cellRect, maze, _size) {
    const { px: bx, py: by } = cellRect(Math.floor(robotX), Math.floor(robotY));

    // Sub-cell fractional position
    const fracX = robotX - Math.floor(robotX);
    const fracY = robotY - Math.floor(robotY);

    // Canvas centre of the robot
    const cx = bx + (fracX + 0.5) * cell;
    // Note: y increases downward on canvas, but fracY grows upward in maze coords
    const cy = by + ((1 - fracY) - 0.5) * cell;

    const bodySize = cell * ROBOT_FRAC;
    const halfBody = bodySize / 2;
    const wheelW = bodySize * 0.18;
    const wheelH = bodySize * 0.42;

    ctx.save();
    ctx.translate(cx, cy);
    // heading: N=0, E=π/2, S=π, W=3π/2 (N points up on canvas = -Y direction)
    // heading in radians where N = 0
    const headingMap = { 1: 0, 2: Math.PI / 2, 4: Math.PI, 8: -Math.PI / 2 };
    const angle = headingMap[heading] ?? 0;
    ctx.rotate(angle);

    // --- Body shadow glow ---
    ctx.shadowColor = 'rgba(46, 196, 182, 0.4)';
    ctx.shadowBlur = cell * 0.3;

    // --- Body ---
    const r = bodySize * 0.18; // corner radius
    ctx.fillStyle = '#1A2E45';
    ctx.strokeStyle = '#2EC4B6';
    ctx.lineWidth = Math.max(1, cell * 0.04);
    _roundRect(ctx, -halfBody, -halfBody, bodySize, bodySize, r);
    ctx.fill();
    ctx.stroke();

    // --- Front indicator (direction arrow / nose) ---
    ctx.fillStyle = '#2EC4B6';
    const noseW = bodySize * 0.3;
    const noseH = bodySize * 0.15;
    ctx.fillRect(-noseW / 2, -halfBody + cell * 0.03, noseW, noseH);

    // --- Wheels (left & right) ---
    ctx.fillStyle = '#0D1B2E';
    ctx.strokeStyle = '#4EA8DE';
    ctx.lineWidth = Math.max(0.5, cell * 0.025);
    ctx.shadowBlur = 0;

    // Left wheel
    ctx.fillRect(-halfBody - wheelW, -wheelH / 2, wheelW, wheelH);
    ctx.strokeRect(-halfBody - wheelW, -wheelH / 2, wheelW, wheelH);

    // Right wheel
    ctx.fillRect(halfBody, -wheelH / 2, wheelW, wheelH);
    ctx.strokeRect(halfBody, -wheelH / 2, wheelW, wheelH);

    // --- Sensor rays ---
    if (maze) {
      this._drawSensorRays(ctx, maze, Math.round(robotX), Math.round(robotY), heading, cell, bodySize);
    }

    ctx.restore();
  }

  /** Draw sensor rays from robot position. */
  _drawSensorRays(ctx, maze, rx, ry, heading, cell, bodySize) {
    const halfBody = bodySize / 2;
    // IR sensors: front, left, right (relative to heading)

    // Map absolute directions relative to heading
    const headingOrder = [1, 2, 4, 8]; // N E S W
    const hIdx = headingOrder.indexOf(heading);
    if (hIdx < 0) return;

    // Front = heading, Left = turn_left, Right = turn_right
    const sensors = [
      { dir: headingOrder[hIdx], angle: 0, label: 'F' },
      { dir: headingOrder[(hIdx + 3) % 4], angle: -Math.PI / 2, label: 'L' },
      { dir: headingOrder[(hIdx + 1) % 4], angle: Math.PI / 2, label: 'R' },
    ];

    for (const { dir, angle } of sensors) {
      const hasWall = rx >= 0 && ry >= 0 && rx < maze.size && ry < maze.size
        ? maze.hasWall(rx, ry, dir)
        : false;

      // Ray start (from edge of body in sensor direction)
      const rayLen = cell * 0.45;
      const startD = halfBody * 0.9;

      // In rotated (robot) frame, angle=0 is forward (N = -Y canvas)
      const sx = Math.sin(angle) * startD;
      const sy = -Math.cos(angle) * startD;
      const ex = Math.sin(angle) * (startD + rayLen);
      const ey = -Math.cos(angle) * (startD + rayLen);

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);

      if (hasWall) {
        ctx.strokeStyle = 'rgba(255, 183, 3, 0.9)';
        ctx.lineWidth = Math.max(1, cell * 0.04);
        ctx.shadowColor = 'rgba(255, 183, 3, 0.6)';
        ctx.shadowBlur = cell * 0.15;
      } else {
        ctx.strokeStyle = 'rgba(78, 168, 222, 0.3)';
        ctx.lineWidth = Math.max(0.5, cell * 0.02);
        ctx.shadowBlur = 0;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }
}

/** Draw a rounded rectangle path. */
function _roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}
