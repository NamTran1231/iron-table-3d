import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  alignSegmentBetween,
  createFabricMaterial,
  createRealisticHand,
  createSkinMaterial,
  setHandGrip,
} from './three/humanRig';
import { solveTwoBoneIK, SpringValue } from './three/kinematics';
import { FighterAppearance } from '../types';
import {
  BUILD_PROFILES,
  createProFighterBody,
  createProForearm,
  createProUpperArm,
  resolveAppearance,
} from './three/proModels';

interface GymScene3DProps {
  stationId: string;
  isDrilling: boolean;
  /** 0..1 normalized lift progress driven by rep timing / cursor */
  liftPhase: number;
  repPulse: number;
  skinTone?: string;
  shirtColor?: string;
  appearance?: FighterAppearance;
}

export const GymScene3D: React.FC<GymScene3DProps> = ({
  stationId,
  isDrilling,
  liftPhase,
  repPulse,
  skinTone = '#d9a47e',
  shirtColor = '#1d4ed8',
  appearance,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ stationId, isDrilling, liftPhase, repPulse });
  propsRef.current = { stationId, isDrilling, liftPhase, repPulse };
  const appearanceKey = JSON.stringify({ skinTone, shirtColor, appearance });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0d14);
    scene.fog = new THREE.FogExp2(0x0b0d14, 0.09);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      40
    );
    camera.position.set(1.55, 1.75, 2.55);
    camera.lookAt(0, 0.95, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Studio IBL so iron plates, chrome bar, and skin sheen pop
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.5;

    // Gym Lighting
    scene.add(new THREE.AmbientLight(0x334155, 0.85));
    const keyLight = new THREE.SpotLight(0xfff1dc, 42, 16, Math.PI / 3.5, 0.45, 1.3);
    keyLight.position.set(1.6, 4.8, 2.4);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const accentLight = new THREE.PointLight(0xf59e0b, 12, 8);
    accentLight.position.set(-2.2, 2.0, 1.2);
    scene.add(accentLight);

    // Rubber Gym Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Subtle Grid Lines
    const grid = new THREE.GridHelper(12, 18, 0x262b38, 0x181c26);
    grid.position.y = 0.005;
    scene.add(grid);

    // Shared Materials
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x232730,
      roughness: 0.42,
      metalness: 0.85,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.22,
      metalness: 0.92,
    });
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.7,
    });
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.75,
    });
    const skinMat = createSkinMaterial(skinTone);
    const shirtMat = createFabricMaterial(shirtColor);
    const resolvedApp = resolveAppearance(appearance);
    const buildProf = BUILD_PROFILES[resolvedApp.build];
    const hasSleeve = resolvedApp.outfit === 'compressionTee';

    // === PARAMETRIC GROUNDED ATHLETE LIFTER (Shows your custom Arm Wrestler physique!) ===
    const lifterGroup = new THREE.Group();
    const athleteBody = createProFighterBody(skinMat, shirtMat, resolvedApp);
    athleteBody.root.position.set(1.06, 0.96 + buildProf.yOffset, 0.25);
    athleteBody.root.rotation.y = -Math.PI / 2;
    lifterGroup.add(athleteBody.root);

    const upperArm = createProUpperArm(
      skinMat,
      hasSleeve ? shirtMat : undefined,
      buildProf.armBulk
    );
    const elbow = new THREE.Mesh(
      new THREE.SphereGeometry(0.092 * buildProf.armBulk, 14, 14),
      skinMat
    );
    const forearm = createProForearm(skinMat, buildProf.armBulk);
    const hand = createRealisticHand(skinMat, 'right', 1.12 * buildProf.handScale);
    lifterGroup.add(upperArm, elbow, forearm, hand.group);
    scene.add(lifterGroup);

    // === MACHINE 1: PRONATION BELT + LOADING PIN (with Thumb-Loop Cuff) ===
    const pronationGroup = new THREE.Group();
    const pinShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.5, 12),
      chromeMat
    );
    pinShaft.position.y = 0.25;
    pronationGroup.add(pinShaft);
    [0.08, 0.16, 0.24].forEach((py, idx) => {
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24 - idx * 0.02, 0.24 - idx * 0.02, 0.06, 24),
        ironMat
      );
      plate.position.y = py;
      plate.castShadow = true;
      pronationGroup.add(plate);
    });
    const beltStrap = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.44, 0.012),
      strapMat
    );
    beltStrap.position.y = 0.67;
    pronationGroup.add(beltStrap);
    const beltLoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.062 * buildProf.handScale, 0.014, 10, 22),
      strapMat
    );
    beltLoop.position.y = 0.95;
    beltLoop.rotation.y = Math.PI / 2;
    pronationGroup.add(beltLoop);
    scene.add(pronationGroup);

    // === MACHINE 2: CABLE PULLEY TOWER (Multispinner / Table Drag / Side Pull) ===
    const cableGroup = new THREE.Group();
    const towerPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.14), ironMat);
    towerPost.position.set(-1.15, 1.15, 0);
    towerPost.castShadow = true;
    cableGroup.add(towerPost);

    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.7), ironMat);
    towerBase.position.set(-1.15, 0.04, 0);
    cableGroup.add(towerBase);

    const weightStack = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const brick = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.18), ironMat);
      brick.position.y = 0.18 + i * 0.085;
      brick.castShadow = true;
      weightStack.add(brick);
    }
    weightStack.position.set(-1.15, 0, 0);
    cableGroup.add(weightStack);

    // Arm Wrestling Pulley Table Surface
    const pulleyTable = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.9), padMat);
    pulleyTable.position.set(0.25, 0.86, 0);
    pulleyTable.receiveShadow = true;
    cableGroup.add(pulleyTable);

    const pulleyLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.86, 12), ironMat);
    pulleyLeg.position.set(0.25, 0.43, 0);
    cableGroup.add(pulleyLeg);

    // Fat-Grip Handle + Cable Line (sized to fit cleanly inside curled 25-bone fingers without noclip!)
    const fatHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.45 })
    );
    fatHandle.rotation.z = Math.PI / 2;
    cableGroup.add(fatHandle);

    const cableLine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 1.0, 8),
      chromeMat
    );
    cableGroup.add(cableLine);
    scene.add(cableGroup);

    // === MACHINE 3: KNUCKLE RISER KETTLEBELL ===
    const riserGroup = new THREE.Group();
    const kbBody = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 16), ironMat);
    kbBody.position.y = 0.22;
    kbBody.castShadow = true;
    riserGroup.add(kbBody);

    const kbHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.025, 10, 20, Math.PI),
      ironMat
    );
    kbHandle.position.y = 0.36;
    riserGroup.add(kbHandle);

    const riserStrap = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.56, 0.012),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 })
    );
    riserStrap.position.y = 0.72;
    riserGroup.add(riserStrap);
    scene.add(riserGroup);

    // === MACHINE 4: JM PRESS BARBELL & BENCH ===
    const pressGroup = new THREE.Group();
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.42), padMat);
    bench.position.set(0.2, 0.52, 0);
    pressGroup.add(bench);
    const benchLeg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.36), ironMat);
    benchLeg.position.set(0.2, 0.25, 0);
    pressGroup.add(benchLeg);

    const barbellGroup = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.5, 14), chromeMat);
    bar.rotation.x = Math.PI / 2;
    barbellGroup.add(bar);
    [-0.58, 0.58].forEach((bz) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 20), ironMat);
      p.rotation.x = Math.PI / 2;
      p.position.z = bz;
      p.castShadow = true;
      barbellGroup.add(p);
    });
    pressGroup.add(barbellGroup);
    scene.add(pressGroup);

    // === MACHINE 5: TENDON REHAB & ICE BATH TUB ===
    const rehabGroup = new THREE.Group();
    const tubOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.54, 0.78, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 })
    );
    tubOuter.position.y = 0.39;
    rehabGroup.add(tubOuter);

    const iceWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 24),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.15,
      })
    );
    iceWater.rotation.x = -Math.PI / 2;
    iceWater.position.y = 0.785;
    rehabGroup.add(iceWater);
    scene.add(rehabGroup);

    // Heavy-iron spring kinematics & damped pendulum sway
    const liftSpring = new SpringValue(0, 140, 16);
    const pendulumSpring = new SpringValue(0, 26, 3.2);
    const gripSpring = new SpringValue(0.95, 110, 14);
    let lastRepPulse = propsRef.current.repPulse;
    let peakHoldTimer = 0;
    let lastTs = performance.now();
    let clock = 0;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.04, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      clock += dt;

      const { stationId: stId, isDrilling: drilling, repPulse: pulse } = propsRef.current;

      // Detect rep trigger -> explosive concentric pull + pendulum kick!
      if (pulse !== lastRepPulse) {
        lastRepPulse = pulse;
        peakHoldTimer = 0.28;
        liftSpring.stiffness = 185;
        liftSpring.damping = 15;
        liftSpring.impulse(3.2);
        pendulumSpring.impulse((pulse % 2 === 0 ? 1 : -1) * 2.4);
      }

      let targetLift = 0;
      if (drilling) {
        if (peakHoldTimer > 0) {
          peakHoldTimer -= dt;
          targetLift = 1.0;
        } else {
          // Slow controlled eccentric lower under gravity
          liftSpring.stiffness = 30;
          liftSpring.damping = 11;
          targetLift = 0.06;
        }
      } else {
        // Smooth organic demo breathing lift
        liftSpring.stiffness = 55;
        liftSpring.damping = 12;
        const cycle = (clock * 0.75) % 1;
        // Fast concentric (0..0.32), brief pause (0.32..0.46), slow eccentric (0.46..1.0)
        targetLift =
          cycle < 0.32
            ? Math.sin((cycle / 0.32) * (Math.PI / 2))
            : cycle < 0.46
            ? 1.0
            : Math.cos(((cycle - 0.46) / 0.54) * (Math.PI / 2));
      }

      const motion = Math.max(0, Math.min(1.15, liftSpring.step(targetLift, dt)));
      const swayAngle = pendulumSpring.step(0, dt) * 0.18;
      // Tight closed fist on Pronation Belt & Knuckle Riser; ergonomic wrap on cable handles
      const targetGrip =
        stId === 'pronation-belt' || stId === 'knuckle-riser'
          ? 0.96 + motion * 0.06
          : 0.78 + motion * 0.16;
      setHandGrip(hand, gripSpring.step(targetGrip, dt));

      // Subtle heavy-iron torso lean & grit on concentric lifts
      athleteBody.torsoGroup.rotation.x = -0.04 + motion * 0.09;
      athleteBody.leftBrow.rotation.z = 0.12 + motion * 0.22;
      athleteBody.rightBrow.rotation.z = -0.12 - motion * 0.22;
      athleteBody.teethMesh.scale.y = Math.max(0.01, (motion - 0.55) * 1.4);

      // Toggle visible machine
      pronationGroup.visible = stId === 'pronation-belt';
      riserGroup.visible = stId === 'knuckle-riser';
      cableGroup.visible =
        stId === 'multispinner' || stId === 'cable-drag' || stId === 'side-cable';
      pressGroup.visible = stId === 'jm-press';
      rehabGroup.visible = stId === 'tendon-rehab';
      lifterGroup.visible = stId !== 'tendon-rehab';

      // Position arm & machine per station using 2-Bone IK anchored to torso's exact shoulder socket!
      athleteBody.root.updateMatrixWorld(true);
      const shPos = new THREE.Vector3();
      athleteBody.rightShoulderSocket.getWorldPosition(shPos);
      let poleHint = new THREE.Vector3(0.95, 0.5, -0.15);
      const wrPos = new THREE.Vector3(0.46, 0.96, -0.04);

      if (stId === 'pronation-belt') {
        // Real Devon-style pronation lift: elbow bent ~90° tucked near ribs, forearm rises & twists!
        const liftY = motion * 0.22;
        poleHint = new THREE.Vector3(1.02, 0.42, -0.16);
        wrPos.set(0.46 - motion * 0.04, 0.94 + liftY, -0.04);
        pronationGroup.rotation.z = swayAngle * 0.7;
      } else if (stId === 'knuckle-riser') {
        // Real knuckle-riser lift: elbow bent ~90° at hip, radial deviation lifts knuckles upward!
        const liftY = motion * 0.24;
        poleHint = new THREE.Vector3(1.02, 0.42, -0.16);
        wrPos.set(0.48, 0.96 + liftY, -0.04);
        riserGroup.rotation.z = swayAngle * 0.9;
      } else if (stId === 'multispinner') {
        const pull = motion * 0.26;
        wrPos.set(0.04 + pull, 1.18 + pull * 0.3, 0);
        fatHandle.position.copy(wrPos).add(new THREE.Vector3(-0.08, 0.04, 0));
        weightStack.position.y = motion * 0.42;
        const pulleyAnchor = new THREE.Vector3(-1.05, 1.18, 0);
        alignSegmentBetween(cableLine, pulleyAnchor, fatHandle.position);
        cableLine.scale.y = pulleyAnchor.distanceTo(fatHandle.position);
        hand.group.rotation.set(0.5 + motion * 0.7, -0.3, 1.15);
      } else if (stId === 'cable-drag') {
        const drag = motion * 0.36;
        poleHint = new THREE.Vector3(0.32 + drag * 0.4, 0.65, 0.1);
        wrPos.set(-0.05 + drag, 1.28, 0);
        fatHandle.position.copy(wrPos).add(new THREE.Vector3(-0.08, 0.04, 0));
        weightStack.position.y = motion * 0.48;
        const pulleyAnchor = new THREE.Vector3(-1.05, 1.28, 0);
        alignSegmentBetween(cableLine, pulleyAnchor, fatHandle.position);
        cableLine.scale.y = pulleyAnchor.distanceTo(fatHandle.position);
        hand.group.rotation.set(0.2, 0.4, 1.2);
      } else if (stId === 'side-cable') {
        const side = motion * 0.4;
        wrPos.set(-0.12 + side, 1.26 - side * 0.3, 0);
        fatHandle.position.copy(wrPos).add(new THREE.Vector3(-0.08, 0.03, 0));
        weightStack.position.y = motion * 0.5;
        const pulleyAnchor = new THREE.Vector3(-1.05, 1.22, 0);
        alignSegmentBetween(cableLine, pulleyAnchor, fatHandle.position);
        cableLine.scale.y = pulleyAnchor.distanceTo(fatHandle.position);
        hand.group.rotation.set(0.35, -0.25, 1.0 - side * 0.7);
      } else if (stId === 'jm-press') {
        const pressY = 0.98 + motion * 0.48;
        poleHint = new THREE.Vector3(0.48, 0.55, 0.18);
        wrPos.set(0.06, pressY, 0);
        barbellGroup.position.set(0.04, pressY + 0.06, 0);
        hand.group.rotation.set(-0.4, 0.1, 0.25);
      } else if (stId === 'tendon-rehab') {
        accentLight.color.setHex(0x38bdf8);
        rehabGroup.rotation.y = clock * 0.25;
      }

      if (stId !== 'tendon-rehab') {
        accentLight.color.setHex(drilling ? 0xf59e0b : 0x3b82f6);
        const elPos = solveTwoBoneIK(shPos, wrPos, poleHint, 0.54, 0.56);
        elbow.position.copy(elPos);
        alignSegmentBetween(upperArm, shPos, elPos);
        upperArm.scale.y = Math.max(0.65, shPos.distanceTo(elPos) / 0.68);
        alignSegmentBetween(forearm, elPos, wrPos);
        forearm.scale.y = Math.max(0.65, elPos.distanceTo(wrPos) / 0.62);

        // Align wrist seamlessly along the forearm axis, then apply exercise-specific pronation/cupping!
        hand.group.position.copy(wrPos);
        const forearmDir = new THREE.Vector3().subVectors(wrPos, elPos).normalize();
        const baseQuat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          forearmDir
        );
        const localTwist = new THREE.Euler(
          stId === 'multispinner'
            ? 0.25 + motion * 0.45
            : stId === 'jm-press'
            ? -0.22
            : 0.12,
          stId === 'pronation-belt'
            ? -0.3 + motion * 0.85
            : stId === 'jm-press'
            ? Math.PI * 0.5
            : stId === 'knuckle-riser'
            ? 0.15
            : 0.2,
          stId === 'knuckle-riser' ? -0.15 + motion * 0.25 : 0
        );
        hand.group.quaternion
          .copy(baseQuat)
          .multiply(new THREE.Quaternion().setFromEuler(localTwist));

        // Exact palm-hollow anchor (+Z in normalized WebXR hand frame) so bar/handle/straps sit cleanly INSIDE curled fingers!
        const palmOffset = new THREE.Vector3(0, 0.12, 0.032).applyQuaternion(
          hand.group.quaternion
        );
        const palmWorld = wrPos.clone().add(palmOffset);

        if (stId === 'pronation-belt') {
          pronationGroup.position.set(palmWorld.x, palmWorld.y - 1.0, palmWorld.z);
        } else if (stId === 'knuckle-riser') {
          riserGroup.position.set(palmWorld.x, palmWorld.y - 0.98, palmWorld.z);
        } else if (stId === 'jm-press') {
          barbellGroup.position.copy(palmWorld);
        } else if (
          stId === 'multispinner' ||
          stId === 'cable-drag' ||
          stId === 'side-cable'
        ) {
          fatHandle.position.copy(palmWorld);
          const pulleyAnchor = new THREE.Vector3(
            -1.05,
            stId === 'cable-drag' ? 1.28 : 1.2,
            0
          );
          alignSegmentBetween(cableLine, pulleyAnchor, fatHandle.position);
          cableLine.scale.y = pulleyAnchor.distanceTo(fatHandle.position);
        }
      }

      // Gentle camera orbit
      camera.position.x = 1.45 + Math.sin(clock * 0.45) * 0.28;
      camera.position.z = 2.4 + Math.cos(clock * 0.45) * 0.22;
      camera.lookAt(0, 0.96, 0);

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [appearanceKey]);

  return (
    <div
      ref={mountRef}
      style={{
        width: '100%',
        height: '100%',
        borderRadius: 12,
        overflow: 'hidden',
      }}
    />
  );
};
