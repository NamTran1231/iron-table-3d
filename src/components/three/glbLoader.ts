import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface LoadedGLBModel {
  scene: THREE.Group;
  rightHandBone?: THREE.Object3D;
  headBone?: THREE.Object3D;
}

const loader = new GLTFLoader();

/**
 * Attempts to load a rigged .glb model from /models/<filename> and upgrades
 * its meshes to realistic MeshPhysicalMaterial skin sheen + shadows.
 * Returns null cleanly if no custom .glb file is placed in public/models/.
 */
export async function tryLoadRiggedGLB(
  url: string
): Promise<LoadedGLBModel | null> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return null;

    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;
    let rightHandBone: THREE.Object3D | undefined;
    let headBone: THREE.Object3D | undefined;

    root.traverse((obj) => {
      const name = obj.name.toLowerCase();
      if (!rightHandBone && name.includes('right') && name.includes('hand')) {
        rightHandBone = obj;
      }
      if (!headBone && name.includes('head')) {
        headBone = obj;
      }

      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const oldMat = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (oldMat && oldMat.isMeshStandardMaterial) {
          mesh.material = new THREE.MeshPhysicalMaterial({
            map: oldMat.map ?? null,
            normalMap: oldMat.normalMap ?? null,
            roughnessMap: oldMat.roughnessMap ?? null,
            color: oldMat.color ?? new THREE.Color(0xd9a47e),
            roughness: 0.52,
            metalness: 0.02,
            sheen: 0.45,
            sheenRoughness: 0.5,
            sheenColor: new THREE.Color(0xffcfa8),
            clearcoat: 0.08,
            clearcoatRoughness: 0.45,
          });
        }
      }
    });

    return { scene: root, rightHandBone, headBone };
  } catch {
    return null;
  }
}
