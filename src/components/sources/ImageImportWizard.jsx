import React, { useState, useRef, useCallback, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';
import { Slider } from '../ui/Slider.jsx';
import { useMazeStore } from '../../store/mazeStore.js';
import { computeHomography } from '../../engine/vision/homography.js';
import { warpToGrayscale, WARP_SIZE } from '../../engine/vision/warp.js';
import { detectWalls } from '../../engine/vision/wallDetector.js';
import { autoCropCorners } from '../../engine/vision/synthetic.js';
import { Maze } from '../../engine/maze.js';
import { N, E, S, W } from '../../engine/constants.js';

const STEP_LABELS = ['Charger', 'Cadrer', 'Détecter', 'Vérifier'];
const MAX_SIZE = 2000;

function scaleImageData(imgData, maxSize) {
  if (imgData.width <= maxSize && imgData.height <= maxSize) return imgData;
  const scale = Math.min(maxSize / imgData.width, maxSize / imgData.height);
  const w = Math.round(imgData.width * scale);
  const h = Math.round(imgData.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const src = document.createElement('canvas');
  src.width = imgData.width;
  src.height = imgData.height;
  src.getContext('2d').putImageData(imgData, 0, 0);
  ctx.drawImage(src, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

function imageFileToImageData(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      resolve(ctx.getImageData(0, 0, img.width, img.height));
    };
    img.onerror = reject;
    img.src = url;
  });
}

// Step 1: Load image
function StepLoad({ onImageLoaded }) {
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);

  const handleFile = useCallback(async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const imgData = await imageFileToImageData(file);
      const scaled = scaleImageData(imgData, MAX_SIZE);
      onImageLoaded(scaled);
    } catch (err) {
      console.error('[ImageImport] load error', err);
    }
  }, [onImageLoaded]);

  const handlePaste = useCallback((e) => {
    const item = Array.from(e.clipboardData.items).find((it) => it.type.startsWith('image/'));
    if (item) handleFile(item.getAsFile());
  }, [handleFile]);

  useEffect(() => {
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center' }}>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files[0]);
        }}
        onClick={() => fileRef.current?.click()}
        style={{
          width: '100%',
          minHeight: '160px',
          border: `2px dashed ${dragging ? 'var(--color-cyan)' : 'var(--color-border)'}`,
          borderRadius: '10px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          cursor: 'pointer',
          background: dragging ? 'rgba(46,196,182,0.06)' : 'var(--color-panel-alt)',
          transition: 'all 200ms ease',
          padding: '24px',
        }}
      >
        <span style={{ fontSize: '32px', opacity: 0.5 }}>🖼️</span>
        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text)' }}>
          Glisser-déposer une image
        </div>
        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          ou cliquer pour sélectionner — ou coller (Ctrl+V)
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => handleFile(e.target.files[0])}
        />
      </div>
      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
        Les images &gt; {MAX_SIZE}px sont redimensionnées automatiquement.
      </div>
    </div>
  );
}

