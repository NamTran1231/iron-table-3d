import * as THREE from 'three';
import { BodyBuild, FighterAppearance } from '../../types';

export interface BuildProfile {
  heightScale: number;
  torsoWidth: number;
  torsoDepth: number;
  neckScale: number;
  headScale: number;
  armBulk: number;
  handScale: number;
  yOffset: number;
  label: string;
  traitDesc: string;
}

export const BUILD_PROFILES: Record<BodyBuild, BuildProfile> = {
  lean: {
    heightScale: 0.96,
    torsoWidth: 0.87,
    torsoDepth: 0.88,
    neckScale: 0.9,
    headScale: 0.96,
    armBulk: 0.86,
    handScale: 0.94,
    yOffset: -0.04,
    label: 'LEAN SPEEDSTER',
    traitDesc: '+5% flash speed, -6% stamina drain',
  },
  tallLanky: {
    heightScale: 1.11,
    torsoWidth: 0.96,
    torsoDepth: 0.94,
    neckScale: 0.95,
    headScale: 1.0,
    armBulk: 0.96,
    handScale: 1.05,
    yOffset: 0.06,
    label: 'TALL LEVER (DEVON)',
    traitDesc: '+5% grip climb & high-knuckle reach',
  },
  athletic: {
    heightScale: 1.0,
    torsoWidth: 1.0,
    torsoDepth: 1.0,
    neckScale: 1.0,
    headScale: 1.0,
    armBulk: 1.0,
    handScale: 1.0,
    yOffset: 0,
    label: 'PRO ATHLETIC',
    traitDesc: 'Balanced lever & torque across all moves',
  },
  stocky: {
    heightScale: 0.95,
    torsoWidth: 1.14,
    torsoDepth: 1.16,
    neckScale: 1.15,
    headScale: 1.04,
    armBulk: 1.15,
    handScale: 1.08,
    yOffset: -0.02,
    label: 'STOCKY TANK',
    traitDesc: '+4% inside hook/press torque, lower foul risk',
  },
  hulk: {
    heightScale: 1.09,
    torsoWidth: 1.3,
    torsoDepth: 1.28,
    neckScale: 1.34,
    headScale: 1.1,
    armBulk: 1.28,
    handScale: 1.2,
    yOffset: 0.05,
    label: 'GEORGIAN HULK (LEVAN)',
    traitDesc: '+5% wrist containment & raw mass hold',
  },
};

export const DEFAULT_APPEARANCE: FighterAppearance = {
  build: 'athletic',
  hairStyle: 'shortFade',
  hairColor: '#1a1614',
  beardStyle: 'stubble',
  outfit: 'compressionTee',
};

