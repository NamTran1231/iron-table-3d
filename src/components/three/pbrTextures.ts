import * as THREE from 'three';

/**
 * Generates a realistic pebble-grain leather/vinyl CanvasTexture with subtle white chalk smudges
 * for the competition arm wrestling table top and elbow/pin pads.
 */
export function createChalkLeatherTextures(baseHex: string, chalkIntensity = 0.35) {
  const size = 256;

  // Albedo canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);

  // Bump canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Fine leather pebble grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.8 + Math.random() * 1.4;
    const shade = 110 + Math.floor(Math.random() * 38);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(x, y, r, r);

    cCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    cCtx.fillRect(x, y, r, r);
  }

  // White magnesium chalk handprints & smudges
  if (chalkIntensity > 0) {
    for (let i = 0; i < 18; i++) {
      const cx = 28 + Math.random() * (size - 56);
      const cy = 28 + Math.random() * (size - 56);
      const rad = 14 + Math.random() * 34;
      const grad = cCtx.createRadialGradient(cx, cy, 1, cx, cy, rad);
      grad.addColorStop(0, `rgba(245, 245, 240, ${0.14 * chalkIntensity})`);
      grad.addColorStop(1, 'rgba(245, 245, 240, 0)');
      cCtx.fillStyle = grad;
      cCtx.beginPath();
      cCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      cCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * Generates brushed gunmetal steel bump texture for table legs, rim, and grip pegs.
 */
export function createBrushedSteelBump(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const v = 112 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}
