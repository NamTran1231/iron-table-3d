import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface HumanoidBoneMap {
  hips?: THREE.Object3D;
  spine?: THREE.Object3D;
  spine2?: THREE.Object3D;
  neck?: THREE.Object3D;
  head?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  rightForeArm?: THREE.Object3D;
  rightHand?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  leftForeArm?: THREE.Object3D;
  leftHand?: THREE.Object3D;
  rightFingers: THREE.Object3D[];
}

export interface RiggedFighterInstance {
  root: THREE.Group;
  model: THREE.Group;
  bones: HumanoidBoneMap;
  restQuats: Map<THREE.Object3D, THREE.Quaternion>;
  materials: THREE.MeshPhysicalMaterial[];
}

const loader = new GLTFLoader();

function normalizeBoneName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^mixamorig[:_]?/, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Loads any Mixamo / Ready Player Me / Blender rigged humanoid .glb,
 * auto-normalizes height to ~1.84m, auto-orients facing +Z (toward P1),
 * upgrades materials to realistic PBR sheen, and returns the bone controller.
 */
export async function loadRiggedFighter(
  url: string
): Promise<RiggedFighterInstance | null> {
  try {
    const gltf = await loader.loadAsync(url);
    const model = gltf.scene;
    const root = new THREE.Group();
    const materials: THREE.MeshPhysicalMaterial[] = [];

    const bones: HumanoidBoneMap = { rightFingers: [] };
    const restQuats = new Map<THREE.Object3D, THREE.Quaternion>();

    model.traverse((obj) => {
      const n = normalizeBoneName(obj.name);
      if (!bones.hips && (n === 'hips' || n === 'skeletontorsojoint1'))
        bones.hips = obj;
      else if (!bones.spine && (n === 'spine' || n === 'skeletontorsojoint2'))
        bones.spine = obj;
      else if (
        !bones.spine2 &&
        (n === 'spine2' || n === 'spine1' || n === 'chest' || n === 'torsojoint3')
      )
        bones.spine2 = obj;
      else if (!bones.neck && (n === 'neck' || n === 'skeletonneckjoint1'))
        bones.neck = obj;
      else if (!bones.head && (n === 'head' || n === 'skeletonneckjoint2'))
        bones.head = obj;
      else if (
        !bones.rightArm &&
        (n === 'rightarm' || n === 'upperarmr' || n === 'skeletonarmjointr')
      )
        bones.rightArm = obj;
      else if (
        !bones.rightForeArm &&
        (n === 'rightforearm' || n === 'forearmr' || n === 'skeletonarmjointr2')
      )
        bones.rightForeArm = obj;
      else if (
        !bones.rightHand &&
        (n === 'righthand' || n === 'handr' || n === 'skeletonarmjointr3')
      )
        bones.rightHand = obj;
      else if (
        !bones.leftArm &&
        (n === 'leftarm' || n === 'upperarml' || n === 'skeletonarmjointl4')
      )
        bones.leftArm = obj;
      else if (
        !bones.leftForeArm &&
        (n === 'leftforearm' || n === 'forearml' || n === 'skeletonarmjointl3')
      )
        bones.leftForeArm = obj;
      else if (
        !bones.leftHand &&
        (n === 'lefthand' || n === 'handl' || n === 'skeletonarmjointl2')
      )
        bones.leftHand = obj;
      else if (
        n.startsWith('righthand') &&
        (n.includes('index') ||
          n.includes('middle') ||
          n.includes('ring') ||
          n.includes('pinky')) &&
        !n.endsWith('4')
      ) {
        bones.rightFingers.push(obj);
      }

      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;

        const old = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (old && old.isMeshStandardMaterial) {
          const phys = new THREE.MeshPhysicalMaterial({
            map: old.map ?? null,
            normalMap: old.normalMap ?? null,
            roughnessMap: old.roughnessMap ?? null,
            metalnessMap: old.metalnessMap ?? null,
            color: old.color ? old.color.clone() : new THREE.Color(0xffffff),
            roughness: old.roughness ?? 0.55,
            metalness: Math.min(0.25, old.metalness ?? 0.05),
            sheen: 0.35,
            sheenRoughness: 0.55,
            sheenColor: new THREE.Color(0xffd7ba),
            clearcoat: 0.08,
            clearcoatRoughness: 0.4,
          });
          mesh.material = phys;
          materials.push(phys);
        }
      }
    });

    // Normalize scale to ~1.84m human height with feet at y = 0
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const height = Math.max(0.2, size.y);
    const scale = 1.84 / height;
    model.scale.setScalar(scale);

    model.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    model.position.set(-center.x, -scaledBox.min.y, -center.z);
    root.add(model);

    // Auto-orient facing +Z (when facing +Z, LeftArm is at +X and RightArm is at -X)
    root.updateMatrixWorld(true);
    if (bones.leftArm && bones.rightArm) {
      const lPos = new THREE.Vector3();
      const rPos = new THREE.Vector3();
      bones.leftArm.getWorldPosition(lPos);
      bones.rightArm.getWorldPosition(rPos);
      if (lPos.x < rPos.x) {
        model.rotation.y += Math.PI;
        root.updateMatrixWorld(true);
      }
    }

    // Record bind-pose rest quaternions for all tracked bones
    const allTracked = [
      bones.hips,
      bones.spine,
      bones.spine2,
      bones.neck,
      bones.head,
      bones.rightArm,
      bones.rightForeArm,
      bones.rightHand,
      bones.leftArm,
      bones.leftForeArm,
      bones.leftHand,
      ...bones.rightFingers,
    ];
    allTracked.forEach((b) => {
      if (b) restQuats.set(b, b.quaternion.clone());
    });

    return { root, model, bones, restQuats, materials };
  } catch {
    return null;
  }
}

