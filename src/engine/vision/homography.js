/**
 * Compute 3×3 homography matrix from 4 point correspondences using DLT
 * with isotropic coordinate normalization for numerical stability.
 * src[i] → dst[i], points are [x, y].
 * Returns a 9-element Float64Array (row-major).
 * @param {[number,number][]} src - 4 source points
 * @param {[number,number][]} dst - 4 destination points
 * @returns {Float64Array}
 */
export function computeHomography(src, dst) {
  // Normalize points: translate centroid to origin, scale mean distance to sqrt(2)
  const [srcN, Tsrc] = _normalizePoints(src);
  const [dstN, Tdst] = _normalizePoints(dst);

  const A = new Float64Array(8 * 9);
  for (let i = 0; i < 4; i++) {
    const [sx, sy] = srcN[i];
    const [dx, dy] = dstN[i];
    const r0 = i * 2 * 9;
    const r1 = r0 + 9;
    // Row for x
    A[r0 + 0] = sx; A[r0 + 1] = sy; A[r0 + 2] = 1;
    A[r0 + 3] = 0; A[r0 + 4] = 0; A[r0 + 5] = 0;
    A[r0 + 6] = -dx * sx; A[r0 + 7] = -dx * sy; A[r0 + 8] = -dx;
    // Row for y
    A[r1 + 0] = 0; A[r1 + 1] = 0; A[r1 + 2] = 0;
    A[r1 + 3] = sx; A[r1 + 4] = sy; A[r1 + 5] = 1;
    A[r1 + 6] = -dy * sx; A[r1 + 7] = -dy * sy; A[r1 + 8] = -dy;
  }
  const hN = _svdNullVector(A, 8, 9);

  // Denormalize: H = Tdst^{-1} * Hn * Tsrc
  const Hn = hN;
  const TdstInv = invertHomography(Tdst);
  return _mat3Mul(_mat3Mul(TdstInv, _vec9ToMat(Hn)), Tsrc);
}

/** Isotropic normalization: returns [normalizedPoints, T] where T*[x,y,1]^T = normalized. */
function _normalizePoints(pts) {
  let cx = 0, cy = 0;
  for (const [x, y] of pts) { cx += x; cy += y; }
  cx /= pts.length; cy /= pts.length;
  let d = 0;
  for (const [x, y] of pts) d += Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
  d /= pts.length;
  const s = d > 1e-10 ? Math.SQRT2 / d : 1;
  const T = new Float64Array([s, 0, -s * cx, 0, s, -s * cy, 0, 0, 1]);
  const normalized = pts.map(([x, y]) => [s * (x - cx), s * (y - cy)]);
  return [normalized, T];
}

function _vec9ToMat(v) {
  const m = new Float64Array(9);
  for (let i = 0; i < 9; i++) m[i] = v[i];
  return m;
}

function _mat3Mul(A, B) {
  const C = new Float64Array(9);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      let s = 0;
      for (let k = 0; k < 3; k++) s += A[r * 3 + k] * B[k * 3 + c];
      C[r * 3 + c] = s;
    }
  }
  return C;
}

/**
 * Apply homography H to point [x, y].
 * @param {Float64Array} H
 * @param {number} x @param {number} y
 * @returns {[number, number]}
 */
export function applyHomography(H, x, y) {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}

/**
 * Invert a 3×3 homography (or general matrix).
 * @param {Float64Array} H
 * @returns {Float64Array}
 */
export function invertHomography(H) {
  const [h0,h1,h2,h3,h4,h5,h6,h7,h8] = H;
  const det = h0*(h4*h8-h5*h7) - h1*(h3*h8-h5*h6) + h2*(h3*h7-h4*h6);
  const inv = new Float64Array(9);
  inv[0] = (h4*h8-h5*h7)/det; inv[1] = (h2*h7-h1*h8)/det; inv[2] = (h1*h5-h2*h4)/det;
  inv[3] = (h5*h6-h3*h8)/det; inv[4] = (h0*h8-h2*h6)/det; inv[5] = (h2*h3-h0*h5)/det;
  inv[6] = (h3*h7-h4*h6)/det; inv[7] = (h1*h6-h0*h7)/det; inv[8] = (h0*h4-h1*h3)/det;
  return inv;
}

// ── Minimal SVD for null vector extraction via power iteration / Jacobi ──────
// For DLT we need the null vector of A (8×9). We compute A^T A (9×9) and
// find its smallest eigenvector with the power iteration on (A^T A - λI)^{-1}.
// A simpler approach: Gaussian elimination to find the null space.

function _svdNullVector(A, rows, cols) {
  // Build A^T A
  const ATA = new Float64Array(cols * cols);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < cols; j++) {
      let s = 0;
      for (let k = 0; k < rows; k++) s += A[k * cols + i] * A[k * cols + j];
      ATA[i * cols + j] = s;
    }
  }
  // Power iteration on (ATA)^{-1} → eigenvector for smallest eigenvalue
  // Simple: use QR iteration (truncated Jacobi) for 9×9
  return _minEigenvector(ATA, cols);
}

function _minEigenvector(M, n) {
  // Jacobi method for symmetric matrix
  const V = new Float64Array(n * n);
  for (let i = 0; i < n; i++) V[i * n + i] = 1; // identity
  const A = Float64Array.from(M);
  const MAX_ITER = 200;

  for (let iter = 0; iter < MAX_ITER; iter++) {
    let p = 0, q = 1, max = Math.abs(A[1]);
    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(A[i * n + j]) > max) { max = Math.abs(A[i * n + j]); p = i; q = j; }
      }
    }
    if (max < 1e-12) break;
    const theta = (A[q * n + q] - A[p * n + p]) / (2 * A[p * n + q]);
    const t = Math.sign(theta) / (Math.abs(theta) + Math.sqrt(1 + theta * theta));
    const c = 1 / Math.sqrt(1 + t * t), s = t * c;
    _jacobiRotate(A, V, n, p, q, c, s);
  }

  // Find index of smallest diagonal
  let minIdx = 0;
  for (let i = 1; i < n; i++) if (A[i * n + i] < A[minIdx * n + minIdx]) minIdx = i;

  // Extract eigenvector
  const ev = new Float64Array(n);
  for (let i = 0; i < n; i++) ev[i] = V[i * n + minIdx];
  return ev;
}

function _jacobiRotate(A, V, n, p, q, c, s) {
  for (let r = 0; r < n; r++) {
    if (r !== p && r !== q) {
      const arp = A[r * n + p], arq = A[r * n + q];
      A[r * n + p] = c * arp - s * arq;
      A[p * n + r] = A[r * n + p];
      A[r * n + q] = s * arp + c * arq;
      A[q * n + r] = A[r * n + q];
    }
    const vrp = V[r * n + p], vrq = V[r * n + q];
    V[r * n + p] = c * vrp - s * vrq;
    V[r * n + q] = s * vrp + c * vrq;
  }
  const app = A[p * n + p], aqq = A[q * n + q], apq = A[p * n + q];
  A[p * n + p] = c*c*app - 2*s*c*apq + s*s*aqq;
  A[q * n + q] = s*s*app + 2*s*c*apq + c*c*aqq;
  A[p * n + q] = 0; A[q * n + p] = 0;
}
