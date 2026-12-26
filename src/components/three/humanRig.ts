import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const handGltfLoader = new GLTFLoader();
const handTemplateCache: Partial<Record<'right' | 'left', Promise<THREE.Group | null>>> = {};

function loadHandTemplate(side: 'right' | 'left'): Promise<THREE.Group | null> {
  if (!handTemplateCache[side]) {
    handTemplateCache[side] = handGltfLoader
      .loadAsync(`/models/hand/${side}.glb`)
      .then((gltf) => gltf.scene)
      .catch(() => null);
  }
  return handTemplateCache[side]!;
}

let cachedSkinBump: THREE.CanvasTexture | null = null;
let cachedFabricBump: THREE.CanvasTexture | null = null;

function getSkinBumpTexture(): THREE.CanvasTexture {
  if (cachedSkinBump) return cachedSkinBump;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Fine skin pores & micro-grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 112 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Subtle vertical muscle/tendon striations & forearm veins
  ctx.strokeStyle = 'rgba(175, 175, 175, 0.25)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    const startX = 20 + i * 36;
    ctx.moveTo(startX, 0);
    ctx.bezierCurveTo(
      startX + 12,
      85,
      startX - 10,
      170,
      startX + 4,
      256
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  cachedSkinBump = tex;
  return tex;
}

function getFabricBumpTexture(): THREE.CanvasTexture {
  if (cachedFabricBump) return cachedFabricBump;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#929292';
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      if ((x + y) % 8 === 0) ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  cachedFabricBump = tex;
  return tex;
}

export function createSkinMaterial(hexColor: string): THREE.MeshPhysicalMaterial {
  const base = new THREE.Color(hexColor);
  const sheen = base.clone().offsetHSL(-0.01, 0.12, 0.14);
  return new THREE.MeshPhysicalMaterial({
    color: base,
    roughness: 0.56,
    metalness: 0.02,
    bumpMap: getSkinBumpTexture(),
    bumpScale: 0.008,
    sheen: 0.45,
    sheenRoughness: 0.65,
    sheenColor: sheen,
    clearcoat: 0.08, // subtle arena sweat specular
    clearcoatRoughness: 0.45,
  });
}

export function createFabricMaterial(hexColor: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexColor),
    roughness: 0.78,
    metalness: 0.05,
    bumpMap: getFabricBumpTexture(),
    bumpScale: 0.012,
  });
}

export interface FingerChain {
  root: THREE.Group;
  pip: THREE.Group;
  dip: THREE.Group;
}

export interface WebXRFingerRest {
  bones: THREE.Object3D[];
  restPos: THREE.Vector3[];
  restQuat: THREE.Quaternion[];
  segVecs: THREE.Vector3[];
}

export interface WebXRHandController {
  side: 'right' | 'left';
  fingerChains: WebXRFingerRest[];
  thumbChain: WebXRFingerRest | null;
}

export interface SculptedHandRig {
  group: THREE.Group;
  fingers: FingerChain[];
  thumb: THREE.Group;
  thumbTip: THREE.Group;
  sideSign: number;
  glbController?: WebXRHandController;
  lastGrip?: number;
}

/**
 * Applies smooth Forward-Kinematics (FK) finger curl to the 25-bone WebXR GLB hand.
 */
