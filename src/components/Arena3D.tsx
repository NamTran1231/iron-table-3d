import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { MOVES } from '../data/moves';
import { MatchLiveState } from '../types';
import {
  loadRiggedFighter,
  RiggedFighterInstance,
  updateRiggedFighterPose,
} from './three/humanoidBoneDriver';
import {
  alignSegmentBetween,
  createFabricMaterial,
  createRealisticHand,
  createSkinMaterial,
  setHandGrip,
} from './three/humanRig';
import {
  isometricTremor,
  solveTwoBoneIK,
  SpringValue,
  SpringVec3,
} from './three/kinematics';
import {
  createBrushedSteelBump,
  createChalkLeatherTextures,
} from './three/pbrTextures';
import {
  BUILD_PROFILES,
  createArenaBackdropBanner,
  createProFighterBody,
  createProForearm,
  createProUpperArm,
  createSoftChalkTexture,
  resolveAppearance,
} from './three/proModels';

interface Arena3DProps {
  matchRef: React.MutableRefObject<MatchLiveState>;
  cameraMode: 'pov' | 'broadcast';
  customFighterUrl?: string | null;
}

export const Arena3D: React.FC<Arena3DProps> = ({
  matchRef,
  cameraMode,
  customFighterUrl,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Scene & Gritty Pro Arena Atmosphere
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07080c);
    scene.fog = new THREE.FogExp2(0x07080c, 0.085);

    const camera = new THREE.PerspectiveCamera(
      48,
      container.clientWidth / container.clientHeight,
      0.08,
      50
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Studio IBL Environment (makes skin sheen, sweat, and steel look lifelike!)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;

    // Post-Processing: Very subtle broadcast bloom (only bright highlights, never skin!)
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      0.14,
      0.35,
      1.18
    );
    composer.addPass(bloomPass);

    // Volumetric Overhead Arena Spotlight Cone
    const coneGeo = new THREE.ConeGeometry(2.8, 5.2, 32, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffe8c2,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lightCone = new THREE.Mesh(coneGeo, coneMat);
    lightCone.position.set(0, 3.55, 0.25);
    scene.add(lightCone);

    // Overhead Arena Lighting Truss & Pro PPV Stage Backdrop (replaces bowling-pin crowd!)
    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x1c202a,
      metalness: 0.85,
      roughness: 0.35,
    });
    const trussBar = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.16, 0.16), trussMat);
    trussBar.position.set(0, 4.4, -3.2);
    scene.add(trussBar);
    [-3.8, 3.8].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.5, 0.18), trussMat);
      pillar.position.set(px, 2.25, -3.2);
      scene.add(pillar);
    });
    [-2.4, 0, 2.4].forEach((lx) => {
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.22, 0.24, 12),
        trussMat
      );
      lamp.position.set(lx, 4.24, -3.2);
      scene.add(lamp);
    });

    // Backlit PPV Stage Banner behind the opponent
    const bannerTex = createArenaBackdropBanner();
    const bannerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.8),
      new THREE.MeshBasicMaterial({ map: bannerTex })
    );
    bannerMesh.position.set(0, 2.35, -3.32);
    scene.add(bannerMesh);

    // Dark Stage Railing
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.06, 0.06), trussMat);
    rail.position.set(0, 1.12, -3.15);
    scene.add(rail);

    // Arena Lighting (balanced exposure so skin never blows out white)
    const ambient = new THREE.AmbientLight(0x3a4256, 0.75);
    scene.add(ambient);

    const spotLight = new THREE.SpotLight(0xfff1dc, 28, 18, Math.PI / 3.8, 0.55, 1.4);
    spotLight.position.set(0, 6.2, 0.9);
    spotLight.castShadow = true;
    spotLight.shadow.mapSize.width = 1024;
    spotLight.shadow.mapSize.height = 1024;
    spotLight.shadow.bias = -0.0004;
    scene.add(spotLight);
    scene.add(spotLight.target);
    spotLight.target.position.set(0, 1.1, -0.2);

    const blueRim = new THREE.PointLight(0x3b82f6, 8, 10);
    blueRim.position.set(-2.8, 2.3, 1.4);
    scene.add(blueRim);

    const redRim = new THREE.PointLight(0xef4444, 10, 10);
    redRim.position.set(2.4, 2.4, -2.2);
    scene.add(redRim);

    const faceFill = new THREE.PointLight(0xffedd5, 4.5, 6);
    faceFill.position.set(0, 2.1, 0.7);
    scene.add(faceFill);

    // Arena Floor & Spotlight Ring
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({
        color: 0x0d1017,
        roughness: 0.88,
        metalness: 0.12,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.35, 2.48, 64),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    // === OFFICIAL PRO ARM WRESTLING TABLE (PBR Chalk-Leather & Brushed Steel) ===
    const tableGroup = new THREE.Group();
    scene.add(tableGroup);

    const steelBump = createBrushedSteelBump();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x262c38,
      roughness: 0.34,
      metalness: 0.85,
      bumpMap: steelBump,
      bumpScale: 0.012,
    });
    const tableTex = createChalkLeatherTextures('#171a23', 0.45);
    const tableTopMat = new THREE.MeshStandardMaterial({
      map: tableTex.map,
      bumpMap: tableTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.72,
      metalness: 0.08,
    });

    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 0.12, 1.72),
      tableTopMat
    );
    tableTop.position.set(0, 1.0, 0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);

    const rimMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.62, 0.08, 1.78),
      steelMat
    );
    rimMesh.position.set(0, 0.96, 0);
    tableGroup.add(rimMesh);

    const centerLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.01, 1.62),
      new THREE.MeshBasicMaterial({ color: 0x9ca3af })
    );
    centerLine.position.set(0, 1.062, 0);
    tableGroup.add(centerLine);

    [
      [-1.1, -0.7],
      [1.1, -0.7],
      [-1.1, 0.7],
      [1.1, 0.7],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.06, 1.0, 12),
        steelMat
      );
      leg.position.set(lx, 0.5, lz);
      leg.castShadow = true;
      tableGroup.add(leg);
    });

    // Right-Arm Match Elbow Pads (Chalked Leather)
    const elbowTex = createChalkLeatherTextures('#232a36', 0.75);
    const elbowPadMat = new THREE.MeshStandardMaterial({
      map: elbowTex.map,
      bumpMap: elbowTex.bumpMap,
      bumpScale: 0.018,
      roughness: 0.78,
    });
    const p1ElbowPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.07, 0.42),
      elbowPadMat
    );
    p1ElbowPad.position.set(0.18, 1.09, 0.36);
    p1ElbowPad.receiveShadow = true;
    tableGroup.add(p1ElbowPad);

    const p2ElbowPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.07, 0.42),
      elbowPadMat
    );
    p2ElbowPad.position.set(-0.18, 1.09, -0.36);
    p2ElbowPad.receiveShadow = true;
    tableGroup.add(p2ElbowPad);

    // Pin Pads (PBR Pebble-Grain Vinyl with Chalk Smudges)
    const redPadTex = createChalkLeatherTextures('#c91e1e', 0.4);
    const targetPinPadMat = new THREE.MeshStandardMaterial({
      map: redPadTex.map,
      bumpMap: redPadTex.bumpMap,
      bumpScale: 0.014,
      emissive: 0xdc2626,
      emissiveIntensity: 0.18,
      roughness: 0.55,
    });
    const leftPinPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.16, 0.78),
      targetPinPadMat
    );
    leftPinPad.position.set(-1.0, 1.13, 0);
    leftPinPad.castShadow = true;
    tableGroup.add(leftPinPad);

    const bluePadTex = createChalkLeatherTextures('#1a4ad4', 0.4);
    const dangerPinPadMat = new THREE.MeshStandardMaterial({
      map: bluePadTex.map,
      bumpMap: bluePadTex.bumpMap,
      bumpScale: 0.014,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.18,
      roughness: 0.55,
    });
    const rightPinPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.16, 0.78),
      dangerPinPadMat
    );
    rightPinPad.position.set(1.0, 1.13, 0);
    rightPinPad.castShadow = true;
    tableGroup.add(rightPinPad);

    // Steel Grip Pegs (P1 left peg = front-left, P2 left peg = back-right)
    const pegGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.36, 12);
    const p1PegPos = new THREE.Vector3(-1.08, 1.24, 0.66);
    const p2PegPos = new THREE.Vector3(1.08, 1.24, -0.66);

    const peg1 = new THREE.Mesh(pegGeo, steelMat);
    peg1.position.copy(p1PegPos);
    tableGroup.add(peg1);

    const peg2 = new THREE.Mesh(pegGeo, steelMat);
    peg2.position.copy(p2PegPos);
    tableGroup.add(peg2);

    // === MATERIALS (Realistic Skin Sheen + Fabric Weave) ===
    const initial = matchRef.current;
    const p1SkinMat = createSkinMaterial(initial.p1.skinTone);
    const p2SkinMat = createSkinMaterial(initial.p2.skinTone);
    const p1ShirtMat = createFabricMaterial(initial.p1.shirtColor);
    const p2ShirtMat = createFabricMaterial(initial.p2.shirtColor);

    // === PARAMETRIC PRO ARM WRESTLER BUILDS (Tall Devon Lever, Georgian Hulk, Lean Speedster...) ===
    const p1App = resolveAppearance(initial.p1.appearance);
    const p2App = resolveAppearance(initial.p2.appearance);
    const p1Profile = BUILD_PROFILES[p1App.build];
    const p2Profile = BUILD_PROFILES[p2App.build];
    const p1HasSleeve = p1App.outfit === 'compressionTee';
    const p2HasSleeve = p2App.outfit === 'compressionTee';

    const opponentHuman = createProFighterBody(p2SkinMat, p2ShirtMat, p2App);
    opponentHuman.root.position.set(0.05, 1.02 + p2Profile.yOffset, -1.2);
    scene.add(opponentHuman.root);

    // Opponent's world-space left peg-holding arm (scaled to opponent's armBulk & handScale!)
    const oppLeftUpperArm = createProUpperArm(
      p2SkinMat,
      p2HasSleeve ? p2ShirtMat : undefined,
      p2Profile.armBulk
    );
    const oppLeftForearm = createProForearm(p2SkinMat, p2Profile.armBulk);
    const oppLeftHand = createRealisticHand(p2SkinMat, 'left', 1.2 * p2Profile.handScale);
    scene.add(oppLeftUpperArm, oppLeftForearm, oppLeftHand.group);

    // Optional Custom Rigged .glb Fighter (only mounts when the user uploads a custom .glb in Fight Card)
    let riggedFighter: RiggedFighterInstance | null = null;
    let isDisposed = false;
    if (customFighterUrl) {
      loadRiggedFighter(customFighterUrl).then((loaded) => {
        if (!loaded || isDisposed) return;
        riggedFighter = loaded;
        scene.add(riggedFighter.root);
        opponentHuman.root.visible = false;
        oppLeftUpperArm.visible = false;
        oppLeftForearm.visible = false;
        oppLeftHand.group.visible = false;
        p2Arm.root.visible = false;
      });
    }

    // === SEAMLESS LOFTED PULLING ARMS (WITH BUILD-SCALED MUSCLE BULK & 25-BONE HANDS) ===
    const buildPullingArm = (
      skinMat: THREE.MeshPhysicalMaterial,
      sleeveMat: THREE.MeshStandardMaterial | undefined,
      bandColor: number,
      armBulk: number,
      handScale: number
    ) => {
      const root = new THREE.Group();
      const upperArm = createProUpperArm(skinMat, sleeveMat, armBulk);
      root.add(upperArm);

      const elbow = new THREE.Mesh(
        new THREE.SphereGeometry(0.094 * armBulk, 14, 14),
        skinMat
      );
      elbow.castShadow = true;
      root.add(elbow);

      const forearm = createProForearm(skinMat, armBulk);
      root.add(forearm);

      const wristband = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072 * armBulk, 0.078 * armBulk, 0.095, 18),
        new THREE.MeshStandardMaterial({
          color: bandColor,
          emissive: bandColor,
          emissiveIntensity: 0.22,
          roughness: 0.45,
        })
      );
      root.add(wristband);

      const handRig = createRealisticHand(skinMat, 'right', 1.05 * handScale);
      root.add(handRig.group);

      scene.add(root);
      return { root, upperArm, elbow, forearm, wristband, handRig };
    };

    const p1Arm = buildPullingArm(
      p1SkinMat,
      p1HasSleeve ? p1ShirtMat : undefined,
      new THREE.Color(initial.p1.wristbandColor ?? '#0077ff').getHex(),
      p1Profile.armBulk,
      p1Profile.handScale
    );
    const p2Arm = buildPullingArm(
      p2SkinMat,
      p2HasSleeve ? p2ShirtMat : undefined,
      0xff2200,
      p2Profile.armBulk,
      p2Profile.handScale
    );

    // Player 1 Left POV Peg-Holding Arm
    const p1LeftForearm = createProForearm(p1SkinMat, p1Profile.armBulk);
    const p1LeftHand = createRealisticHand(p1SkinMat, 'left', 1.2 * p1Profile.handScale);
    scene.add(p1LeftForearm, p1LeftHand.group);

    // Referee's Strap (wraps around interlocked hands when active)
    const strapGroup = new THREE.Group();
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    const strapLoop1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.02, 8, 24),
      strapMat
    );
    const strapLoop2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.02, 8, 24),
      strapMat
    );
    strapLoop2.rotation.y = Math.PI / 2;
    strapGroup.add(strapLoop1, strapLoop2);
    strapGroup.visible = false;
    scene.add(strapGroup);

    // Soft Misty Magnesium Chalk Motes (radial alpha sprite — no ugly square pixels!)
    const particleCount = 110;
    const pPositions = new Float32Array(particleCount * 3);
    const pVelocities = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 4.0;
      pPositions[i * 3 + 1] = 1.0 + Math.random() * 2.4;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 2.8;
      pVelocities[i * 3] = (Math.random() - 0.5) * 0.003;
      pVelocities[i * 3 + 1] = -0.0018 - Math.random() * 0.003;
      pVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.003;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const chalkSprite = createSoftChalkTexture();
    const chalkParticles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({
        map: chalkSprite,
        color: 0xffffff,
        size: 0.065,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    scene.add(chalkParticles);

    // Exact Orthonormal Basis Hand Orientation:
    // Aligns hand +Y along `forearmDir` and hand +Z (palm) directly toward `desiredPalmDir`!
    const _basisMat = new THREE.Matrix4();
    const _bUp = new THREE.Vector3();
    const _bPalm = new THREE.Vector3();
    const _bRight = new THREE.Vector3();
    const orientHandBasis = (
      handGroup: THREE.Object3D,
      forearmDir: THREE.Vector3,
      desiredPalmDir: THREE.Vector3,
      pronRad: number,
      cupRad: number
    ) => {
      _bUp.copy(forearmDir).normalize();
      _bPalm
        .copy(desiredPalmDir)
        .addScaledVector(_bUp, -desiredPalmDir.dot(_bUp));
      if (_bPalm.lengthSq() < 1e-5) _bPalm.set(0, 0, 1);
      else _bPalm.normalize();
      _bRight.crossVectors(_bUp, _bPalm).normalize();
      _basisMat.makeBasis(_bRight, _bUp, _bPalm);
      handGroup.quaternion.setFromRotationMatrix(_basisMat);
      if (Math.abs(pronRad) > 0.001 || Math.abs(cupRad) > 0.001) {
        handGroup.quaternion.multiply(
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(cupRad, pronRad, 0, 'YXZ')
          )
        );
      }
    };

    // 2nd-order Spring-Damper posture & body springs for fluid momentum & overshoot
    const makePostureSprings = () => ({
      pron: new SpringValue(0, 110, 14),
      cup: new SpringValue(0, 110, 14),
      shOff: new SpringValue(0, 85, 13),
      eDrop: new SpringValue(0, 80, 13),
      hRise: new SpringValue(0, 115, 15),
    });
    const sp1 = makePostureSprings();
    const sp2 = makePostureSprings();

    const armAngleSpring = new SpringValue(0, 140, 16);
    const wristCtrlSpring = new SpringValue(0, 95, 14);
    const p1GripSpring = new SpringValue(0.88, 120, 15);
    const p2GripSpring = new SpringValue(0.88, 120, 15);
    const oppRecoilSpring = new SpringValue(0, 75, 11);

    const camPosSpring = new SpringVec3(new THREE.Vector3(0.05, 2.38, 1.96), 55, 13);
    const camLookSpring = new SpringVec3(new THREE.Vector3(0, 1.56, -0.45), 65, 14);
    const currentCamPos = new THREE.Vector3(0.05, 2.38, 1.96);
    const currentCamLook = new THREE.Vector3(0, 1.56, -0.45);

    let lastPhase = matchRef.current.phase;
    let lastTs = performance.now();
    let clockTime = 0;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.04, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      clockTime += dt;
      const st = matchRef.current;

      p1SkinMat.color.set(st.p1.skinTone);
      p1ShirtMat.color.set(st.p1.shirtColor);
      p2SkinMat.color.set(st.p2.skinTone);
      p2ShirtMat.color.set(st.p2.shirtColor);

      // Detect Pin impact impulse for spring recoil
      if (
        (st.phase === 'roundEnd' || st.phase === 'matchEnd') &&
        lastPhase === 'pulling'
      ) {
        if (st.armAngle > 0.7) oppRecoilSpring.impulse(-4.5); // P2 got pinned -> snap back!
        else if (st.armAngle < -0.7) oppRecoilSpring.impulse(3.5); // P2 pinned P1 -> triumph lean!
      }
      lastPhase = st.phase;

      // Step 2nd-order posture springs
      const m1 = MOVES[st.p1.activeMove].posture;
      const m2 = MOVES[st.p2.activeMove].posture;

      const p1CommitBonus = (st.p1.commitActive ?? 0) > 0 ? 0.34 : 0;
      const p2CommitBonus = (st.p2.commitActive ?? 0) > 0 ? 0.34 : 0;

      const s1Pron = sp1.pron.step(m1.wristPronation, dt);
      const s1Cup = sp1.cup.step(m1.wristCup, dt);
      const s1ShOff = sp1.shOff.step(m1.shoulderOffset + p1CommitBonus, dt);
      const s1EDrop = sp1.eDrop.step(m1.elbowDrop, dt);
      const s1HRise = sp1.hRise.step(m1.handRise, dt);

      const s2Pron = sp2.pron.step(m2.wristPronation, dt);
      const s2Cup = sp2.cup.step(m2.wristCup, dt);
      const s2ShOff = sp2.shOff.step(m2.shoulderOffset + p2CommitBonus, dt);
      const s2EDrop = sp2.eDrop.step(m2.elbowDrop, dt);
      const s2HRise = sp2.hRise.step(m2.handRise, dt);

      const smoothAngle = armAngleSpring.step(st.armAngle, dt);
      const smoothWrist = wristCtrlSpring.step(st.wristControl, dt);
      const recoilTarget =
        st.phase === 'roundEnd' || st.phase === 'matchEnd'
          ? st.armAngle > 0.5
            ? -0.32
            : st.armAngle < -0.5
            ? 0.22
            : 0
          : 0;
      const oppRecoil = oppRecoilSpring.step(recoilTarget, dt);

      // Exact Arm-Wrestling Pin Arc (with Pin Pad Top Collision Floor y = 1.21 + wristRadius!):
      // At smoothAngle = 0 (center): hands sit at (0, 1.67, 0) cleanly below the opponent's eyes.
      // At smoothAngle = +1 (P1 pins P2): hands rest flush ON TOP of LEFT Red Pin Pad (-0.90, 1.31, 0).
      // At smoothAngle = -1 (P2 pins P1): hands rest flush ON TOP of RIGHT Blue Pin Pad (+0.90, 1.31, 0).
      const sweep = smoothAngle * 1.22; // +1.22 rad = sweeps LEFT (-X), -1.22 rad = sweeps RIGHT (+X)
      const angleRad = -sweep;
      const handX = -smoothAngle * 0.9;
      const arcCos = Math.cos(smoothAngle * (Math.PI / 2)); // 1 at center, 0 at pin
      const handY =
        1.31 +
        arcCos * 0.36 +
        (s1HRise + s2HRise) * 0.12;

      // Multi-frequency organic isometric tremor (peaks during deadlocks & surges!)
      const bothPulling = st.phase === 'pulling' && st.p1.pulling && st.p2.pulling;
      const deadlockFactor = bothPulling ? 1.0 - Math.min(1, Math.abs(st.armVelocity) * 1.4) : 0;
      const tremorIntensity =
        st.phase === 'pulling'
          ? (st.p1.surgeActive > 0 || st.p2.surgeActive > 0
              ? 0.011
              : bothPulling
              ? 0.003 + deadlockFactor * 0.0055
              : 0.001)
          : 0;
      const tremorX = isometricTremor(clockTime, tremorIntensity);
      const tremorY = isometricTremor(clockTime + 0.7, tremorIntensity * 0.65);

      const handCenter = new THREE.Vector3(
        handX + tremorX,
        Math.max(1.305, handY + tremorY),
        0
      );

      // === OPPONENT LIFE: BREATHING, FACIAL GRIT, EYE TRACKING & PIN RECOIL ===
      const p2Fatigue = (100 - st.p2.stamina) / 100;
      const breathFreq = 2.0 + p2Fatigue * 3.8; // breathes faster when gassed!
      const breathAmp = 0.012 + p2Fatigue * 0.022;
      const breathWave = Math.sin(clockTime * breathFreq);

      opponentHuman.chestMesh.scale.set(
        1.0 + breathWave * breathAmp * 1.1,
        1.0 + breathWave * breathAmp * 0.5,
        1.0 + breathWave * breathAmp * 1.4
      );

      const p2Losing = Math.max(0, smoothAngle); // > 0 when P1 is pushing P2 toward pin
      const p2Winning = Math.max(0, -smoothAngle);
      const p2Effort =
        st.p2.surgeActive > 0
          ? 1.0
          : st.phase === 'setup'
          ? 0.45
          : st.p2.pulling
          ? Math.min(1, 0.45 + p2Fatigue * 0.35 + p2Losing * 0.35)
          : 0.1;

      // Dynamic Facial Expressions: Setup glare -> High-strain grimace & gritted teeth -> Winning smirk!
      opponentHuman.leftBrow.rotation.z = 0.12 + p2Effort * 0.28 - p2Winning * 0.12;
      opponentHuman.rightBrow.rotation.z = -0.12 - p2Effort * 0.28 + p2Winning * 0.06;
      opponentHuman.leftBrow.position.y = 0.056 - p2Effort * 0.011;
      opponentHuman.rightBrow.position.y = 0.056 - p2Effort * 0.011;

      // Eyelid squint under strain / glare
      const squint = -0.22 + p2Effort * 0.26;
      opponentHuman.leftLid.rotation.x = squint;
      opponentHuman.rightLid.rotation.x = squint;

      // Gritted-teeth grimace when surging, gassed, or losing!
      const gritAmount =
        st.p2.surgeActive > 0
          ? 1.0
          : st.phase === 'pulling'
          ? Math.max(0, (p2Effort - 0.48) * 1.8)
          : 0;
      opponentHuman.teethMesh.scale.y = 0.01 + gritAmount * 0.95;
      opponentHuman.mouthGroup.scale.set(
        1.0 + gritAmount * 0.22,
        1.0 + gritAmount * 0.35,
        1.0
      );
      opponentHuman.mouthGroup.rotation.z = p2Winning * 0.12 - p2Losing * 0.06;

      opponentHuman.torsoGroup.position.set(
        handCenter.x * 0.36 - s2ShOff * 0.28 + tremorX * 0.4,
        -s2EDrop * 0.55 + breathWave * breathAmp * 0.8 + Math.min(0, oppRecoil) * 0.25,
        s2ShOff * 0.34 + oppRecoil * 0.45
      );
      opponentHuman.torsoGroup.rotation.set(
        0.14 + s2ShOff * 0.42 + oppRecoil * 0.55,
        -handCenter.x * 0.28,
        -angleRad * 0.14 + (st.p2.surgeActive > 0 ? 0.08 : 0)
      );

      // Opponent head tracks interlocked hands + tilts into grit during Surges / drops on Pin
      opponentHuman.headGroup.rotation.y = handCenter.x * 0.25 + tremorX * 2.5;
      opponentHuman.headGroup.rotation.x =
        0.12 - s2EDrop * 0.25 - oppRecoil * 0.5 + p2Effort * 0.09;
      opponentHuman.headGroup.rotation.z = -angleRad * 0.12 + (st.phase === 'setup' ? 0.08 : 0);

      opponentHuman.root.updateMatrixWorld(true);
      const p2ShoulderPos = new THREE.Vector3();
      opponentHuman.rightShoulderSocket.getWorldPosition(p2ShoulderPos);

      // Opponent Left Arm gripping back-right steel peg (exact palm center locked ON p2PegPos!)
      const p2LeftShoulderWorld = new THREE.Vector3();
      opponentHuman.leftShoulderSocket.getWorldPosition(p2LeftShoulderWorld);
      const p2LeftElbow = solveTwoBoneIK(
        p2LeftShoulderWorld,
        p2PegPos,
        new THREE.Vector3(1.05, 0.85, -0.95),
        0.54,
        0.56
      );
      const p2LeftDir = new THREE.Vector3().subVectors(p2PegPos, p2LeftElbow).normalize();
      const p2LeftWrist = p2PegPos.clone().addScaledVector(p2LeftDir, -0.105);
      alignSegmentBetween(oppLeftUpperArm, p2LeftShoulderWorld, p2LeftElbow);
      oppLeftUpperArm.scale.y = Math.max(0.65, p2LeftShoulderWorld.distanceTo(p2LeftElbow) / 0.68);
      alignSegmentBetween(oppLeftForearm, p2LeftElbow, p2LeftWrist);
      oppLeftForearm.scale.y = Math.max(0.65, p2LeftElbow.distanceTo(p2LeftWrist) / 0.62);
      oppLeftHand.group.position.copy(p2LeftWrist);
      orientHandBasis(
        oppLeftHand.group,
        p2LeftDir,
        new THREE.Vector3(0, 0, 1),
        0,
        0
      );
      setHandGrip(oppLeftHand, 1.05);

      // === SHARED CLASP FRAME (Zero Backward Fold, Zero Pin-Pad Sink, Zero Inter-Hand Clip!) ===
      // sweep = +1.22 (LEFT pin) => claspUp points LEFT (-sin(sweep) < 0) ALONG the forearms!
      const claspUp = new THREE.Vector3(-Math.sin(sweep), Math.cos(sweep), 0);
      const claspAxisX = new THREE.Vector3(Math.cos(sweep), Math.sin(sweep), 0);
      const avgHandScale = (p1Profile.handScale + p2Profile.handScale) * 0.5;
      const palmGap = 0.052 * avgHandScale;

      const p2ClaspWrist = handCenter
        .clone()
        .addScaledVector(claspAxisX, -palmGap)
        .addScaledVector(claspUp, -0.065)
        .add(new THREE.Vector3(0, 0, -0.016));
      const p1ClaspWrist = handCenter
        .clone()
        .addScaledVector(claspAxisX, palmGap)
        .addScaledVector(claspUp, -0.065)
        .add(new THREE.Vector3(0, 0, 0.016));

      // Enforce hard geometric Pin Pad collision floor (pad top is y = 1.21, wrist radius = 0.065)
      p2ClaspWrist.y = Math.max(1.265, p2ClaspWrist.y);
      p1ClaspWrist.y = Math.max(1.265, p1ClaspWrist.y);

      // === P2 PULLING RIGHT ARM (Elbow planted ON the back elbow pad!) ===
      const p2FoulLift = (st.p2.foulMeter / 100) * 0.11;
      const p2ElbowPos = new THREE.Vector3(
        -0.18 + Math.max(-0.14, Math.min(0.14, handCenter.x * 0.16 - s2EDrop * 0.12)),
        1.165 + p2FoulLift - s2EDrop * 0.03,
        -0.34 + Math.max(-0.1, Math.min(0.1, s2ShOff * 0.12))
      );

      p2Arm.elbow.position.copy(p2ElbowPos);
      alignSegmentBetween(p2Arm.upperArm, p2ShoulderPos, p2ElbowPos);
      p2Arm.upperArm.scale.y = Math.max(0.65, p2ShoulderPos.distanceTo(p2ElbowPos) / 0.68);
      alignSegmentBetween(p2Arm.forearm, p2ElbowPos, p2ClaspWrist);
      p2Arm.forearm.scale.y = Math.max(0.65, p2ElbowPos.distanceTo(p2ClaspWrist) / 0.62);
      const p2BandPos = new THREE.Vector3().lerpVectors(p2ElbowPos, p2ClaspWrist, 0.86);
      alignSegmentBetween(p2Arm.wristband, p2BandPos, p2ClaspWrist);
      p2Arm.wristband.position.copy(p2BandPos);

      const p2TargetGrip =
        st.p2.surgeActive > 0
          ? 0.86
          : (st.p2.pulling ? 0.78 : 0.68) - Math.max(0, smoothWrist / 100) * 0.25;
      setHandGrip(p2Arm.handRig, p2GripSpring.step(p2TargetGrip, dt));

      if (riggedFighter) {
        updateRiggedFighterPose(riggedFighter, {
          elbowPos: p2ElbowPos,
          wristTarget: p2ClaspWrist,
          pegPos: p2PegPos,
          handX: handCenter.x,
          angleRad,
          shoulderOffset: s2ShOff,
          elbowDrop: s2EDrop,
          breathWave,
          breathAmp,
          recoil: oppRecoil,
          exertion: p2Fatigue,
          gripAmount: p2GripSpring.value,
          surging: st.p2.surgeActive > 0,
        });
      }

      const p2WristCrackBend = Math.max(0, smoothWrist / 100) * 0.34;
      p2Arm.handRig.group.position.copy(p2ClaspWrist);
      // P2 (on LEFT) palm faces RIGHT (+claspAxisX) directly into P1's palm!
      orientHandBasis(
        p2Arm.handRig.group,
        claspUp,
        claspAxisX,
        -s2Pron * 0.3,
        s2Cup * 0.25 - p2WristCrackBend
      );

      // === P1 (PLAYER POV) PULLING RIGHT ARM (Elbow planted ON the front elbow pad!) ===
      const p1FoulLift = (st.p1.foulMeter / 100) * 0.11;
      const p1ShoulderPos = new THREE.Vector3(
        0.54 - s1ShOff * 0.28 + handCenter.x * 0.16,
        1.52 - s1EDrop * 0.36,
        1.02 - s1ShOff * 0.24
      );
      const p1ElbowPos = new THREE.Vector3(
        0.18 + Math.max(-0.14, Math.min(0.14, handCenter.x * 0.16 + s1EDrop * 0.12)),
        1.165 + p1FoulLift - s1EDrop * 0.03,
        0.34 - Math.max(-0.1, Math.min(0.1, s1ShOff * 0.12))
      );

      p1Arm.elbow.position.copy(p1ElbowPos);
      alignSegmentBetween(p1Arm.upperArm, p1ShoulderPos, p1ElbowPos);
      p1Arm.upperArm.scale.y = Math.max(0.65, p1ShoulderPos.distanceTo(p1ElbowPos) / 0.68);
      alignSegmentBetween(p1Arm.forearm, p1ElbowPos, p1ClaspWrist);
      p1Arm.forearm.scale.y = Math.max(0.65, p1ElbowPos.distanceTo(p1ClaspWrist) / 0.62);
      const p1BandPos = new THREE.Vector3().lerpVectors(p1ElbowPos, p1ClaspWrist, 0.86);
      alignSegmentBetween(p1Arm.wristband, p1BandPos, p1ClaspWrist);
      p1Arm.wristband.position.copy(p1BandPos);

      const p1TargetGrip =
        st.p1.surgeActive > 0
          ? 0.86
          : (st.p1.pulling ? 0.78 : 0.68) - Math.max(0, -smoothWrist / 100) * 0.25;
      setHandGrip(p1Arm.handRig, p1GripSpring.step(p1TargetGrip, dt));

      const p1WristCrackBend = Math.max(0, -smoothWrist / 100) * 0.34;
      p1Arm.handRig.group.position.copy(p1ClaspWrist);
      // P1 (on RIGHT) palm faces LEFT (-claspAxisX) directly into P2's palm!
      orientHandBasis(
        p1Arm.handRig.group,
        claspUp,
        claspAxisX.clone().negate(),
        s1Pron * 0.3,
        s1Cup * 0.25 - p1WristCrackBend
      );

      // P1 Left POV Peg-Holding Arm (exact palm center locked ON p1PegPos!)
      const p1LeftElbow = new THREE.Vector3(-0.96, 1.18, 1.18);
      const p1LeftDir = new THREE.Vector3().subVectors(p1PegPos, p1LeftElbow).normalize();
      const p1LeftWrist = p1PegPos.clone().addScaledVector(p1LeftDir, -0.105);
      alignSegmentBetween(p1LeftForearm, p1LeftElbow, p1LeftWrist);
      p1LeftHand.group.position.copy(p1LeftWrist);
      orientHandBasis(
        p1LeftHand.group,
        p1LeftDir,
        new THREE.Vector3(0, 0, -1),
        0,
        0
      );
      setHandGrip(p1LeftHand, st.p1.pulling ? 1.05 : 0.88);

      // Dynamic Sweat Clearcoat & Blood-Pump Flush under heavy exertion
      const p1Exert = (100 - st.p1.stamina) / 100;
      const p2Exert = (100 - st.p2.stamina) / 100;
      p1SkinMat.clearcoat = 0.08 + p1Exert * 0.45;
      p2SkinMat.clearcoat = 0.08 + p2Exert * 0.45;

      // Surge Muscle Emissive Pulse
      p1SkinMat.emissive.setHex(
        st.p1.surgeActive > 0 ? 0xf59e0b : 0x5c1010
      );
      p1SkinMat.emissiveIntensity =
        st.p1.surgeActive > 0 ? 0.26 : p1Exert * 0.12;
      p2SkinMat.emissive.setHex(
        st.p2.surgeActive > 0 ? 0xef4444 : 0x5c1010
      );
      p2SkinMat.emissiveIntensity =
        st.p2.surgeActive > 0 ? 0.26 : p2Exert * 0.12;

      // Pin Pad Warning Glow
      targetPinPadMat.emissiveIntensity =
        smoothAngle > 0.45 ? 0.35 + (smoothAngle - 0.45) * 1.4 : 0.2;
      dangerPinPadMat.emissiveIntensity =
        smoothAngle < -0.45 ? 0.35 + (-smoothAngle - 0.45) * 1.4 : 0.2;

      // Referee's Strap
      strapGroup.visible = st.strapActive;
      if (st.strapActive) {
        strapGroup.position.copy(handCenter).add(new THREE.Vector3(0, 0.04, 0));
        strapGroup.rotation.z = -angleRad;
      }

      // Chalk Dust Particles
      const posArr = particleGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < particleCount; i++) {
        posArr[i * 3] += pVelocities[i * 3];
        posArr[i * 3 + 1] += pVelocities[i * 3 + 1];
        posArr[i * 3 + 2] += pVelocities[i * 3 + 2];
        if (posArr[i * 3 + 1] < 0.95) {
          posArr[i * 3] = handCenter.x + (Math.random() - 0.5) * 2.2;
          posArr[i * 3 + 1] = 2.4 + Math.random() * 1.1;
          posArr[i * 3 + 2] = (Math.random() - 0.5) * 1.8;
        }
      }
      particleGeo.attributes.position.needsUpdate = true;

      // === SPRING-DAMPED CAMERA: 1ST-PERSON POV vs BROADCAST ===
      const isPov = cameraModeRef.current === 'pov';
      const p1Breath = Math.sin(clockTime * (1.8 + p1Exert * 3.0)) * (0.012 + p1Exert * 0.015);
      const targetCamPos = isPov
        ? new THREE.Vector3(
            0.05 + handCenter.x * 0.24 - s1ShOff * 0.16,
            2.38 - s1EDrop * 0.36 + p1Breath,
            1.96 - s1ShOff * 0.24 - (st.p1.surgeActive > 0 ? 0.12 : 0)
          )
        : new THREE.Vector3(
            Math.sin(clockTime * 0.35) * 0.14,
            2.46,
            3.7
          );

      const targetCamLook = isPov
        ? new THREE.Vector3(
            handCenter.x * 0.34,
            1.56 - s2EDrop * 0.16,
            -0.45
          )
        : new THREE.Vector3(handCenter.x * 0.22, 1.44, -0.2);

      camPosSpring.step(targetCamPos, dt, currentCamPos);
      camLookSpring.step(targetCamLook, dt, currentCamLook);

      const shake = st.cameraShake;
      camera.position.set(
        currentCamPos.x + (Math.random() - 0.5) * shake * 0.14,
        currentCamPos.y + (Math.random() - 0.5) * shake * 0.11,
        currentCamPos.z
      );
      camera.lookAt(currentCamLook);

      composer.render();
    };

    rafId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
      composer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      envTex.dispose();
      pmremGenerator.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [matchRef, customFighterUrl]);

  return <div ref={mountRef} className="arena-canvas-mount" />;
};
