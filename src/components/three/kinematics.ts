import * as THREE from 'three';

/**
 * 2nd-order Spring-Damper scalar for natural momentum, anticipation, and overshoot.
 */
export class SpringValue {
  public value: number;
  public velocity = 0;
  public stiffness: number;
  public damping: number;

  constructor(initial = 0, stiffness = 120, damping = 16) {
    this.value = initial;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  public step(target: number, dt: number): number {
    const clampedDt = Math.min(dt, 0.04);
    const force = (target - this.value) * this.stiffness;
    const damp = -this.velocity * this.damping;
    this.velocity += (force + damp) * clampedDt;
    this.value += this.velocity * clampedDt;
    return this.value;
  }

  public impulse(deltaVel: number) {
    this.velocity += deltaVel;
  }
}

/**
 * 2nd-order Spring-Damper 3D vector.
 */
export class SpringVec3 {
  public x: SpringValue;
  public y: SpringValue;
  public z: SpringValue;

  constructor(initial: THREE.Vector3, stiffness = 90, damping = 15) {
    this.x = new SpringValue(initial.x, stiffness, damping);
    this.y = new SpringValue(initial.y, stiffness, damping);
    this.z = new SpringValue(initial.z, stiffness, damping);
  }

  public step(target: THREE.Vector3, dt: number, out: THREE.Vector3): THREE.Vector3 {
    out.set(
      this.x.step(target.x, dt),
      this.y.step(target.y, dt),
      this.z.step(target.z, dt)
    );
    return out;
  }
}

/**
 * Analytical 2-Bone Inverse Kinematics solver (Law of Cosines).
 * Computes the exact elbow position between `root` (shoulder) and `target` (wrist)
 * while keeping upperArm (`lenA`) and forearm (`lenB`) lengths anatomically locked.
 */
export function solveTwoBoneIK(
  root: THREE.Vector3,
  target: THREE.Vector3,
  poleHint: THREE.Vector3,
  lenA: number,
  lenB: number
): THREE.Vector3 {
  const toTarget = new THREE.Vector3().subVectors(target, root);
  const rawDist = toTarget.length();
  const maxReach = (lenA + lenB) * 0.992;
  const minReach = Math.abs(lenA - lenB) + 0.04;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist));

  const forward =
    rawDist > 0.0001
      ? toTarget.clone().divideScalar(rawDist)
      : new THREE.Vector3(0, -1, 0);

  // Law of cosines for angle at shoulder
  const cosAngle =
    (lenA * lenA + dist * dist - lenB * lenB) / (2 * lenA * dist);
  const clampedCos = Math.max(-1, Math.min(1, cosAngle));
  const angle = Math.acos(clampedCos);

  // Orthonormal bend direction guided by poleHint
  const toPole = new THREE.Vector3().subVectors(poleHint, root);
  const proj = forward.clone().multiplyScalar(toPole.dot(forward));
  const bendDir = toPole.sub(proj);
  if (bendDir.lengthSq() < 0.00001) {
    bendDir.set(0, -1, 0);
  } else {
    bendDir.normalize();
  }

  const along = forward.multiplyScalar(Math.cos(angle) * lenA);
  const out = bendDir.multiplyScalar(Math.sin(angle) * lenA);
  return root.clone().add(along).add(out);
}

/**
 * Multi-frequency organic isometric muscle tremor (feels like real human strain).
 */
export function isometricTremor(time: number, intensity: number): number {
  if (intensity <= 0.001) return 0;
  const wave =
    Math.sin(time * 37.3) * 0.5 +
    Math.sin(time * 61.7 + 1.3) * 0.32 +
    Math.sin(time * 93.1 + 2.7) * 0.18;
  return wave * intensity;
}