function poseWebXRHand(ctrl: WebXRHandController, gripAmount: number) {
  const g = Math.max(0.15, Math.min(1.35, gripAmount));
  // For right.glb: palm faces -X, fingers point -Y -> curling around +Z by -angle curls into -X (palm)
  // For left.glb: palm faces +X, fingers point -Y -> curling around +Z by +angle curls into +X (palm)
  const dir = ctrl.side === 'right' ? -1 : 1;
  const curlAxis = new THREE.Vector3(0, 0, 1);

  // 2-stage arm-wrestling clasp curve:
  // Gentle MCP (proximal) bend clears opposing palm thickness; sharp PIP/DIP wraps cleanly around the back!
  ctrl.fingerChains.forEach((chain, fIdx) => {
    const cascade = g * (0.96 + fIdx * 0.035);
    const a1 = dir * cascade * 0.42;
    const a2 = a1 + dir * cascade * 1.12;
    const a3 = a2 + dir * cascade * 0.68;
    const angles = [a1, a2, a3];

    const qStep = new THREE.Quaternion();
    let prevPos = chain.restPos[0].clone();

    // Bone 0 = proximal
    qStep.setFromAxisAngle(curlAxis, angles[0]);
    chain.bones[0].position.copy(prevPos);
    chain.bones[0].quaternion.copy(qStep).multiply(chain.restQuat[0]);

    // Bones 1..3 = intermediate, distal, tip
    for (let i = 1; i < chain.bones.length; i++) {
      const rotAngle = angles[Math.min(i - 1, angles.length - 1)];
      qStep.setFromAxisAngle(curlAxis, rotAngle);
      const rotatedSeg = chain.segVecs[i - 1].clone().applyQuaternion(qStep);
      const nextPos = prevPos.clone().add(rotatedSeg);
      chain.bones[i].position.copy(nextPos);

      const boneAngle = angles[Math.min(i, angles.length - 1)];
      qStep.setFromAxisAngle(curlAxis, boneAngle);
      chain.bones[i].quaternion.copy(qStep).multiply(chain.restQuat[i]);
      prevPos = nextPos;
    }
  });

  // Thumb tight wrap over index/middle knuckles
  if (ctrl.thumbChain && ctrl.thumbChain.bones.length >= 3) {
    const tc = ctrl.thumbChain;
    const thumbAxis = new THREE.Vector3(0, 1, 0);
    const ta1 = dir * g * 0.72;
    const ta2 = ta1 + dir * g * 0.82;
    const q = new THREE.Quaternion();
    let prevPos = tc.restPos[0].clone();

    q.setFromAxisAngle(thumbAxis, ta1);
    tc.bones[0].position.copy(prevPos);
    tc.bones[0].quaternion.copy(q).multiply(tc.restQuat[0]);

    for (let i = 1; i < tc.bones.length; i++) {
      const ang = i === 1 ? ta1 : ta2;
      q.setFromAxisAngle(thumbAxis, ang);
      const seg = tc.segVecs[i - 1].clone().applyQuaternion(q);
      const nextPos = prevPos.clone().add(seg);
      tc.bones[i].position.copy(nextPos);
      tc.bones[i].quaternion.copy(q).multiply(tc.restQuat[i]);
      prevPos = nextPos;
    }
  }
}

/**
 * Smoothly animates all 4 fingers (3 phalanges each) + opposable thumb
 * on either the real sculpted WebXR 25-bone GLB hand or the procedural fallback.
 */
export function setHandGrip(rig: SculptedHandRig, gripAmount: number) {
  rig.lastGrip = gripAmount;
  if (rig.glbController) {
    poseWebXRHand(rig.glbController, gripAmount);
    return;
  }
  const g = Math.max(0.22, Math.min(1.35, gripAmount));
  rig.fingers.forEach((f, idx) => {
    const cascade = g * (0.94 + idx * 0.045);
    f.root.rotation.x = cascade * 0.64;
    f.pip.rotation.x = cascade * 0.88;
    f.dip.rotation.x = cascade * 0.56;
  });
  const s = rig.sideSign;
  rig.thumb.rotation.x = 0.55 + g * 0.26;
  rig.thumbTip.rotation.x = 0.32 + g * 0.28;
  rig.thumbTip.rotation.z = (-0.34 - g * 0.14) * s;
}

/**
 * Builds an anatomical sculpted 3D hand using custom beveled ExtrudeGeometry
 * for the palm/thumb-web, LatheGeometry tapered phalanges with knuckle creases,
 * curved fingernails, and TubeGeometry dorsal extensor tendons/veins.
 * Origin at wrist joint, extending along +Y, palm/curl facing +Z.
 */
