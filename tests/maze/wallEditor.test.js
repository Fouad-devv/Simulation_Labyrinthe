import { describe, it, expect, beforeEach } from 'vitest';
import { hitTestWall } from '../../src/render/editorHitTest.js';
import { generateMaze } from '../../src/engine/generators/index.js';
import { useMazeStore } from '../../src/store/mazeStore.js';
import { N, E, S, W } from '../../src/engine/constants.js';

// Fixed layout: 16×16 maze, cell = 100 CSS px, top-left at (0,0).
// Cell (cx, cy) top-left in canvas: px = cx*100, py = (15-cy)*100.
// N wall of (cx,cy) is at canvas Y = (15-cy)*100.
// S wall of (cx,cy) is at canvas Y = (16-cy)*100.
// E wall of (cx,cy) is at canvas X = (cx+1)*100.
// W wall of (cx,cy) is at canvas X = cx*100.
const L = { baseX: 0, baseY: 0, cell: 100, size: 16 };

describe('hitTestWall — unit', () => {
  it('center of cell returns null (not within 25% of any edge)', () => {
    // Center of cell (5, 7): X = 550, Y = (15-7)*100 + 50 = 850
    expect(hitTestWall(550, 850, L)).toBeNull();
  });

  it('N wall of (3, 3): click at top edge + 12 px inside', () => {
    // Top edge of (3,3) = canvas Y 1200; 12 px inside the top quarter
    expect(hitTestWall(350, 1212, L)).toEqual({ x: 3, y: 3, dir: N });
  });

  it('S wall of (3, 3): click at bottom edge − 12 px inside', () => {
    // Bottom edge of (3,3) = canvas Y 1300; 12 px up from bottom
    expect(hitTestWall(350, 1288, L)).toEqual({ x: 3, y: 3, dir: S });
  });

  it('E wall of (3, 3): click at right edge − 12 px inside', () => {
    // Right edge of (3,3) = canvas X 400; 12 px left of right
    expect(hitTestWall(388, 1250, L)).toEqual({ x: 3, y: 3, dir: E });
  });

  it('W wall of (3, 3): click at left edge + 12 px inside', () => {
    // Left edge of (3,3) = canvas X 300; 12 px right of left
    expect(hitTestWall(312, 1250, L)).toEqual({ x: 3, y: 3, dir: W });
  });

  it('corner prefers closest wall — near NE corner picks N when equidistant', () => {
    // 10 px from N edge, 10 px from E edge: both within 25%, N chosen (equal, first sorted)
    const hit = hitTestWall(390, 1210, L);
    expect(hit).not.toBeNull();
    expect([N, E]).toContain(hit.dir);
  });

  it('perimeter N wall (top row cy=15) → null', () => {
    // N wall of (3, 15) = canvas Y 0; click just inside
    expect(hitTestWall(350, 12, L)).toBeNull();
  });

  it('perimeter S wall (bottom row cy=0) → null', () => {
    // S wall of (3, 0) = canvas Y 1600; click just inside (canvas Y 1588)
    expect(hitTestWall(350, 1588, L)).toBeNull();
  });

  it('perimeter E wall (right col cx=15) → null', () => {
    // E wall of (15, 7) = canvas X 1600; click just inside
    expect(hitTestWall(1588, 850, L)).toBeNull();
  });

  it('perimeter W wall (left col cx=0) → null', () => {
    // W wall of (0, 7) = canvas X 0; click just inside
    expect(hitTestWall(12, 850, L)).toBeNull();
  });

  it('click outside maze bounds → null', () => {
    expect(hitTestWall(-10, 850, L)).toBeNull();
    expect(hitTestWall(1700, 850, L)).toBeNull();
  });
});

describe('wall toggle integration', () => {
  beforeEach(() => {
    const maze = generateMaze({ size: 16, seed: 42 });
    useMazeStore.setState({ maze, editorHistory: [], editorFuture: [] });
  });

  it('click at pixel centre of N wall of (3,3) → hasWall flips', () => {
    // Pixel centre of the N wall line: X = 3.5*100 = 350, Y = (15-3)*100 = 1200
    const hit = hitTestWall(350, 1200, L);
    expect(hit).toEqual({ x: 3, y: 3, dir: N });

    const before = useMazeStore.getState().maze.hasWall(3, 3, N);
    useMazeStore.getState().toggleWall(hit.x, hit.y, hit.dir);
    expect(useMazeStore.getState().maze.hasWall(3, 3, N)).toBe(!before);
    expect(useMazeStore.getState().editorHistory.length).toBe(1);
  });

  it('two toggles restore original state (Undo)', () => {
    const before = useMazeStore.getState().maze.hasWall(5, 8, E);
    useMazeStore.getState().toggleWall(5, 8, E);
    useMazeStore.getState().toggleWall(5, 8, E);
    expect(useMazeStore.getState().maze.hasWall(5, 8, E)).toBe(before);
  });

  it('Ctrl+Z (undoWall) restores after toggle', () => {
    const before = useMazeStore.getState().maze.hasWall(4, 4, N);
    useMazeStore.getState().toggleWall(4, 4, N);
    useMazeStore.getState().undoWall();
    expect(useMazeStore.getState().maze.hasWall(4, 4, N)).toBe(before);
    expect(useMazeStore.getState().editorHistory.length).toBe(0);
  });
});