const _bonePos = new THREE.Vector3();
const _childPos = new THREE.Vector3();
const _curDir = new THREE.Vector3();
const _desDir = new THREE.Vector3();
const _deltaQ = new THREE.Quaternion();
const _parentWorldQ = new THREE.Quaternion();
const _boneWorldQ = new THREE.Quaternion();

/**
 * Rotates `bone` in world space so its segment toward `childBone` points cleanly at `targetWorldPos`.
 */
function aimBoneWorld(
  bone: THREE.Object3D,
  childBone: THREE.Object3D,
  targetWorldPos: THREE.Vector3
) {
  bone.updateWorldMatrix(true, false);
  childBone.updateWorldMatrix(true, false);

  bone.getWorldPosition(_bonePos);
  childBone.getWorldPosition(_childPos);

  _curDir.subVectors(_childPos, _bonePos);
  _desDir.subVectors(targetWorldPos, _bonePos);
  if (_curDir.lengthSq() < 1e-6 || _desDir.lengthSq() < 1e-6) return;

  _curDir.normalize();
  _desDir.normalize();
  _deltaQ.setFromUnitVectors(_curDir, _desDir);

  bone.getWorldQuaternion(_boneWorldQ);
  _boneWorldQ.premultiply(_deltaQ);

  if (bone.parent) {
    bone.parent.getWorldQuaternion(_parentWorldQ);
    bone.quaternion.copy(_parentWorldQ.invert()).multiply(_boneWorldQ);
  } else {
    bone.quaternion.copy(_boneWorldQ);
  }
  bone.updateMatrixWorld(true);
}

export interface FighterPoseInputs {
  elbowPos: THREE.Vector3;
  wristTarget: THREE.Vector3;
  pegPos: THREE.Vector3;
  handX: number;
  angleRad: number;
  shoulderOffset: number;
  elbowDrop: number;
  breathWave: number;
  breathAmp: number;
  recoil: number;
  exertion: number; // 0..1
  gripAmount: number; // 0.3..1.3
  surging: boolean;
}

/**
 * Drives the rigged humanoid .glb skeleton live every frame from arm-wrestling physics!
 */
export function updateRiggedFighterPose(
  fighter: RiggedFighterInstance,
  inp: FighterPoseInputs
) {
  const { bones, restQuats } = fighter;

  // Reset tracked bones to rest before applying procedural delta + world aim
  restQuats.forEach((q, b) => b.quaternion.copy(q));

  // Position whole fighter across the table (-Z facing +Z), dipping on King's Move & leaning on Press
  fighter.root.position.set(
    0.04 + inp.handX * 0.22 - inp.shoulderOffset * 0.2,
    -inp.elbowDrop * 0.42 + Math.min(0, inp.recoil) * 0.16,
    -1.08 + inp.shoulderOffset * 0.26 + inp.recoil * 0.32
  );

  // Spine lean + breathing + recoil
  if (bones.spine) {
    const leanX = 0.12 + inp.shoulderOffset * 0.35 + inp.recoil * 0.4;
    const twistY = -inp.handX * 0.24;
    const rollZ = -inp.angleRad * 0.1;
    bones.spine.quaternion.multiply(
      new THREE.Quaternion().setFromEuler(new THREE.Euler(leanX, twistY, rollZ))
    );
  }
  if (bones.spine2) {
    const breathScale = 1 + inp.breathWave * inp.breathAmp * 1.4;
    bones.spine2.scale.set(breathScale, 1, breathScale);
  }

  // Head tracks the interlocked hands + dips on Pin recoil
  if (bones.head) {
    const headPitch = 0.14 - inp.elbowDrop * 0.2 - inp.recoil * 0.35 + inp.exertion * 0.08;
    const headYaw = inp.handX * 0.28;
    bones.head.quaternion.multiply(
      new THREE.Quaternion().setFromEuler(new THREE.Euler(headPitch, headYaw, 0))
    );
  }

  fighter.root.updateMatrixWorld(true);

  // Right Pulling Arm -> Elbow Pad -> Wrist at Interlocked Hands!
  if (bones.rightArm && bones.rightForeArm) {
    aimBoneWorld(bones.rightArm, bones.rightForeArm, inp.elbowPos);
    if (bones.rightHand) {
      aimBoneWorld(bones.rightForeArm, bones.rightHand, inp.wristTarget);
    }
  }

  // Left Arm -> Grips Back-Right Steel Peg!
  if (bones.leftArm && bones.leftForeArm) {
    const leftElbowHint = new THREE.Vector3(0.88, 1.15, -0.82);
    aimBoneWorld(bones.leftArm, bones.leftForeArm, leftElbowHint);
    if (bones.leftHand) {
      aimBoneWorld(bones.leftForeArm, bones.leftHand, inp.pegPos);
    }
  }

  // Curl right-hand fingers based on grip intensity
  const curl = Math.max(0.2, Math.min(1.25, inp.gripAmount)) * 0.65;
  const fingerQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -curl));
  bones.rightFingers.forEach((fb) => {
    fb.quaternion.multiply(fingerQ);
  });

  // Dynamic sweat clearcoat & subtle surge glow
  fighter.materials.forEach((mat) => {
    mat.clearcoat = 0.08 + inp.exertion * 0.42;
    mat.emissive.setHex(inp.surging ? 0xef4444 : 0x3b0a0a);
    mat.emissiveIntensity = inp.surging ? 0.22 : inp.exertion * 0.08;
  });
}