export function createRealisticHand(
  skinMat: THREE.Material,
  side: 'right' | 'left' = 'right',
  curlAmount = 0.88
): SculptedHandRig {
  const group = new THREE.Group();
  const s = side === 'right' ? 1 : -1;

  const nailMat = new THREE.MeshPhysicalMaterial({
    color: 0xe9c9bc,
    roughness: 0.22,
    clearcoat: 0.65,
  });

  const creaseMat = new THREE.MeshStandardMaterial({
    color: 0x6b4433,
    roughness: 0.85,
    transparent: true,
    opacity: 0.35,
  });

  // 1. Seamless Wrist Transition + Ulnar Styloid Bone
  const wristPts = [
    new THREE.Vector2(0.068, -0.025),
    new THREE.Vector2(0.064, 0.0),
    new THREE.Vector2(0.066, 0.028),
  ];
  const wrist = new THREE.Mesh(new THREE.LatheGeometry(wristPts, 20), skinMat);
  wrist.scale.set(1.24, 1, 0.72);
  wrist.castShadow = true;
  group.add(wrist);

  const ulnarBone = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), skinMat);
  ulnarBone.position.set(0.068 * s, 0.008, -0.015);
  ulnarBone.scale.set(0.9, 1.1, 0.75);
  group.add(ulnarBone);

  // 2. Sculpted Anatomical Palm (Custom ExtrudeGeometry silhouette + concave palm displacement)
  const palmShape = new THREE.Shape();
  // Silhouette in XY (radial/thumb side = -X*s, ulnar/pinky side = +X*s)
  palmShape.moveTo(-0.056 * s, 0.012);
  palmShape.quadraticCurveTo(-0.078 * s, 0.045, -0.082 * s, 0.092); // thumb web flare
  palmShape.quadraticCurveTo(-0.08 * s, 0.14, -0.068 * s, 0.168);   // index MCP edge
  palmShape.quadraticCurveTo(-0.02 * s, 0.184, 0.025 * s, 0.178);   // middle/ring MCP arch
  palmShape.quadraticCurveTo(0.066 * s, 0.168, 0.074 * s, 0.148);   // pinky MCP drop
  palmShape.quadraticCurveTo(0.076 * s, 0.095, 0.064 * s, 0.038);   // hypothenar edge
  palmShape.quadraticCurveTo(0.058 * s, 0.016, 0.045 * s, 0.012);   // wrist ulnar base
  palmShape.closePath();

  const palmGeo = new THREE.ExtrudeGeometry(palmShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 5,
    curveSegments: 16,
  });
  palmGeo.translate(0, 0, -0.016);

  // Vertex sculpt: concave hollow on palm (+Z), slight convex metacarpal arch on dorsum (-Z)
  const posAttr = palmGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const dx = vx / 0.075;
    const dy = (vy - 0.095) / 0.075;
    const centerWeight = Math.max(0, 1 - (dx * dx + dy * dy));
    if (vz > 0) {
      // Gentle palm hollow
      posAttr.setZ(i, vz - centerWeight * 0.014);
    } else {
      // Convex dorsal arch
      posAttr.setZ(i, vz - centerWeight * 0.008);
    }
  }
  palmGeo.computeVertexNormals();

  const palmMesh = new THREE.Mesh(palmGeo, skinMat);
  palmMesh.castShadow = true;
  palmMesh.receiveShadow = true;
  group.add(palmMesh);

  // Sculpted Thenar (Thumb Muscle Pad) & Hypothenar Pad blended into palm
  const thenarPad = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 14), skinMat);
  thenarPad.position.set(-0.046 * s, 0.072, 0.019);
  thenarPad.scale.set(0.95, 1.38, 0.62);
  thenarPad.rotation.z = 0.22 * s;
  group.add(thenarPad);

  const hypothenarPad = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 12), skinMat);
  hypothenarPad.position.set(0.052 * s, 0.082, 0.016);
  hypothenarPad.scale.set(0.75, 1.65, 0.6);
  group.add(hypothenarPad);

  // Helper: Organic tapered anatomical phalanx via LatheGeometry
  const buildPhalanx = (
    radiusBase: number,
    radiusTip: number,
    length: number,
    isDistal = false
  ) => {
    const pts: THREE.Vector2[] = [];
    if (isDistal) {
      pts.push(
        new THREE.Vector2(radiusBase * 0.92, 0),
        new THREE.Vector2(radiusBase * 1.02, length * 0.14),
        new THREE.Vector2(radiusBase * 0.94, length * 0.45),
        new THREE.Vector2(radiusTip * 0.96, length * 0.78),
        new THREE.Vector2(radiusTip * 0.68, length * 0.94),
        new THREE.Vector2(0.001, length)
      );
    } else {
      pts.push(
        new THREE.Vector2(radiusBase * 0.95, 0),
        new THREE.Vector2(radiusBase * 1.06, length * 0.12), // joint condyle swell
        new THREE.Vector2(radiusBase * 0.91, length * 0.5),  // sleek mid-shaft waist
        new THREE.Vector2(radiusTip * 1.04, length * 0.88),  // distal condyle swell
        new THREE.Vector2(radiusTip * 0.92, length)
      );
    }
    const geo = new THREE.LatheGeometry(pts, 16);
    const mesh = new THREE.Mesh(geo, skinMat);
    mesh.scale.set(1.02, 1, 0.86); // real fingers are slightly wider than thick
    mesh.castShadow = true;
    return mesh;
  };

  // 3. Four Anatomical 3-Phalanx Fingers + Dorsal Extensor Tendons + Curved Nails
  const fingerX = [-0.054, -0.018, 0.019, 0.054];
  const fingerY = [0.168, 0.175, 0.17, 0.156];
  const fingerLens = [0.106, 0.116, 0.108, 0.088];
  const fingerRads = [0.0168, 0.0178, 0.0168, 0.0142];
  const fingers: FingerChain[] = [];

  fingerX.forEach((fx, i) => {
    const r = fingerRads[i];
    const totalL = fingerLens[i];

    // Sculpted Dorsal Extensor Tendon (TubeGeometry from wrist to knuckle)
    const tendonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fx * s * 0.42, 0.025, -0.025),
      new THREE.Vector3(fx * s * 0.74, 0.098, -0.032),
      new THREE.Vector3(fx * s * 0.96, fingerY[i] - 0.008, -0.024),
    ]);
    const tendonMesh = new THREE.Mesh(
      new THREE.TubeGeometry(tendonCurve, 10, 0.0052, 7, false),
      skinMat
    );
    group.add(tendonMesh);

    // Sculpted Knuckle Head (MCP)
    const mcp = new THREE.Mesh(new THREE.SphereGeometry(r * 1.2, 14, 12), skinMat);
    mcp.position.set(fx * s, fingerY[i], -0.005);
    mcp.scale.set(1.08, 0.92, 0.95);
    group.add(mcp);

    // Proximal Phalanx
    const fRoot = new THREE.Group();
    fRoot.position.set(fx * s, fingerY[i] - 0.002, 0);
    fRoot.rotation.x = curlAmount * 0.64;
    fRoot.rotation.z = -fx * s * 0.32;

    const l1 = totalL * 0.44;
    fRoot.add(buildPhalanx(r, r * 0.92, l1, false));

    // Middle Phalanx (PIP)
    const pipGroup = new THREE.Group();
    pipGroup.position.y = l1 - 0.004;
    pipGroup.rotation.x = curlAmount * 0.88;

    const pipJoint = new THREE.Mesh(new THREE.SphereGeometry(r * 0.96, 12, 10), skinMat);
    pipJoint.scale.set(1.02, 0.9, 0.86);
    pipGroup.add(pipJoint);

    // Subtle dorsal knuckle skin crease
    const pipCrease = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.88, 0.0018, 6, 14, Math.PI * 0.7),
      creaseMat
    );
    pipCrease.rotation.x = Math.PI / 2;
    pipCrease.rotation.z = Math.PI * 0.65;
    pipCrease.position.set(0, 0, -0.002);
    pipGroup.add(pipCrease);

    const l2 = totalL * 0.32;
    pipGroup.add(buildPhalanx(r * 0.92, r * 0.84, l2, false));

    // Distal Phalanx (DIP) + Curved Fingernail
    const dipGroup = new THREE.Group();
    dipGroup.position.y = l2 - 0.003;
    dipGroup.rotation.x = curlAmount * 0.56;

    const dipJoint = new THREE.Mesh(new THREE.SphereGeometry(r * 0.86, 10, 10), skinMat);
    dipJoint.scale.set(1.0, 0.88, 0.84);
    dipGroup.add(dipJoint);

    const l3 = totalL * 0.25;
    dipGroup.add(buildPhalanx(r * 0.84, r * 0.76, l3, true));

    // Curved anatomical fingernail flush on dorsal fingertip
    const nailGeo = new THREE.CylinderGeometry(
      r * 0.78,
      r * 0.82,
      l3 * 0.58,
      12,
      1,
      true,
      Math.PI * 0.72,
      Math.PI * 0.56
    );
    const nailMesh = new THREE.Mesh(nailGeo, nailMat);
    nailMesh.position.set(0, l3 * 0.58, -r * 0.06);
    nailMesh.scale.set(1.0, 1, 0.86);
    dipGroup.add(nailMesh);

    pipGroup.add(dipGroup);
    fRoot.add(pipGroup);
    group.add(fRoot);
    fingers.push({ root: fRoot, pip: pipGroup, dip: dipGroup });
  });

  // 4. Seamless Thumb Web + 2-Joint Anatomical Opposable Thumb
  const thumbWeb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), skinMat);
  thumbWeb.position.set(-0.072 * s, 0.108, 0.012);
  thumbWeb.scale.set(0.82, 1.25, 0.72);
  group.add(thumbWeb);

  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(-0.072 * s, 0.102, 0.026);
  thumbGroup.rotation.set(0.76, -0.34 * s, -0.24 * s);

  const thumbL1 = 0.068;
  thumbGroup.add(buildPhalanx(0.021, 0.019, thumbL1, false));

  const thumbTip = new THREE.Group();
  thumbTip.position.y = thumbL1 - 0.004;
  thumbTip.rotation.set(0.54, 0, -0.44 * s);

  const thumbJoint = new THREE.Mesh(new THREE.SphereGeometry(0.0195, 12, 10), skinMat);
  thumbJoint.scale.set(1.04, 0.9, 0.86);
  thumbTip.add(thumbJoint);

  const thumbL2 = 0.056;
  thumbTip.add(buildPhalanx(0.019, 0.0165, thumbL2, true));

  const thumbNailGeo = new THREE.CylinderGeometry(
    0.017,
    0.018,
    thumbL2 * 0.54,
    12,
    1,
    true,
    Math.PI * 0.7,
    Math.PI * 0.6
  );
  const thumbNail = new THREE.Mesh(thumbNailGeo, nailMat);
  thumbNail.position.set(0, thumbL2 * 0.58, -0.002);
  thumbNail.scale.set(1.02, 1, 0.85);
  thumbTip.add(thumbNail);

  thumbGroup.add(thumbTip);
  group.add(thumbGroup);

  // Wrap procedural fallback in a child group so we can swap cleanly once the real GLB loads
  const fallbackGroup = new THREE.Group();
  while (group.children.length > 0) {
    fallbackGroup.add(group.children[0]);
  }
  group.add(fallbackGroup);

  const rig: SculptedHandRig = {
    group,
    fingers,
    thumb: thumbGroup,
    thumbTip,
    sideSign: s,
    lastGrip: curlAmount,
  };

  // Async load the real sculpted 25-bone WebXR GLB hand mesh and swap it in seamlessly!
  loadHandTemplate(side).then((template) => {
    if (!template) return;
    const cloned = SkeletonUtils.clone(template) as THREE.Group;

    // Apply our realistic skin material & shadows to the skinned hand mesh
    cloned.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh || (obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.material = skinMat;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
    });

    // Build FK bone chains for the 4 fingers + thumb
    const buildChain = (names: string[]): WebXRFingerRest | null => {
      const bones = names
        .map((n) => cloned.getObjectByName(n))
        .filter((b): b is THREE.Object3D => !!b);
      if (bones.length < 3) return null;
      const restPos = bones.map((b) => b.position.clone());
      const restQuat = bones.map((b) => b.quaternion.clone());
      const segVecs: THREE.Vector3[] = [];
      for (let i = 1; i < restPos.length; i++) {
        segVecs.push(restPos[i].clone().sub(restPos[i - 1]));
      }
      return { bones, restPos, restQuat, segVecs };
    };

    const fingerPrefixes = [
      'index-finger',
      'middle-finger',
      'ring-finger',
      'pinky-finger',
    ];
    const fingerChains = fingerPrefixes
      .map((p) =>
        buildChain([
          `${p}-phalanx-proximal`,
          `${p}-phalanx-intermediate`,
          `${p}-phalanx-distal`,
          `${p}-tip`,
        ])
      )
      .filter((c): c is WebXRFingerRest => !!c);

    const thumbChain = buildChain([
      'thumb-phalanx-proximal',
      'thumb-phalanx-distal',
      'thumb-tip',
    ]);

    // Normalize orientation so wrist sits at (0,0,0), fingers extend along +Y, palm faces +Z
    const alignGroup = new THREE.Group();
    const scale = 1.48;
    alignGroup.scale.setScalar(scale);

    const wristNode = cloned.getObjectByName('wrist');
    const wx = wristNode ? wristNode.position.x : side === 'right' ? 0.039 : -0.039;
    const wy = wristNode ? wristNode.position.y : 0.056;
    const wz = wristNode ? wristNode.position.z : 0.009;
    cloned.position.set(-wx, -wy, -wz);

    const rotWrapper = new THREE.Group();
    rotWrapper.add(cloned);
    // Right hand: Z=PI flips -Y to +Y, Y=-PI/2 turns palm (+X) to +Z
    // Left hand: Z=PI flips -Y to +Y, Y=+PI/2 turns palm (-X) to +Z
    rotWrapper.rotation.order = 'YXZ';
    rotWrapper.rotation.set(0, side === 'right' ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    alignGroup.add(rotWrapper);

    rig.glbController = { side, fingerChains, thumbChain };
    poseWebXRHand(rig.glbController, rig.lastGrip ?? curlAmount);

    fallbackGroup.visible = false;
    group.add(alignGroup);
  });

  return rig;
}