// Step 2: Corner handles overlay canvas
function StepCrop({ imageData, corners, setCorners, onNext }) {
  const canvasRef = useRef(null);
  const dragIdx = useRef(null);
  const [_rotation, setRotation] = useState(0);

  const W2 = imageData.width;
  const H2 = imageData.height;
  const _fitScale = Math.min(400 / W2, 400 / H2);
  const displayW = Math.min(400, Math.round(W2 * _fitScale));
  const displayH = Math.min(400, Math.round(H2 * _fitScale));
  const scaleX = displayW / W2;
  const scaleY = displayH / H2;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw image
    const src = document.createElement('canvas');
    src.width = W2; src.height = H2;
    src.getContext('2d').putImageData(imageData, 0, 0);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);

    // Draw polygon
    ctx.beginPath();
    corners.forEach(([cx, cy], i) => {
      const px = cx * scaleX, py = cy * scaleY;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(46,196,182,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(46,196,182,0.08)';
    ctx.fill();

    // Draw handles
    corners.forEach(([cx, cy], i) => {
      const px = cx * scaleX, py = cy * scaleY;
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fillStyle = 'var(--color-cyan)';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#000';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i + 1, px, py);
    });
  }, [corners, imageData, scaleX, scaleY, W2, H2]);

  const handleMouseDown = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (W2 / rect.width);
    const my = (e.clientY - rect.top) * (H2 / rect.height);
    // 14 CSS px hit radius converted to image pixels
    const hitR = 14 * (W2 / rect.width);
    const idx = corners.findIndex(([cx, cy]) => Math.hypot(cx - mx, cy - my) < hitR);
    if (idx >= 0) dragIdx.current = idx;
  };

  const handleMouseMove = (e) => {
    if (dragIdx.current == null) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = Math.max(0, Math.min(W2, (e.clientX - rect.left) * (W2 / rect.width)));
    const my = Math.max(0, Math.min(H2, (e.clientY - rect.top) * (H2 / rect.height)));
    const updated = corners.map((c, i) => i === dragIdx.current ? [mx, my] : c);
    setCorners(updated);
  };

  const handleMouseUp = () => { dragIdx.current = null; };

  const handleRotate = () => {
    // Rotate corners: TL→TR, TR→BR, BR→BL, BL→TL
    setCorners([corners[3], corners[0], corners[1], corners[2]]);
    setRotation((r) => (r + 90) % 360);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'center' }}>
      <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', textAlign: 'center' }}>
        Faites glisser les coins pour délimiter le labyrinthe.
      </div>
      <canvas
        ref={canvasRef}
        width={displayW}
        height={displayH}
        style={{ border: '1px solid var(--color-border)', borderRadius: '6px', cursor: 'crosshair', maxWidth: '100%' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />
      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
        <Button variant="secondary" size="sm" onClick={handleRotate}>
          Rotation 90°
        </Button>
        <Button variant="primary" size="sm" onClick={onNext}>
          Suivant →
        </Button>
      </div>
      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
        Coins (TL, TR, BR, BL) : {corners.map(([x, y]) => `(${Math.round(x)},${Math.round(y)})`).join(' ')}
      </div>
    </div>
  );
}

// Step 3: Detect walls
function StepDetect({ imageData, corners, detectionResult, setDetectionResult, onNext }) {
  const [polarity, setPolarity] = useState('auto');
  const [threshold, setThreshold] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  const runAnalysis = useCallback(() => {
    setAnalyzing(true);
    setTimeout(() => {
      try {
        const dstCorners = [[0, 0], [WARP_SIZE, 0], [WARP_SIZE, WARP_SIZE], [0, WARP_SIZE]];
        const H = computeHomography(corners, dstCorners);
        const gray = warpToGrayscale(imageData, H);
        const polarityMap = { auto: 'auto', dark: 'dark', light: 'light' };
        const { walls, confidence, threshold: thr } = detectWalls(gray, 16, polarityMap[polarity] || 'auto', threshold);
        const wallCount = walls.reduce((sum, w) => sum + (w ? 1 : 0), 0);
        setDetectionResult({ walls, confidence, threshold: thr, wallCount, gray });
      } catch (err) {
        console.error('[ImageImport] detect error', err);
      }
      setAnalyzing(false);
    }, 20);
  }, [imageData, corners, polarity, threshold, setDetectionResult]);

  useEffect(() => {
    /* eslint-disable-next-line react/set-state-in-effect */
    runAnalysis();
  }, [runAnalysis]);

  const wallCount = detectionResult?.wallCount ?? 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {analyzing && (
        <div style={{ textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '13px', padding: '24px' }}>
          Analyse en cours…
        </div>
      )}

      {!analyzing && (
        <>
          <Select
            label="Polarité"
            value={polarity}
            onChange={setPolarity}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'dark', label: 'Murs sombres' },
              { value: 'light', label: 'Murs clairs' },
            ]}
          />

          <Slider
            label="Seuil (0 = auto)"
            min={0}
            max={100}
            step={1}
            value={threshold != null ? Math.round(threshold * 100) : 0}
            onChange={(v) => setThreshold(v === 0 ? null : v / 100)}
            formatValue={(v) => v === 0 ? 'Auto' : `${v}%`}
          />

          {detectionResult && (
            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
              Murs détectés :{' '}
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-cyan)' }}>
                {wallCount}
              </span>
              {' '}— Seuil :{' '}
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-amber)' }}>
                {(detectionResult.threshold * 100).toFixed(1)}%
              </span>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <Button variant="secondary" size="sm" onClick={runAnalysis} disabled={analyzing}>
              Analyser
            </Button>
            <Button variant="primary" size="sm" onClick={onNext} disabled={!detectionResult}>
              Suivant →
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

