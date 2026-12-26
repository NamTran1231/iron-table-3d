import * as THREE from 'three';

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  xOff?: number;
  zOff?: number;
  /** Optional chest/back sculpting: pushes front (+Z) out at ±35° for pectoral definition */
  pecFactor?: number;
  /** Optional shoulder broadening */
  shoulderFlare?: number;
}

/**
 * Generates a watertight, smooth-shaded anatomical BufferGeometry lofted across rings.
 * Eliminates harsh primitive sphere/cylinder seams.
 */
export function createLoftedGeometry(
  rings: LoftRing[],
  radialSegs = 28,
  capEnds = true
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringCount = rings.length;
  const cols = radialSegs + 1;

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, ringCount - 1);
    const xOff = ring.xOff ?? 0;
    const zOff = ring.zOff ?? 0;
    const pec = ring.pecFactor ?? 0;
    const flare = ring.shoulderFlare ?? 0;

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let x = cosT * ring.rx;
      let z = sinT * ring.rz;

      // Subtle anatomical pectoral contour on front (+Z, sinT > 0)
      if (pec > 0 && sinT > 0.15) {
        const chestSplit = Math.abs(Math.sin(theta * 2)); // twin pec peaks, subtle sternum valley
        z += pec * sinT * (0.55 + 0.45 * chestSplit);
      }

      // Subtle deltoid/shoulder breadth on sides (|cosT| near 1)
      if (flare > 0) {
        const sideWeight = Math.pow(Math.abs(cosT), 2.5);
        x += Math.sign(cosT) * flare * sideWeight;
      }

      positions.push(x + xOff, ring.y, z + zOff);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * cols + s;
      const b = a + 1;
      const c = (r + 1) * cols + s;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  if (capEnds && ringCount >= 2) {
    // Bottom cap
    const botCenterIdx = positions.length / 3;
    const r0 = rings[0];
    positions.push(r0.xOff ?? 0, r0.y, r0.zOff ?? 0);
    uvs.push(0.5, 0);
    for (let s = 0; s < radialSegs; s++) {
      indices.push(botCenterIdx, s, s + 1);
    }

    // Top cap
    const topCenterIdx = positions.length / 3;
    const rN = rings[ringCount - 1];
    positions.push(rN.xOff ?? 0, rN.y, rN.zOff ?? 0);
    uvs.push(0.5, 1);
    const topStart = (ringCount - 1) * cols;
    for (let s = 0; s < radialSegs; s++) {
      indices.push(topCenterIdx, topStart + s + 1, topStart + s);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Continuous sculpted athletic upper arm (deltoid cap -> bicep/tricep belly -> elbow).
 * Oriented along +Y from -0.34 (shoulder) to +0.34 (elbow).
 */
export function createProUpperArm(
  skinMat: THREE.Material,
  sleeveMat?: THREE.Material
): THREE.Group {
  const group = new THREE.Group();

  const skinRings: LoftRing[] = [
    { y: -0.34, rx: 0.125, rz: 0.12 }, // shoulder joint
    { y: -0.22, rx: 0.138, rz: 0.132 }, // deltoid sweep
    { y: -0.06, rx: 0.126, rz: 0.134, zOff: 0.012 }, // bicep peak
    { y: 0.12, rx: 0.112, rz: 0.118, zOff: 0.006 }, // lower bicep taper
    { y: 0.26, rx: 0.098, rz: 0.098 }, // elbow condyles
    { y: 0.34, rx: 0.09, rz: 0.09 },
  ];
  const armMesh = new THREE.Mesh(createLoftedGeometry(skinRings, 22), skinMat);
  armMesh.castShadow = true;
  armMesh.receiveShadow = true;
  group.add(armMesh);

  // Fitted athletic compression sleeve over upper deltoid (no giant ball!)
  if (sleeveMat) {
    const sleeveRings: LoftRing[] = [
      { y: -0.35, rx: 0.134, rz: 0.13 },
      { y: -0.24, rx: 0.146, rz: 0.14 },
      { y: -0.14, rx: 0.138, rz: 0.136 },
    ];
    const sleeve = new THREE.Mesh(createLoftedGeometry(sleeveRings, 22, false), sleeveMat);
    sleeve.castShadow = true;
    group.add(sleeve);
  }

  return group;
}

/**
 * Continuous sculpted muscular forearm (elbow -> brachioradialis -> tapered wrist).
 * Oriented along +Y from -0.31 (elbow) to +0.31 (wrist).
 */
export function createProForearm(skinMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const rings: LoftRing[] = [
    { y: -0.31, rx: 0.092, rz: 0.09 }, // elbow blend
    { y: -0.2, rx: 0.114, rz: 0.106, xOff: 0.008, zOff: 0.01 }, // brachioradialis peak
    { y: -0.06, rx: 0.104, rz: 0.096, xOff: 0.004, zOff: 0.006 }, // mid forearm
    { y: 0.12, rx: 0.084, rz: 0.076 }, // lower tendon taper
    { y: 0.25, rx: 0.07, rz: 0.058 }, // wrist oval
    { y: 0.31, rx: 0.064, rz: 0.052 },
  ];
  const mesh = new THREE.Mesh(createLoftedGeometry(rings, 22), skinMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

/**
 * Generates a subtle facial detail albedo CanvasTexture (stubble, skin shading, brow shadow).
 */
function createFaceDetailTexture(skinHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle jaw stubble / beard shadow along lower half of face (front u ~ 0.25)
  const beardGrad = ctx.createLinearGradient(0, 150, 0, 240);
  beardGrad.addColorStop(0, 'rgba(25, 18, 14, 0)');
  beardGrad.addColorStop(0.55, 'rgba(25, 18, 14, 0.22)');
  beardGrad.addColorStop(1, 'rgba(25, 18, 14, 0.32)');
  ctx.fillStyle = beardGrad;
  ctx.fillRect(0, 150, 256, 95);

  // Subtle forehead warmth & cheek tone
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface ProFighterRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  chestMesh: THREE.Mesh;
  headGroup: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  rightShoulderSocket: THREE.Object3D;
  leftShoulderSocket: THREE.Object3D;
}

/**
 * Builds a continuous, athletic sculpted 3D human fighter torso & head
 * using lofted BufferGeometry (zero pasted sphere shoulders or floating donut collars!).
 */
export function createProFighterBody(
  skinMat: THREE.MeshPhysicalMaterial,
  shirtMat: THREE.MeshStandardMaterial
): ProFighterRig {
  const root = new THREE.Group();
  const torsoGroup = new THREE.Group();
  root.add(torsoGroup);

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x181513,
    roughness: 0.88,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0x9e6357,
    roughness: 0.55,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f6,
    roughness: 0.18,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x2c221e,
    roughness: 0.15,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x050608,
    roughness: 0.1,
  });

  // 1. Continuous Lofted Athletic V-Taper Torso (fitted athletic compression shirt)
  const torsoRings: LoftRing[] = [
    { y: -0.36, rx: 0.25, rz: 0.18 }, // waist
    { y: -0.14, rx: 0.275, rz: 0.195 }, // obliques
    { y: 0.12, rx: 0.34, rz: 0.22, pecFactor: 0.02 }, // lats
    { y: 0.34, rx: 0.39, rz: 0.24, pecFactor: 0.055, shoulderFlare: 0.05 }, // sculpted pecs
    { y: 0.48, rx: 0.36, rz: 0.22, pecFactor: 0.03, shoulderFlare: 0.09 }, // broad deltoid yoke
    { y: 0.58, rx: 0.24, rz: 0.175 }, // sloping traps
    { y: 0.64, rx: 0.145, rz: 0.135 }, // athletic crewneck collar
  ];
  const chestMesh = new THREE.Mesh(createLoftedGeometry(torsoRings, 32), shirtMat);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torsoGroup.add(chestMesh);

  // 2. Sculpted Muscular Neck & Upper Traps Skin Transition
  const neckRings: LoftRing[] = [
    { y: 0.6, rx: 0.138, rz: 0.128, zOff: 0.008 },
    { y: 0.69, rx: 0.112, rz: 0.108, zOff: 0.014 },
    { y: 0.8, rx: 0.102, rz: 0.102, zOff: 0.018 },
  ];
  const neckMesh = new THREE.Mesh(createLoftedGeometry(neckRings, 20), skinMat);
  neckMesh.castShadow = true;
  torsoGroup.add(neckMesh);

  // 3. Sculpted Lofted Head & Strong Jawline
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.94, 0.025);
  torsoGroup.add(headGroup);

  const headRings: LoftRing[] = [
    { y: -0.165, rx: 0.048, rz: 0.055, zOff: 0.052 }, // chin tip
    { y: -0.13, rx: 0.095, rz: 0.105, zOff: 0.036 }, // jawline
    { y: -0.06, rx: 0.132, rz: 0.142, zOff: 0.018 }, // cheeks / mouth
    { y: 0.01, rx: 0.144, rz: 0.156, zOff: 0.006 }, // cheekbones / eyes
    { y: 0.075, rx: 0.146, rz: 0.162, zOff: 0.002 }, // forehead / temples
    { y: 0.145, rx: 0.132, rz: 0.148, zOff: -0.004 }, // upper cranium
    { y: 0.19, rx: 0.078, rz: 0.09, zOff: -0.008 }, // crown
  ];
  const headMesh = new THREE.Mesh(createLoftedGeometry(headRings, 26), skinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Athletic Short Fade Hair Cap (cleanly contoured to cranium)
  const hairRings: LoftRing[] = [
    { y: 0.065, rx: 0.15, rz: 0.164, zOff: -0.006 },
    { y: 0.125, rx: 0.144, rz: 0.16, zOff: -0.006 },
    { y: 0.175, rx: 0.112, rz: 0.126, zOff: -0.008 },
    { y: 0.2, rx: 0.055, rz: 0.065, zOff: -0.008 },
  ];
  const hairMesh = new THREE.Mesh(createLoftedGeometry(hairRings, 24), hairMat);
  hairMesh.castShadow = true;
  headGroup.add(hairMesh);

  // Sculpted Brow Ridge & Expressive Eyebrows
  const brows: THREE.Mesh[] = [];
  [-0.052, 0.052].forEach((bx) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.016), hairMat);
    brow.position.set(bx, 0.052, 0.156);
    brow.rotation.z = bx > 0 ? 0.14 : -0.14;
    headGroup.add(brow);
    brows.push(brow);
  });

  // Realistic Eyes + Upper Eyelids
  [-0.05, 0.05].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 12), eyeWhiteMat);
    sclera.position.set(ex, 0.018, 0.145);
    headGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 10), irisMat);
    iris.position.set(ex, 0.017, 0.159);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 10), pupilMat);
    pupil.position.set(ex, 0.017, 0.166);
    headGroup.add(pupil);

    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
      skinMat
    );
    lid.position.set(ex, 0.021, 0.145);
    lid.rotation.x = -0.22;
    headGroup.add(lid);
  });

  // Sculpted Nose Bridge & Tip
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.052, 8, 10), skinMat);
  nose.position.set(0, -0.004, 0.162);
  nose.rotation.x = -0.22;
  headGroup.add(nose);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), skinMat);
  noseTip.position.set(0, -0.034, 0.172);
  noseTip.scale.set(1.15, 0.8, 0.88);
  headGroup.add(noseTip);

  // Gritted Lips
  const lips = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.054, 6, 10), lipMat);
  lips.rotation.z = Math.PI / 2;
  lips.position.set(0, -0.09, 0.146);
  headGroup.add(lips);

  // Ears
  [-0.145, 0.145].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), skinMat);
    ear.position.set(ex, 0.0, -0.005);
    ear.scale.set(0.42, 1.25, 0.82);
    headGroup.add(ear);
  });

  // Shoulder Sockets tucked snugly inside the lofted deltoid yoke (zero sleeve gap!)
  const rightShoulderSocket = new THREE.Object3D();
  rightShoulderSocket.position.set(-0.37, 0.43, 0.01);
  torsoGroup.add(rightShoulderSocket);

  const leftShoulderSocket = new THREE.Object3D();
  leftShoulderSocket.position.set(0.37, 0.43, 0.01);
  torsoGroup.add(leftShoulderSocket);

  return {
    root,
    torsoGroup,
    chestMesh,
    headGroup,
    rightBrow: brows[0],
    leftBrow: brows[1],
    rightShoulderSocket,
    leftShoulderSocket,
  };
}

/**
 * Generates a soft radial alpha sprite texture for misty floating magnesium chalk motes
 * (replaces ugly square white pixels!).
 */
export function createSoftChalkTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    1,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.38)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

/**
 * Generates a high-contrast backlit PPV stage backdrop banner texture.
 */
export function createArenaBackdropBanner(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle diagonal hazard bars
  ctx.fillStyle = '#131722';
  for (let x = -256; x < 1280; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x - 40, 256);
    ctx.lineTo(x - 64, 256);
    ctx.closePath();
    ctx.fill();
  }

  // Top/bottom yellow PPV trim
  ctx.fillStyle = '#ffd400';
  ctx.fillRect(0, 0, 1024, 8);
  ctx.fillRect(0, 248, 1024, 8);

  // Bold broadcast title
  ctx.fillStyle = 'rgba(245, 245, 242, 0.16)';
  ctx.font = '900 112px Impact, Arial Narrow, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IRON TABLE // PPV', 512, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
