/**
 * Generate a synthetic maze image for testing the wall detector.
 * Returns an ImageData-like object { width, height, data: Uint8ClampedArray }.
 *
 * When size=16 and exactSize=800, produces an 800×800 output (cellPx=50 exactly,
 * walls drawn within the cell boundaries), suitable for direct grayscale extraction
 * without a homography step.
 *
 * @param {import('../maze.js').Maze} maze
 * @param {object} [opts]
 * @param {number} [opts.cellPx=50]
 * @param {number} [opts.wallWidth=6]
 * @param {boolean} [opts.darkWalls=true]
 * @param {number} [opts.noise=0]
 * @param {boolean} [opts.exactFit=false] - if true, fit to exactly size*cellPx pixels
 */
export function generateSyntheticImage(maze, opts = {}) {
  const {
    cellPx = 50,
    wallWidth = 6,
    darkWalls = true,
    noise = 0,
    exactFit = false,
  } = opts;

  const { size } = maze;
  const imgSize = exactFit ? size * cellPx : size * cellPx + wallWidth;
  const ww = exactFit ? Math.round(cellPx * 0.08) : wallWidth; // thin walls for exact-fit
  const data = new Uint8ClampedArray(imgSize * imgSize * 4);

  const bg = darkWalls ? 220 : 30;
  const wallColor = darkWalls ? 30 : 220;

  // Fill background
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = data[i + 2] = bg;
    data[i + 3] = 255;
  }

  function setPixel(px, py, val) {
    if (px < 0 || py < 0 || px >= imgSize || py >= imgSize) return;
    const noiseVal = noise > 0 ? (Math.random() - 0.5) * noise * 255 : 0;
    const v = Math.max(0, Math.min(255, val + noiseVal));
    const idx = (py * imgSize + px) * 4;
    data[idx] = data[idx + 1] = data[idx + 2] = v;
    data[idx + 3] = 255;
  }

  function drawRect(x0, y0, x1, y1, val) {
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) setPixel(px, py, val);
    }
  }

  // Draw walls
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x * cellPx, py = (size - 1 - y) * cellPx; // flip y for image coords
      // North wall (top edge of cell in image)
      if (maze.hasWall(x, y, 1)) {
        drawRect(px, py, px + cellPx + ww, py + ww, wallColor);
      }
      // South wall (bottom edge)
      if (maze.hasWall(x, y, 4)) {
        drawRect(px, py + cellPx, px + cellPx + ww, py + cellPx + ww, wallColor);
      }
      // East wall (right edge)
      if (maze.hasWall(x, y, 2)) {
        drawRect(px + cellPx, py, px + cellPx + ww, py + cellPx + ww, wallColor);
      }
      // West wall (left edge)
      if (maze.hasWall(x, y, 8)) {
        drawRect(px, py, px + ww, py + cellPx + ww, wallColor);
      }
    }
  }

  // Posts
  for (let py = 0; py <= size; py++) {
    for (let px = 0; px <= size; px++) {
      const ix = px * cellPx, iy = py * cellPx;
      drawRect(ix, iy, ix + ww, iy + ww, wallColor);
    }
  }

  return { width: imgSize, height: imgSize, data };
}

/**
 * Auto-detect maze border by finding the bounding box of dark (or contrasting) pixels.
 * Falls back to full image corners when no data is available.
 * @param {{ width: number, height: number, data?: Uint8ClampedArray }} imgMeta
 * @returns {[number,number][]} TL, TR, BR, BL corners
 */
export function autoCropCorners(imgMeta) {
  const { width, height, data } = imgMeta;
  if (!data) {
    return [[0, 0], [width - 1, 0], [width - 1, height - 1], [0, height - 1]];
  }

  // Estimate background luminance from image corners (top-left patch)
  const patchR = Math.max(1, Math.min(20, Math.floor(width * 0.03)));
  let bgSum = 0, bgN = 0;
  for (let y = 0; y < patchR; y++) {
    for (let x = 0; x < patchR; x++) {
      const i = (y * width + x) * 4;
      bgSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      bgN++;
    }
  }
  const bgLum = bgSum / bgN;

  // Threshold: pixels clearly different from background (walls vs cells)
  const thr = bgLum > 128 ? bgLum * 0.7 : bgLum * 1.5;
  const isDiff = bgLum > 128 ? (lum) => lum < thr : (lum) => lum > thr;

  let minX = width, maxX = 0, minY = height, maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (isDiff(lum)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (minX >= maxX || minY >= maxY) {
    return [[0, 0], [width - 1, 0], [width - 1, height - 1], [0, height - 1]];
  }

  return [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]];
}

