import { Maze } from '../maze.js';

/**
 * Parse standard ASCII maze format.
 * Posts: 'o' or '+', horizontal walls: '---', vertical walls: '|'.
 * Bottom-left is start cell. Rows from top to bottom in file = y from size-1 to 0.
 * @param {string} text
 * @returns {Maze}
 */
export function mazeFromTxt(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.length > 0);
  // Detect size from line count: 2*size+1 lines
  const totalLines = lines.length;
  const size = (totalLines - 1) / 2;
  if (!Number.isInteger(size) || size < 2) throw new Error('Format .txt invalide');

  const maze = new Maze(size);
  // Clear all walls first, then add from text
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      maze.walls[y * size + x] = 0;
    }
  }

  // File row index: 0 = top, 2*size = bottom
  // Cell (x, y) where y=0 is bottom: file row = 2*(size-1-y)+1 for horizontal, etc.
  for (let fileRow = 0; fileRow < totalLines; fileRow++) {
    const line = lines[fileRow].padEnd(4 * size + 2, ' ');
    const isPostRow = fileRow % 2 === 0; // post/horizontal wall row
    const cellY = size - 1 - Math.floor(fileRow / 2);

    if (isPostRow) {
      // Horizontal walls: between (x,cellY) and (x,cellY+1)
      // "o---o" per cell, wall present if '---' between posts
      for (let x = 0; x < size; x++) {
        const col = x * 4; // position of post
        const wallChars = line.slice(col + 1, col + 4);
        const wallPresent = wallChars.trim() === '---' || wallChars.includes('-');
        const _fileY = cellY; // this is the N wall of cellY-1 i.e. S of cellY
        // fileRow 0 → top of maze → N wall of size-1
        // fileRow 2*(size-1) → bottom → S wall of 0
        const mazeY = size - 1 - fileRow / 2;
        if (Number.isInteger(mazeY) && mazeY >= 0 && mazeY < size) {
          // top wall of row mazeY = N wall? No.
          // This is the horizontal segment ABOVE row mazeY.
          // It is the N wall of mazeY (and S wall of mazeY+1).
          if (wallPresent && mazeY < size) {
            for (let cx = 0; cx < size; cx++) {
              const colPos = cx * 4 + 1;
              const seg = line.slice(colPos, colPos + 3);
              if (seg.includes('-')) {
                if (mazeY < size) maze.walls[mazeY * size + cx] |= 1; // N
                if (mazeY + 1 < size) maze.walls[(mazeY + 1) * size + cx] |= 4; // S of above
              }
            }
            break;
          }
        }
      }
    }
  }

  // Simpler approach: re-parse fully
  return _parseFullTxt(lines, size);
}

function _parseFullTxt(lines, size) {
  const maze = new Maze(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) maze.walls[y * size + x] = 0;
  }

  // fileRow 0 is top. Cell (x, mazeY) where mazeY = size-1 is top.
  // Post row at fileRow = 2*(size - mazeY - 1) for mazeY 0..size-1 (bottom row posts at 2*(size-1))
  // Cell row at fileRow = 2*(size - mazeY - 1) + 1

  for (let mazeY = 0; mazeY < size; mazeY++) {
    const cellRow = 2 * (size - mazeY - 1) + 1; // vertical walls row
    const topRow = 2 * (size - mazeY - 1);       // horizontal walls (N side)
    const botRow = 2 * (size - mazeY - 1) + 2;   // horizontal walls (S side)

    if (cellRow < lines.length) {
      const line = lines[cellRow];
      for (let mazeX = 0; mazeX < size; mazeX++) {
        const leftCol = mazeX * 4;
        // West wall: char at leftCol
        if (line[leftCol] === '|') maze.walls[mazeY * size + mazeX] |= 8; // W
        // East wall: char at leftCol + 4
        if (line[leftCol + 4] === '|') maze.walls[mazeY * size + mazeX] |= 2; // E
      }
    }
    if (topRow < lines.length) {
      const line = lines[topRow];
      for (let mazeX = 0; mazeX < size; mazeX++) {
        const seg = line.slice(mazeX * 4 + 1, mazeX * 4 + 4);
        if (seg.trim().length > 0 && seg.includes('-')) {
          maze.walls[mazeY * size + mazeX] |= 1; // N
        }
      }
    }
    if (botRow < lines.length) {
      const line = lines[botRow];
      for (let mazeX = 0; mazeX < size; mazeX++) {
        const seg = line.slice(mazeX * 4 + 1, mazeX * 4 + 4);
        if (seg.trim().length > 0 && seg.includes('-')) {
          maze.walls[mazeY * size + mazeX] |= 4; // S
        }
      }
    }
  }
  return maze;
}

/**
 * Serialize a maze to ASCII text format.
 * @param {Maze} maze
 * @returns {string}
 */
export function mazeToTxt(maze) {
  const { size } = maze;
  const lines = [];

  for (let mazeY = size - 1; mazeY >= 0; mazeY--) {
    // Top border row
    let topLine = 'o';
    for (let x = 0; x < size; x++) {
      topLine += (maze.walls[mazeY * size + x] & 1) ? '---' : '   '; // N wall
      topLine += 'o';
    }
    lines.push(topLine);

    // Cell row
    let cellLine = '';
    for (let x = 0; x < size; x++) {
      cellLine += (maze.walls[mazeY * size + x] & 8) ? '|' : ' '; // W wall
      cellLine += '   ';
    }
    cellLine += (maze.walls[mazeY * size + size - 1] & 2) ? '|' : ' '; // rightmost E
    lines.push(cellLine);
  }
  // Bottom row
  let botLine = 'o';
  for (let x = 0; x < size; x++) {
    botLine += (maze.walls[x] & 4) ? '---' : '   '; // S wall of y=0
    botLine += 'o';
  }
  lines.push(botLine);
  return lines.join('\n');
}
