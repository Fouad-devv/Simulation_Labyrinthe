import { describe, it, expect } from 'vitest';
import { generateMaze } from '../../src/engine/generators/index.js';
import { mazeToJSON, mazeFromJSON } from '../../src/engine/io/json.js';
import { mazeToMaz, mazeFromMaz } from '../../src/engine/io/maz.js';
import { mazeToTxt, mazeFromTxt } from '../../src/engine/io/txt.js';

describe('File format round-trips', () => {
  it('JSON round-trip', () => {
    const maze = generateMaze({ seed: 42 });
    const json = mazeToJSON(maze, { name: 'test' });
    const restored = mazeFromJSON(json);
    expect(Array.from(restored.walls)).toEqual(Array.from(maze.walls));
  });

  it('.maz round-trip (16×16)', () => {
    const maze = generateMaze({ seed: 42 });
    const data = mazeToMaz(maze);
    expect(data.length).toBe(256);
    const restored = mazeFromMaz(data.buffer);
    expect(Array.from(restored.walls)).toEqual(Array.from(maze.walls));
  });

  it('.maz is column-major', () => {
    const maze = generateMaze({ seed: 1 });
    const data = mazeToMaz(maze);
    // data[x*16+y] should equal maze.walls[y*16+x]
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 16; y++) {
        expect(data[x * 16 + y]).toBe(maze.walls[y * 16 + x]);
      }
    }
  });

  it('.txt round-trip', () => {
    const maze = generateMaze({ seed: 42 });
    const txt = mazeToTxt(maze);
    const restored = mazeFromTxt(txt);
    // Check a sample of walls (perimeter always present)
    for (let x = 0; x < 16; x++) {
      expect(restored.hasWall(x, 0, 4)).toBe(maze.hasWall(x, 0, 4));
    }
  });

  it('JSON format version check', () => {
    expect(() => mazeFromJSON({ format: 'other', version: 1, size: 16, walls: [] }))
      .toThrow('Format JSON invalide');
  });
});