/**
 * Generate a synthetic maze image rotated by `angle` degrees, embedded in a larger canvas.
 * Returns { imageData, corners } where corners are the 4 exact maze corners (TL, TR, BR, BL)
 * in the output image coordinate system.
 *
 * @param {import('../maze.js').Maze} maze
 * @param {object} [opts]
 * @param {number} [opts.outW=2600]
 * @param {number} [opts.outH=1950]
 * @param {number} [opts.angle=4]   rotation in degrees (counter-clockwise)
 * @param {number} [opts.cellPx=50]
 * @param {number} [opts.wallWidth=6]
 * @param {boolean} [opts.darkWalls=true]
 * @param {number} [opts.noise=0]   per-channel ±noise amplitude (0-255)
 * @param {number} [opts.seed=42]   RNG seed for noise
 */
export function generateRotatedImage(maze, opts = {}) {
  const {
    outW = 2600,
    outH = 1950,
    angle = 4,
    cellPx = 50,
    wallWidth = 6,
    darkWalls = true,
    noise = 0,
    seed = 42,
  } = opts;

  const src = generateSyntheticImage(maze, { cellPx, wallWidth, darkWalls, noise: 0 });
  const srcW = src.width, srcH = src.height;

  const bg = darkWalls ? 220 : 30;
  const out = new Uint8ClampedArray(outW * outH * 4);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = out[i + 1] = out[i + 2] = bg; out[i + 3] = 255;
  }

  const cx_out = outW / 2, cy_out = outH / 2;
  const cx_src = srcW / 2, cy_src = srcH / 2;
  const rad = angle * Math.PI / 180;
  const cos_inv = Math.cos(-rad), sin_inv = Math.sin(-rad);

  for (let dy = 0; dy < outH; dy++) {
    for (let dx = 0; dx < outW; dx++) {
      const tx = dx - cx_out, ty = dy - cy_out;
      const sx = cx_src + tx * cos_inv - ty * sin_inv;
      const sy = cy_src + tx * sin_inv + ty * cos_inv;
      if (sx < 0 || sy < 0 || sx >= srcW || sy >= srcH) continue;
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      const x1 = Math.min(x0 + 1, srcW - 1), y1 = Math.min(y0 + 1, srcH - 1);
      const fx = sx - x0, fy = sy - y0;
      const oi = (dy * outW + dx) * 4;
      for (let c = 0; c < 3; c++) {
        const v00 = src.data[(y0 * srcW + x0) * 4 + c];
        const v10 = src.data[(y0 * srcW + x1) * 4 + c];
        const v01 = src.data[(y1 * srcW + x0) * 4 + c];
        const v11 = src.data[(y1 * srcW + x1) * 4 + c];
        out[oi + c] = Math.round(v00 * (1 - fx) * (1 - fy) + v10 * fx * (1 - fy) + v01 * (1 - fx) * fy + v11 * fx * fy);
      }
      out[oi + 3] = 255;
    }
  }

  if (noise > 0) {
    const rng = _mulberry32(seed);
    for (let i = 0; i < out.length; i += 4) {
      if (out[i + 3] === 0) continue;
      const delta = Math.round((rng() - 0.5) * 2 * noise);
      out[i]     = Math.max(0, Math.min(255, out[i]     + delta));
      out[i + 1] = Math.max(0, Math.min(255, out[i + 1] + delta));
      out[i + 2] = Math.max(0, Math.min(255, out[i + 2] + delta));
    }
  }

  // Forward rotation: src corners (outer edge of image) → output positions
  const cos_fwd = Math.cos(rad), sin_fwd = Math.sin(rad);
  const srcCorners = [[0, 0], [srcW, 0], [srcW, srcH], [0, srcH]];
  const corners = srcCorners.map(([x, y]) => {
    const tx = x - cx_src, ty = y - cy_src;
    return [cx_out + tx * cos_fwd - ty * sin_fwd, cy_out + tx * sin_fwd + ty * cos_fwd];
  });

  return { imageData: { width: outW, height: outH, data: out }, corners };
}

function _mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