// Step 4: Verify
function StepVerify({ detectionResult, onConfirm }) {
  const [walls, setWalls] = useState(() => detectionResult?.walls ? Array.from(detectionResult.walls) : []);
  const [confirmErrors, setConfirmErrors] = useState(false);
  const canvasRef = useRef(null);
  const SIZE = 16;
  const CELL = 24;
  const CANVAS_SIZE = SIZE * CELL + 1;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Draw warped grayscale image as background
    const grayData = detectionResult?.gray;
    if (grayData) {
      const tmpCanvas = document.createElement('canvas');
      tmpCanvas.width = WARP_SIZE; tmpCanvas.height = WARP_SIZE;
      const tmpCtx = tmpCanvas.getContext('2d');
      const imgData = tmpCtx.createImageData(WARP_SIZE, WARP_SIZE);
      for (let i = 0; i < WARP_SIZE * WARP_SIZE; i++) {
        const v = grayData[i];
        imgData.data[i * 4]     = v;
        imgData.data[i * 4 + 1] = v;
        imgData.data[i * 4 + 2] = v;
        imgData.data[i * 4 + 3] = 255;
      }
      tmpCtx.putImageData(imgData, 0, 0);
      ctx.drawImage(tmpCanvas, 0, 0, canvas.width, canvas.height);
    } else {
      ctx.fillStyle = 'var(--color-panel-alt)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const conf = detectionResult?.confidence || null;
    const _thr = detectionResult?.threshold || 0;

    for (let cy = 0; cy < SIZE; cy++) {
      for (let cx = 0; cx < SIZE; cx++) {
        const idx = cy * SIZE + cx;
        const w = walls[idx] || 0;
        const imgY = (SIZE - 1 - cy) * CELL;
        const imgX = cx * CELL;

        const drawWall = (dir, confident) => {
          ctx.strokeStyle = confident ? 'var(--color-cyan)' : 'var(--color-amber)';
          ctx.lineWidth = confident ? 2.5 : 1.5;
          ctx.beginPath();
          if (dir === N) { ctx.moveTo(imgX, imgY); ctx.lineTo(imgX + CELL, imgY); }
          if (dir === S) { ctx.moveTo(imgX, imgY + CELL); ctx.lineTo(imgX + CELL, imgY + CELL); }
          if (dir === E) { ctx.moveTo(imgX + CELL, imgY); ctx.lineTo(imgX + CELL, imgY + CELL); }
          if (dir === W) { ctx.moveTo(imgX, imgY); ctx.lineTo(imgX, imgY + CELL); }
          ctx.stroke();
        };

        [[N, 0], [E, 1], [S, 2], [W, 3]].forEach(([dir, bit]) => {
          if (w & dir) {
            const confVal = conf ? conf[idx * 4 + bit] : 1;
            drawWall(dir, confVal > 0.05);
          }
        });
      }
    }
  }, [walls, detectionResult]);

  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (CANVAS_SIZE / rect.width);
    const my = (e.clientY - rect.top) * (CANVAS_SIZE / rect.height);
    const cx = Math.floor(mx / CELL);
    const cy = SIZE - 1 - Math.floor(my / CELL);
    if (cx < 0 || cx >= SIZE || cy < 0 || cy >= SIZE) return;

    // Determine which wall was clicked
    const lx = mx - cx * CELL;
    const ly = my - (SIZE - 1 - cy) * CELL;
    let dir = null;
    const tol = 5;
    if (ly < tol) dir = N;
    else if (ly > CELL - tol) dir = S;
    else if (lx < tol) dir = W;
    else if (lx > CELL - tol) dir = E;
    if (!dir) return;

    const updated = [...walls];
    const idx = cy * SIZE + cx;
    updated[idx] = updated[idx] ^ dir;
    setWalls(updated);
  };

  // Build maze for validation
  const buildMaze = () => {
    const maze = new Maze(SIZE);
    maze.walls.set(walls);
    return maze;
  };

  const maze = buildMaze();
  const errors = maze.validate();

  const handleConfirm = () => {
    onConfirm(maze);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'center' }}>
      <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', textAlign: 'center' }}>
        Vérifiez la détection. Cliquez sur un mur pour le basculer.{' '}
        <span style={{ color: 'var(--color-cyan)' }}>Cyan</span> = confiant,{' '}
        <span style={{ color: 'var(--color-amber)' }}>Ambre</span> = incertain.
      </div>

      <canvas
        ref={canvasRef}
        width={CANVAS_SIZE}
        height={CANVAS_SIZE}
        style={{ border: '1px solid var(--color-border)', borderRadius: '6px', cursor: 'pointer', maxWidth: '100%' }}
        onClick={handleCanvasClick}
      />

      {/* Validation */}
      <div
        style={{
          width: '100%',
          border: `1px solid ${errors.length === 0 ? 'rgba(82,210,115,0.3)' : 'rgba(230,57,70,0.3)'}`,
          borderRadius: '8px',
          padding: '10px 12px',
          background: errors.length === 0 ? 'rgba(82,210,115,0.06)' : 'rgba(230,57,70,0.06)',
        }}
      >
        <div style={{ fontSize: '12px', fontWeight: 600, color: errors.length === 0 ? 'var(--color-green)' : 'var(--color-red)', marginBottom: errors.length > 0 ? '6px' : 0 }}>
          {errors.length === 0 ? '✓ Labyrinthe valide' : `${errors.length} erreur(s) de validation`}
        </div>
        {errors.slice(0, 5).map((err, i) => (
          <div key={i} style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{err}</div>
        ))}
        {errors.length > 5 && (
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>… et {errors.length - 5} autre(s)</div>
        )}
      </div>

      {errors.length === 0 ? (
        <Button variant="primary" size="md" onClick={handleConfirm} style={{ alignSelf: 'center' }}>
          Utiliser ce labyrinthe
        </Button>
      ) : confirmErrors ? (
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
          <Button variant="secondary" size="md" onClick={() => setConfirmErrors(false)}>
            Annuler
          </Button>
          <Button
            size="md"
            onClick={handleConfirm}
            style={{ alignSelf: 'center', background: 'var(--color-amber)', color: '#000', fontWeight: 700 }}
          >
            Importer quand même
          </Button>
        </div>
      ) : (
        <Button
          size="md"
          onClick={() => setConfirmErrors(true)}
          style={{ alignSelf: 'center', background: 'var(--color-amber)', color: '#000', fontWeight: 700 }}
        >
          Importer quand même ?
        </Button>
      )}
    </div>
  );
}

