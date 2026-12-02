import { computeHomography } from '../engine/vision/homography.js';
import { warpToGrayscale } from '../engine/vision/warp.js';

self.onmessage = function (e) {
  const { type, imageData, srcCorners, dstCorners } = e.data;

  if (type !== 'warp') return;

  try {
    const H = computeHomography(srcCorners, dstCorners);
    // Reconstruct an ImageData-like object
    const imgDataLike = {
      width: imageData.width,
      height: imageData.height,
      data: new Uint8ClampedArray(imageData.data),
    };
    const gray = warpToGrayscale(imgDataLike, H);
    self.postMessage({ type: 'done', gray }, [gray.buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', message: err.message });
  }
};
