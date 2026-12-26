import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FighterAppearance } from '../types';
import {
  alignSegmentBetween,
  createFabricMaterial,
  createRealisticHand,
  createSkinMaterial,
  setHandGrip,
} from './three/humanRig';
import {
  BUILD_PROFILES,
  createProFighterBody,
  createProForearm,
  createProUpperArm,
  resolveAppearance,
} from './three/proModels';

interface FighterPreview3DProps {
  skinTone: string;
  shirtColor: string;
  wristbandColor: string;
  appearance: FighterAppearance;
}

export const FighterPreview3D: React.FC<FighterPreview3DProps> = ({
  skinTone,
  shirtColor,
  wristbandColor,
  appearance,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const key = JSON.stringify({ skinTone, shirtColor, wristbandColor, appearance });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090b10);

    const camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / container.clientHeight,
      0.1,
      20
    );
    camera.position.set(0, 0.72, 2.55);
    camera.lookAt(0, 0.54, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;

    // Dramatic PPV Fighter Spotlight
    scene.add(new THREE.AmbientLight(0x475569, 0.8));
    const keyLight = new THREE.SpotLight(0xfff3de, 36, 12, Math.PI / 3, 0.45, 1.2);
    keyLight.position.set(1.6, 2.8, 2.6);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xffd400, 10, 6);
    rimLight.position.set(-1.6, 1.5, -1.2);
    scene.add(rimLight);

    const skinMat = createSkinMaterial(skinTone);
    const shirtMat = createFabricMaterial(shirtColor);
    const resolved = resolveAppearance(appearance);
    const prof = BUILD_PROFILES[resolved.build];
    const hasSleeve = resolved.outfit === 'compressionTee';

    const stage = new THREE.Group();
    scene.add(stage);

    const body = createProFighterBody(skinMat, shirtMat, resolved);
    body.root.position.set(0, 0.08 + prof.yOffset * 0.5, 0);
    stage.add(body.root);

    // Flexed Right Pulling Arm + Left Arm so user sees bicep, forearm, wristband & hand scale!
    const buildArmPose = (side: -1 | 1) => {
      const upper = createProUpperArm(skinMat, hasSleeve ? shirtMat : undefined, prof.armBulk);
      const forearm = createProForearm(skinMat, prof.armBulk);
      const hand = createRealisticHand(
        skinMat,
        side === -1 ? 'right' : 'left',
        1.05 * prof.handScale
      );
      const elbowSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.092 * prof.armBulk, 12, 12),
        skinMat
      );
      body.torsoGroup.add(upper, forearm, elbowSphere, hand.group);

      const sh =
        side === -1
          ? body.rightShoulderSocket.position.clone()
          : body.leftShoulderSocket.position.clone();
      const el = new THREE.Vector3(
        sh.x + side * 0.14 * prof.torsoWidth,
        sh.y - 0.34,
        sh.z + 0.14
      );
      // Right arm raised in arm-wrestling ready flex; left arm relaxed guard
      const wr =
        side === -1
          ? new THREE.Vector3(el.x + 0.06, el.y + 0.34, el.z + 0.24)
          : new THREE.Vector3(el.x - 0.08, el.y + 0.14, el.z + 0.28);

      elbowSphere.position.copy(el);
      alignSegmentBetween(upper, sh, el);
      upper.scale.y = Math.max(0.6, sh.distanceTo(el) / 0.68);
      alignSegmentBetween(forearm, el, wr);
      forearm.scale.y = Math.max(0.6, el.distanceTo(wr) / 0.62);

      hand.group.position.copy(wr);
      const fDir = new THREE.Vector3().subVectors(wr, el).normalize();
      hand.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fDir);
      setHandGrip(hand, side === -1 ? 0.96 : 0.72);

      if (side === -1) {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(
            0.072 * prof.armBulk,
            0.078 * prof.armBulk,
            0.085,
            16
          ),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(wristbandColor),
            emissive: new THREE.Color(wristbandColor),
            emissiveIntensity: 0.25,
            roughness: 0.4,
          })
        );
        const bandPos = new THREE.Vector3().lerpVectors(el, wr, 0.84);
        alignSegmentBetween(band, bandPos, wr);
        band.position.copy(bandPos);
        body.torsoGroup.add(band);
      }
    };

    buildArmPose(-1);
    buildArmPose(1);

    // Subtle PPV pedestal ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.56, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffd400,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.28,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.3;
    scene.add(ring);

    // Drag-to-rotate + gentle idle turntable sway
    let isDragging = false;
    let lastX = 0;
    let userYaw = -0.25;
    let clock = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const onDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!isDragging) return;
      userYaw += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const onUp = () => {
      isDragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      clock += dt;

      if (!isDragging) {
        stage.rotation.y = userYaw + Math.sin(clock * 0.65) * 0.35;
      } else {
        stage.rotation.y = userYaw;
      }
      body.chestMesh.scale.setScalar(1 + Math.sin(clock * 2.2) * 0.012);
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
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', handleResize);
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [key]);

  return (
    <div
      ref={mountRef}
      style={{
        width: '100%',
        height: 245,
        cursor: 'grab',
        position: 'relative',
        borderBottom: '2px solid var(--line-hard)',
      }}
    />
  );
};