export function resolveAppearance(app?: FighterAppearance): FighterAppearance {
  return {
    ...DEFAULT_APPEARANCE,
    ...(app ?? {}),
  };
}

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
  sleeveMat?: THREE.Material,
  armBulk = 1.0
): THREE.Group {
  const group = new THREE.Group();
  const b = armBulk;

  const skinRings: LoftRing[] = [
    { y: -0.34, rx: 0.125 * b, rz: 0.12 * b }, // shoulder joint
    { y: -0.22, rx: 0.138 * b, rz: 0.132 * b }, // deltoid sweep
    { y: -0.06, rx: 0.126 * b, rz: 0.134 * b, zOff: 0.012 * b }, // bicep peak
    { y: 0.12, rx: 0.112 * b, rz: 0.118 * b, zOff: 0.006 * b }, // lower bicep taper
    { y: 0.26, rx: 0.098 * b, rz: 0.098 * b }, // elbow condyles
    { y: 0.34, rx: 0.09 * b, rz: 0.09 * b },
  ];
  const armMesh = new THREE.Mesh(createLoftedGeometry(skinRings, 22), skinMat);
  armMesh.castShadow = true;
  armMesh.receiveShadow = true;
  group.add(armMesh);

  // Fitted athletic compression sleeve over upper deltoid (omitted for tankTop / sleevelessHoodie!)
  if (sleeveMat) {
    const sleeveRings: LoftRing[] = [
      { y: -0.35, rx: 0.134 * b, rz: 0.13 * b },
      { y: -0.24, rx: 0.146 * b, rz: 0.14 * b },
      { y: -0.14, rx: 0.138 * b, rz: 0.136 * b },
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
export function createProForearm(skinMat: THREE.Material, armBulk = 1.0): THREE.Group {
  const group = new THREE.Group();
  const b = armBulk;
  const rings: LoftRing[] = [
    { y: -0.31, rx: 0.092 * b, rz: 0.09 * b }, // elbow blend
    { y: -0.2, rx: 0.114 * b, rz: 0.106 * b, xOff: 0.008 * b, zOff: 0.01 * b }, // brachioradialis peak
    { y: -0.06, rx: 0.104 * b, rz: 0.096 * b, xOff: 0.004 * b, zOff: 0.006 * b }, // mid forearm
    { y: 0.12, rx: 0.084 * b, rz: 0.076 * b }, // lower tendon taper
    { y: 0.25, rx: 0.07 * b, rz: 0.058 * b }, // wrist oval
    { y: 0.31, rx: 0.064 * b, rz: 0.052 * b },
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
  leftLid: THREE.Mesh;
  rightLid: THREE.Mesh;
  mouthGroup: THREE.Group;
  teethMesh: THREE.Mesh;
  rightShoulderSocket: THREE.Object3D;
  leftShoulderSocket: THREE.Object3D;
  profile: BuildProfile;
}

/**
 * Builds a continuous, parametric 3D pro arm wrestler torso, head, hair, beard & outfit
 * using lofted BufferGeometry — from lean speedsters & tall Devon-style levers to Georgian Hulks!
 */
export function createProFighterBody(
  skinMat: THREE.MeshPhysicalMaterial,
  shirtMat: THREE.MeshStandardMaterial,
  rawAppearance?: FighterAppearance
): ProFighterRig {
  const appearance = resolveAppearance(rawAppearance);
  const profile = BUILD_PROFILES[appearance.build];
  const w = profile.torsoWidth;
  const d = profile.torsoDepth;
  const h = profile.heightScale;
  const nk = profile.neckScale;

  const root = new THREE.Group();
  const torsoGroup = new THREE.Group();
  root.add(torsoGroup);

  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(appearance.hairColor),
    roughness: 0.86,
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
  const teethMat = new THREE.MeshStandardMaterial({
    color: 0xf5f3ea,
    roughness: 0.25,
  });

  // 1. Continuous Lofted V-Taper Torso scaled by BuildProfile
  const isTank = appearance.outfit === 'tankTop';
  const isHoodie = appearance.outfit === 'sleevelessHoodie';
  const torsoRings: LoftRing[] = [
    { y: -0.36 * h, rx: 0.25 * w, rz: 0.18 * d }, // waist
    { y: -0.14 * h, rx: 0.275 * w, rz: 0.195 * d }, // obliques
    { y: 0.12 * h, rx: 0.34 * w, rz: 0.22 * d, pecFactor: 0.025 * d }, // lats
    {
      y: 0.34 * h,
      rx: 0.39 * w,
      rz: 0.24 * d,
      pecFactor: 0.06 * d,
      shoulderFlare: (isTank ? 0.02 : 0.055) * w,
    }, // sculpted pecs
    {
      y: 0.48 * h,
      rx: (isTank ? 0.31 : 0.36) * w,
      rz: 0.22 * d,
      pecFactor: 0.03 * d,
      shoulderFlare: (isTank ? 0.03 : 0.09) * w,
    }, // deltoid yoke
    { y: 0.58 * h, rx: 0.24 * w, rz: 0.175 * d }, // sloping traps
    { y: 0.64 * h, rx: 0.145 * nk, rz: 0.135 * nk }, // crewneck collar
  ];
  const chestMesh = new THREE.Mesh(createLoftedGeometry(torsoRings, 32), shirtMat);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torsoGroup.add(chestMesh);

  // Tank-top bare upper traps/shoulder caps
  if (isTank) {
    [-1, 1].forEach((side) => {
      const bareDelt = new THREE.Mesh(
        new THREE.SphereGeometry(0.135 * profile.armBulk, 14, 12),
        skinMat
      );
      bareDelt.position.set(side * 0.34 * w, 0.45 * h, 0.01);
      bareDelt.scale.set(0.95, 1.05, 0.92);
      bareDelt.castShadow = true;
      torsoGroup.add(bareDelt);
    });
  }

  // Sleeveless Hoodie draped hood collar behind traps (Devon Larratt style)
  if (isHoodie) {
    const hoodRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.165 * nk, 0.058 * Math.min(1.2, nk), 12, 24),
      shirtMat
    );
    hoodRing.rotation.x = Math.PI * 0.44;
    hoodRing.position.set(0, 0.64 * h, -0.055 * d);
    hoodRing.scale.set(1.18, 1.05, 0.95);
    hoodRing.castShadow = true;
    torsoGroup.add(hoodRing);
  }

  // 2. Sculpted Muscular Neck & Upper Traps (thick bull-neck for Hulk/Stocky!)
  const neckRings: LoftRing[] = [
    { y: 0.59 * h, rx: 0.148 * nk, rz: 0.136 * nk, zOff: 0.008 },
    { y: 0.69 * h, rx: 0.116 * nk, rz: 0.112 * nk, zOff: 0.014 },
    { y: 0.8 * h, rx: 0.104 * nk, rz: 0.104 * nk, zOff: 0.018 },
  ];
  const neckMesh = new THREE.Mesh(createLoftedGeometry(neckRings, 20), skinMat);
  neckMesh.castShadow = true;
  torsoGroup.add(neckMesh);

  // 3. Sculpted Lofted Head & Strong Jawline
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.94 * h, 0.025);
  headGroup.scale.setScalar(profile.headScale);
  torsoGroup.add(headGroup);

  const jawWidth = appearance.build === 'hulk' ? 1.12 : appearance.build === 'lean' ? 0.92 : 1.0;
  const headRings: LoftRing[] = [
    { y: -0.165, rx: 0.052 * jawWidth, rz: 0.058, zOff: 0.052 }, // chin tip
    { y: -0.13, rx: 0.1 * jawWidth, rz: 0.108, zOff: 0.036 }, // jawline
    { y: -0.06, rx: 0.134 * jawWidth, rz: 0.144, zOff: 0.018 }, // cheeks / mouth
    { y: 0.01, rx: 0.144, rz: 0.156, zOff: 0.006 }, // cheekbones / eyes
    { y: 0.075, rx: 0.146, rz: 0.162, zOff: 0.002 }, // forehead / temples
    { y: 0.145, rx: 0.132, rz: 0.148, zOff: -0.004 }, // upper cranium
    { y: 0.19, rx: 0.078, rz: 0.09, zOff: -0.008 }, // crown
  ];
  const headSkinMat =
    appearance.beardStyle === 'stubble'
      ? skinMat.clone()
      : skinMat;
  if (appearance.beardStyle === 'stubble') {
    headSkinMat.map = createFaceDetailTexture('#' + skinMat.color.getHexString());
    headSkinMat.needsUpdate = true;
  }
  const headMesh = new THREE.Mesh(createLoftedGeometry(headRings, 26), headSkinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // 4. Parametric Hairstyles
  if (appearance.hairStyle === 'shortFade') {
    const hairRings: LoftRing[] = [
      { y: 0.068, rx: 0.15, rz: 0.164, zOff: -0.006 },
      { y: 0.128, rx: 0.144, rz: 0.16, zOff: -0.006 },
      { y: 0.176, rx: 0.114, rz: 0.128, zOff: -0.008 },
      { y: 0.202, rx: 0.058, rz: 0.068, zOff: -0.008 },
    ];
    const hairMesh = new THREE.Mesh(createLoftedGeometry(hairRings, 24), hairMat);
    hairMesh.castShadow = true;
    headGroup.add(hairMesh);
  } else if (appearance.hairStyle === 'buzz') {
    const hairRings: LoftRing[] = [
      { y: 0.078, rx: 0.148, rz: 0.163, zOff: -0.006 },
      { y: 0.142, rx: 0.136, rz: 0.152, zOff: -0.006 },
      { y: 0.192, rx: 0.082, rz: 0.094, zOff: -0.008 },
    ];
    const hairMesh = new THREE.Mesh(createLoftedGeometry(hairRings, 24), hairMat);
    headGroup.add(hairMesh);
  } else if (appearance.hairStyle === 'longShaggy') {
    const capRings: LoftRing[] = [
      { y: 0.04, rx: 0.158, rz: 0.172, zOff: -0.012 },
      { y: 0.125, rx: 0.155, rz: 0.17, zOff: -0.01 },
      { y: 0.188, rx: 0.12, rz: 0.136, zOff: -0.01 },
      { y: 0.215, rx: 0.055, rz: 0.065, zOff: -0.01 },
    ];
    const cap = new THREE.Mesh(createLoftedGeometry(capRings, 24), hairMat);
    cap.castShadow = true;
    headGroup.add(cap);
    // Shaggy back & side locks (Devon Larratt vibe)
    const backLocks = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.165, 0.24, 16, 1, false, Math.PI * 0.72, Math.PI * 1.56),
      hairMat
    );
    backLocks.position.set(0, -0.03, -0.032);
    backLocks.castShadow = true;
    headGroup.add(backLocks);
  } else if (appearance.hairStyle === 'mohawk') {
    const mohawk = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.11, 0.25), hairMat);
    mohawk.position.set(0, 0.195, -0.01);
    mohawk.rotation.x = -0.12;
    mohawk.castShadow = true;
    headGroup.add(mohawk);
  }

  // 5. Parametric Beards
  if (appearance.beardStyle === 'goatee') {
    const chinBeard = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), hairMat);
    chinBeard.position.set(0, -0.135, 0.122);
    chinBeard.scale.set(1.1, 1.0, 0.72);
    headGroup.add(chinBeard);
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.062, 6, 8), hairMat);
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, -0.068, 0.155);
    headGroup.add(stache);
  } else if (
    appearance.beardStyle === 'fullBeard' ||
    appearance.beardStyle === 'heavyHulkBeard'
  ) {
    const hulkB = appearance.beardStyle === 'heavyHulkBeard' ? 1.24 : 1.0;
    const beardRings: LoftRing[] = [
      { y: -0.205 * hulkB, rx: 0.052 * hulkB, rz: 0.05 * hulkB, zOff: 0.075 },
      { y: -0.155, rx: 0.105 * hulkB, rz: 0.095 * hulkB, zOff: 0.06 },
      { y: -0.095, rx: 0.138 * hulkB, rz: 0.125 * hulkB, zOff: 0.042 },
      { y: -0.038, rx: 0.146 * jawWidth, rz: 0.135, zOff: 0.025 },
    ];
    const beardMesh = new THREE.Mesh(createLoftedGeometry(beardRings, 20), hairMat);
    beardMesh.castShadow = true;
    headGroup.add(beardMesh);

    const stache = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.015 * hulkB, 0.075 * hulkB, 6, 8),
      hairMat
    );
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, -0.066, 0.158);
    headGroup.add(stache);
  }

  // 6. Sculpted Brow Ridge & Expressive Eyebrows
  const brows: THREE.Mesh[] = [];
  const browThick = appearance.build === 'hulk' ? 0.016 : 0.012;
  [-0.052, 0.052].forEach((bx) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.06, browThick, 0.018), hairMat);
    brow.position.set(bx, 0.052, 0.156);
    brow.rotation.z = bx > 0 ? 0.14 : -0.14;
    headGroup.add(brow);
    brows.push(brow);
  });

  // 7. Realistic Eyes + Animated Upper Eyelids
  const lids: THREE.Mesh[] = [];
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
    lids.push(lid);
  });

  // 8. Sculpted Nose Bridge & Tip
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.052, 8, 10), skinMat);
  nose.position.set(0, -0.004, 0.162);
  nose.rotation.x = -0.22;
  headGroup.add(nose);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), skinMat);
  noseTip.position.set(0, -0.034, 0.172);
  noseTip.scale.set(1.15, 0.8, 0.88);
  headGroup.add(noseTip);

  // 9. Expressive Mouth Group (Lips + Gritted Teeth revealed under high strain!)
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.09, 0.146);
  headGroup.add(mouthGroup);

  const lips = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.054, 6, 10), lipMat);
  lips.rotation.z = Math.PI / 2;
  mouthGroup.add(lips);

  const teethMesh = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.014), teethMat);
  teethMesh.position.set(0, 0, 0.004);
  teethMesh.scale.y = 0.01; // closed by default; opens into gritted-teeth grimace under strain!
  mouthGroup.add(teethMesh);

  // 10. Ears
  [-0.145, 0.145].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), skinMat);
    ear.position.set(ex, 0.0, -0.005);
    ear.scale.set(0.42, 1.25, 0.82);
    headGroup.add(ear);
  });

  // 11. Shoulder Sockets tucked snugly inside the scaled deltoid yoke
  const rightShoulderSocket = new THREE.Object3D();
  rightShoulderSocket.position.set(-0.37 * w, 0.43 * h, 0.01);
  torsoGroup.add(rightShoulderSocket);

  const leftShoulderSocket = new THREE.Object3D();
  leftShoulderSocket.position.set(0.37 * w, 0.43 * h, 0.01);
  torsoGroup.add(leftShoulderSocket);

  return {
    root,
    torsoGroup,
    chestMesh,
    headGroup,
    rightBrow: brows[0],
    leftBrow: brows[1],
    rightLid: lids[0],
    leftLid: lids[1],
    mouthGroup,
    teethMesh,
    rightShoulderSocket,
    leftShoulderSocket,
    profile,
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