/**
 * Builds a realistic muscular forearm with brachioradialis, flexor carpi belly,
 * and smooth taper down to the wrist. Oriented along +Y, length ~0.62.
 */
export function createMuscularForearm(skinMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();

  // Main anatomical lathe forearm profile
  const pts = [
    new THREE.Vector2(0.072, -0.31), // elbow end
    new THREE.Vector2(0.115, -0.22), // brachioradialis peak
    new THREE.Vector2(0.112, -0.1),  // upper belly
    new THREE.Vector2(0.092, 0.06),  // mid taper
    new THREE.Vector2(0.076, 0.2),   // lower tendon taper
    new THREE.Vector2(0.068, 0.31),  // wrist
  ];
  const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 22), skinMat);
  lathe.scale.set(1.06, 1, 0.92);
  lathe.castShadow = true;
  group.add(lathe);

  // Subtle brachioradialis muscle ridge
  const ridge = new THREE.Mesh(
    new THREE.SphereGeometry(0.078, 14, 12),
    skinMat
  );
  ridge.position.set(0.032, -0.14, 0.038);
  ridge.scale.set(0.9, 2.0, 0.85);
  group.add(ridge);

  return group;
}

export interface HumanOpponentRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  chestMesh: THREE.Mesh;
  headGroup: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  rightShoulderSocket: THREE.Object3D;
  leftShoulderPos: THREE.Vector3;
  leftUpperArm: THREE.Mesh;
  leftForearm: THREE.Group;
  leftHand: SculptedHandRig;
}

