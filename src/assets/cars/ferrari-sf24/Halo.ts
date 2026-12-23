import * as THREE from 'three';
import { buildSweptTubeGeometry } from './geometryUtils';
import type { SF24MaterialsBundle } from './Materials';
import type { QualityLevel } from '../types';

/**
 * Curved FIA Titanium Halo cockpit protection system.
 * Verified SF-24 launch color split:
 * - Outer & upper shell: RED painted carbon fairing
 * - Inner / driver-facing underside: BLACK carbon
 * - Plus small SF-24 aerodynamic boomerang winglets on outer side arms!
 */
export function buildSF24Halo(
  mats: SF24MaterialsBundle,
  quality: QualityLevel,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Halo';

  const tubSeg = quality === 'low' ? 20 : 38;
  const radSeg = quality === 'low' ? 10 : 16;

  // Main U-shaped curved Halo hoop wrapping cleanly from left rear mount -> front junction -> right rear mount
  const hoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.242, 0.642, -0.09), // rear left mount
    new THREE.Vector3(0.268, 0.728, 0.12),
    new THREE.Vector3(0.242, 0.754, 0.36),
    new THREE.Vector3(0.145, 0.742, 0.56),
    new THREE.Vector3(0.0, 0.735, 0.625), // front apex joining central pillar
    new THREE.Vector3(-0.145, 0.742, 0.56),
    new THREE.Vector3(-0.242, 0.754, 0.36),
    new THREE.Vector3(-0.268, 0.728, 0.12),
    new THREE.Vector3(-0.242, 0.642, -0.09), // rear right mount
  ]);

  // Upper/outer RED aerodynamic shell
  const hoopRedGeo = buildSweptTubeGeometry(
    hoopCurve,
    (t) => {
      const centerThick = Math.sin(t * Math.PI);
      return {
        rx: 0.025 + 0.008 * centerThick,
        ry: 0.022 + 0.006 * centerThick,
        flattenBottom: 0.25,
      };
    },
    tubSeg,
    radSeg,
  );
  const hoopRed = new THREE.Mesh(hoopRedGeo, mats.bodyRed);
  hoopRed.name = 'Halo_Hoop_Outer_Red';
  hoopRed.castShadow = true;
  hoopRed.receiveShadow = true;
  hoopRed.userData.selectParent = true;
  group.add(hoopRed);

  // Inner/lower BLACK carbon liner seated flush against red hoop underside (zero air gap!)
  const innerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.240, 0.634, -0.09),
    new THREE.Vector3(0.260, 0.718, 0.12),
    new THREE.Vector3(0.236, 0.744, 0.36),
    new THREE.Vector3(0.141, 0.732, 0.558),
    new THREE.Vector3(0.0, 0.725, 0.620),
    new THREE.Vector3(-0.141, 0.732, 0.558),
    new THREE.Vector3(-0.236, 0.744, 0.36),
    new THREE.Vector3(-0.260, 0.718, 0.12),
    new THREE.Vector3(-0.240, 0.634, -0.09),
  ]);
  const hoopBlackGeo = buildSweptTubeGeometry(
    innerCurve,
    (t) => {
      const centerThick = Math.sin(t * Math.PI);
      return { rx: 0.022 + 0.005 * centerThick, ry: 0.019 + 0.004 * centerThick };
    },
    tubSeg,
    12,
  );
  const hoopBlack = new THREE.Mesh(hoopBlackGeo, mats.cockpitInterior);
  hoopBlack.name = 'Halo_Hoop_Inner_Black';
  hoopBlack.userData.selectParent = true;
  group.add(hoopBlack);

  // Front central pillar curving down to monocoque crest (z=+0.76)
  const pillarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.732, 0.622),
    new THREE.Vector3(0, 0.675, 0.685),
    new THREE.Vector3(0, 0.592, 0.758),
  ]);
  const pillarRedGeo = buildSweptTubeGeometry(
    pillarCurve,
    (t) => ({
      rx: 0.02 + 0.014 * t, // wider aerodynamic teardrop base
      ry: 0.032 + 0.012 * t,
    }),
    14,
    12,
  );
  const pillarMesh = new THREE.Mesh(pillarRedGeo, mats.bodyRed);
  pillarMesh.name = 'Halo_Front_Pillar';
  pillarMesh.castShadow = true;
  pillarMesh.userData.selectParent = true;
  group.add(pillarMesh);

  // Small dark trailing fairing right behind front pillar facing driver
  const pillarInner = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.15, 0.042),
    mats.cockpitInterior,
  );
  pillarInner.position.set(0, 0.655, 0.665);
  pillarInner.rotation.x = 0.72;
  pillarInner.userData.selectParent = true;
  group.add(pillarInner);

  // Titanium base mounting collars at rear left/right halo roots
  for (const side of [1, -1] as const) {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.03, 0.038, 12),
      mats.titaniumMetal,
    );
    collar.position.set(side * 0.242, 0.64, -0.092);
    collar.rotation.z = side * 0.18;
    collar.userData.selectParent = true;
    group.add(collar);

    // SF-24 halo outer side boomerang aero winglets
    const vane = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.008, 0.11),
      mats.bodyRed,
    );
    vane.position.set(side * 0.278, 0.742, 0.16);
    vane.rotation.set(0.08, side * -0.14, side * -0.2);
    vane.castShadow = true;
    vane.userData.selectParent = true;
    group.add(vane);
  }

  return group;
}