export function ImageImportWizard({ isOpen, onClose }) {
  const setMaze = useMazeStore((s) => s.setMaze);

  const [step, setStep] = useState(0);
  const [imageData, setImageData] = useState(null);
  const [corners, setCorners] = useState(null);
  const [detectionResult, setDetectionResult] = useState(null);

  const handleImageLoaded = (imgData) => {
    setImageData(imgData);
    const autoCorners = autoCropCorners(imgData);
    setCorners(autoCorners);
    setStep(1);
  };

  const handleConfirm = (maze) => {
    setMaze(maze);
    onClose();
    // Reset state for next use
    setTimeout(() => { setStep(0); setImageData(null); setCorners(null); setDetectionResult(null); }, 300);
  };

  const handleClose = () => {
    onClose();
    setTimeout(() => { setStep(0); setImageData(null); setCorners(null); setDetectionResult(null); }, 300);
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Importation depuis image" width="520px">
      {/* Step indicator */}
      <div style={{ display: 'flex', gap: '0', marginBottom: '20px' }}>
        {STEP_LABELS.map((label, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '4px',
              opacity: i > step ? 0.4 : 1,
            }}
          >
            <div
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '11px',
                fontWeight: 700,
                background: i < step ? 'var(--color-cyan)' : i === step ? 'var(--color-panel-alt)' : 'var(--color-border)',
                color: i < step ? '#000' : i === step ? 'var(--color-cyan)' : 'var(--color-text-muted)',
                border: i === step ? '2px solid var(--color-cyan)' : '2px solid transparent',
              }}
            >
              {i < step ? '✓' : i + 1}
            </div>
            <div style={{ fontSize: '10px', color: i === step ? 'var(--color-text)' : 'var(--color-text-muted)', fontWeight: i === step ? 600 : 400 }}>
              {label}
            </div>
          </div>
        ))}
      </div>

      {/* Step content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.18 }}
        >
          {step === 0 && (
            <StepLoad onImageLoaded={handleImageLoaded} />
          )}
          {step === 1 && imageData && corners && (
            <StepCrop
              imageData={imageData}
              corners={corners}
              setCorners={setCorners}
              onNext={() => setStep(2)}
            />
          )}
          {step === 2 && imageData && corners && (
            <StepDetect
              imageData={imageData}
              corners={corners}
              detectionResult={detectionResult}
              setDetectionResult={setDetectionResult}
              onNext={() => setStep(3)}
            />
          )}
          {step === 3 && detectionResult && (
            <StepVerify
              detectionResult={detectionResult}
              onConfirm={handleConfirm}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Back button */}
      {step > 0 && (
        <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-start' }}>
          <Button variant="ghost" size="sm" onClick={() => setStep((s) => s - 1)}>
            ← Retour
          </Button>
        </div>
      )}
    </Modal>
  );
}