/**
 * Builds an anatomical stylized-realistic 3D human arm-wrestler standing across the table
 * with V-taper torso, collarbones, sculpted head (cheekbones, jaw, eye sockets, eyelids,
 * nose bridge, lips, hair), and left arm gripping the steel peg.
 */
export function createHumanOpponent(
  skinMat: THREE.Material,
  shirtMat: THREE.Material
): HumanOpponentRig {
  const root = new THREE.Group();
  const torsoGroup = new THREE.Group();
  root.add(torsoGroup);

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1a1614,
    roughness: 0.85,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xa66a5c,
    roughness: 0.55,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f6,
    roughness: 0.2,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f2f,
    roughness: 0.15,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x050608,
    roughness: 0.1,
  });
  const collarTrimMat = new THREE.MeshStandardMaterial({
    color: 0x11131a,
    roughness: 0.7,
  });

  // Anatomical V-Taper Torso via LatheGeometry
  const torsoPts = [
    new THREE.Vector2(0.24, -0.34), // waist
    new THREE.Vector2(0.26, -0.1),  // obliques
    new THREE.Vector2(0.34, 0.18),  // lats flare
    new THREE.Vector2(0.39, 0.44),  // upper chest/shoulders
    new THREE.Vector2(0.22, 0.6),   // traps/collar
    new THREE.Vector2(0.13, 0.63),  // neck base
  ];
  const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 24), shirtMat);
  torsoMesh.scale.set(1.22, 1, 0.7);
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  // Defined Chest / Pectorals
  [-0.14, 0.14].forEach((px) => {
    const pec = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), shirtMat);
    pec.position.set(px, 0.36, 0.16);
    pec.scale.set(1.15, 0.78, 0.62);
    torsoGroup.add(pec);
  });

  // Shirt Collar Trim & Visible Upper Chest V-neck skin
  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.018, 10, 24),
    collarTrimMat
  );
  collarRing.rotation.x = Math.PI / 2 + 0.18;
  collarRing.position.set(0, 0.61, 0.03);
  torsoGroup.add(collarRing);

  // Muscular Neck + Sternocleidomastoid cords + Clavicles
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.102, 0.132, 0.22, 18),
    skinMat
  );
  neck.position.set(0, 0.71, 0.015);
  neck.castShadow = true;
  torsoGroup.add(neck);

  [-0.055, 0.055].forEach((nx) => {
    const scm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.022, 0.14, 6, 10),
      skinMat
    );
    scm.position.set(nx, 0.69, 0.065);
    scm.rotation.z = nx > 0 ? 0.28 : -0.28;
    scm.rotation.x = -0.18;
    torsoGroup.add(scm);
  });

  // === SCULPTED ANATOMICAL HEAD ===
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.95, 0.035);
  torsoGroup.add(headGroup);

  // Cranium
  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.178, 24, 20),
    skinMat
  );
  cranium.scale.set(0.9, 1.06, 0.98);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Sculpted Jaw & Chin
  const jaw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.138, 0.092, 0.15, 18),
    skinMat
  );
  jaw.position.set(0, -0.1, 0.032);
  jaw.scale.set(1.02, 1, 0.95);
  jaw.castShadow = true;
  headGroup.add(jaw);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), skinMat);
  chin.position.set(0, -0.165, 0.085);
  chin.scale.set(1.15, 0.78, 0.82);
  headGroup.add(chin);

  // Cheekbones
  [-0.088, 0.088].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), skinMat);
    cheek.position.set(cx, -0.025, 0.125);
    cheek.scale.set(1.0, 0.75, 0.85);
    headGroup.add(cheek);
  });

  // Brow Arch & Eyebrows
  const browBridge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.022, 0.14, 8, 12),
    skinMat
  );
  browBridge.rotation.z = Math.PI / 2;
  browBridge.position.set(0, 0.055, 0.155);
  browBridge.scale.set(1, 1, 0.7);
  headGroup.add(browBridge);

  const brows: THREE.Mesh[] = [];
  [-0.058, 0.058].forEach((bx) => {
    const eyebrow = new THREE.Mesh(
      new THREE.BoxGeometry(0.064, 0.014, 0.018),
      hairMat
    );
    eyebrow.position.set(bx, 0.058, 0.168);
    eyebrow.rotation.z = bx > 0 ? 0.14 : -0.14; // focused competitive scowl
    headGroup.add(eyebrow);
    brows.push(eyebrow);
  });
  const rightBrow = brows[0];
  const leftBrow = brows[1];

  // Realistic Eyes (Sclera + Iris + Pupil + Upper Eyelid)
  [-0.056, 0.056].forEach((ex) => {
    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 14, 12),
      eyeWhiteMat
    );
    sclera.position.set(ex, 0.016, 0.152);
    headGroup.add(sclera);

    const iris = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 12, 10),
      irisMat
    );
    iris.position.set(ex, 0.015, 0.169);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.008, 10, 10),
      pupilMat
    );
    pupil.position.set(ex, 0.015, 0.178);
    headGroup.add(pupil);

    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
      skinMat
    );
    eyelid.position.set(ex, 0.02, 0.152);
    eyelid.rotation.x = -0.25;
    headGroup.add(eyelid);
  });

  // Sculpted Nose Bridge & Tip
  const noseBridge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.016, 0.06, 8, 10),
    skinMat
  );
  noseBridge.position.set(0, -0.005, 0.172);
  noseBridge.rotation.x = -0.24;
  headGroup.add(noseBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), skinMat);
  noseTip.position.set(0, -0.04, 0.184);
  noseTip.scale.set(1.15, 0.82, 0.9);
  headGroup.add(noseTip);

  // Mouth / Gritted Lips
  const upperLip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.01, 0.062, 6, 10),
    lipMat
  );
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, -0.095, 0.156);
  headGroup.add(upperLip);

  const lowerLip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.011, 0.052, 6, 10),
    lipMat
  );
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, -0.11, 0.154);
  headGroup.add(lowerLip);

  // Ears
  [-0.16, 0.16].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), skinMat);
    ear.position.set(ex, -0.005, 0.0);
    ear.scale.set(0.48, 1.25, 0.85);
    headGroup.add(ear);
  });

  // Layered Athletic Short Hair
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.186, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45),
    hairMat
  );
  hairTop.position.set(0, 0.048, -0.012);
  hairTop.scale.set(0.92, 1.04, 1.02);
  headGroup.add(hairTop);

  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.176, 16, 12),
    hairMat
  );
  hairBack.position.set(0, 0.01, -0.032);
  hairBack.scale.set(0.92, 0.92, 0.92);
  headGroup.add(hairBack);

  // Right Shoulder Socket (for the pulling arm)
  const rightShoulderSocket = new THREE.Object3D();
  rightShoulderSocket.position.set(-0.44, 0.44, 0.03);
  torsoGroup.add(rightShoulderSocket);

  // Left Shoulder Deltoid + Left Peg-Holding Arm (added to scene by Arena3D!)
  const leftDeltoid = new THREE.Mesh(
    new THREE.SphereGeometry(0.175, 16, 14),
    shirtMat
  );
  leftDeltoid.position.set(0.44, 0.44, 0.03);
  leftDeltoid.scale.set(1.05, 0.95, 0.95);
  torsoGroup.add(leftDeltoid);

  const leftShoulderPos = new THREE.Vector3(0.44, 0.44, 0.03);
  const leftUpperArm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 0.44, 8, 16),
    skinMat
  );
  leftUpperArm.castShadow = true;

  const leftForearm = createMuscularForearm(skinMat);
  const leftHand = createRealisticHand(skinMat, 'left', 1.05);

  return {
    root,
    torsoGroup,
    chestMesh: torsoMesh,
    headGroup,
    leftBrow,
    rightBrow,
    rightShoulderSocket,
    leftShoulderPos,
    leftUpperArm,
    leftForearm,
    leftHand,
  };
}

/**
 * Aligns an object whose local length is along +Y between world points a and b.
 */
export function alignSegmentBetween(
  mesh: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3
) {
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(mid);
  const dir = new THREE.Vector3().subVectors(b, a);
  if (dir.lengthSq() > 0.00001) {
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.normalize()
    );
  }
}
