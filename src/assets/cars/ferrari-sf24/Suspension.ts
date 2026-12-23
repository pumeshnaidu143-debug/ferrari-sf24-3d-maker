import * as THREE from 'three';
import { buildAeroStrutGeometry } from './geometryUtils';
import type { SF24MaterialsBundle } from './Materials';
import { SF24_STATIONS } from './VehicleConfig';
import type { QualityLevel } from '../types';

/**
 * Exposed carbon-fiber double-wishbone suspension matching the real 2024 SF-24:
 * - Front: PUSH-ROD double wishbone (raised upper wishbone for anti-dive, diagonal push-rod, steering tie-rod)
 * - Rear: PULL-ROD double wishbone (anti-squat geometry, diagonal pull-rod to lower gearbox keel, driveshaft)
 * Every strut anchors directly from chassis/gearbox pick-up points to wheel upright drums — zero floating parts.
 */
export function buildSF24Suspension(
  mats: SF24MaterialsBundle,
  quality: QualityLevel,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Suspension';

  const seg = quality === 'low' ? 8 : 14;

  const addStrut = (
    parent: THREE.Group,
    name: string,
    a: THREE.Vector3,
    b: THREE.Vector3,
    chord: number,
    thickness: number,
    mat: THREE.Material = mats.carbonFiber,
  ) => {
    const geo = buildAeroStrutGeometry(a, b, chord, thickness, new THREE.Vector3(0, 1, 0), seg);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.selectParent = true;
    parent.add(mesh);

    // Metallic titanium clevis / spherical rod-end joint at outer wheel upright
    const joint = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.011, thickness * 0.72), 8, 8),
      mats.titaniumMetal,
    );
    joint.position.copy(b);
    joint.userData.selectParent = true;
    parent.add(joint);
  };

  // FRONT SUSPENSION (Push-rod!)
  const frontGrp = new THREE.Group();
  frontGrp.name = 'Front_Suspension';

  for (const side of [1, -1] as const) {
    const sTag = side === 1 ? 'L' : 'R';
    const fz = SF24_STATIONS.frontAxleZ; // +1.84
    const uprightX = side * (SF24_STATIONS.frontWheelX - 0.165); // inside brake drum!

    // Upper wishbone (raised anti-dive angle, front leg higher than rear leg)
    const upUpright = new THREE.Vector3(uprightX, 0.485, fz);
    addStrut(
      frontGrp,
      `Susp_F_UpperFwd_${sTag}`,
      new THREE.Vector3(side * 0.155, 0.44, fz + 0.24),
      upUpright,
      0.068,
      0.018,
    );
    addStrut(
      frontGrp,
      `Susp_F_UpperRear_${sTag}`,
      new THREE.Vector3(side * 0.195, 0.395, fz - 0.28),
      upUpright,
      0.068,
      0.018,
    );

    // Lower wishbone
    const lowUpright = new THREE.Vector3(uprightX, 0.24, fz);
    addStrut(
      frontGrp,
      `Susp_F_LowerFwd_${sTag}`,
      new THREE.Vector3(side * 0.145, 0.20, fz + 0.21),
      lowUpright,
      0.072,
      0.02,
    );
    addStrut(
      frontGrp,
      `Susp_F_LowerRear_${sTag}`,
      new THREE.Vector3(side * 0.185, 0.21, fz - 0.34),
      lowUpright,
      0.072,
      0.02,
    );

    // Diagonal PUSH-ROD (upper monocoque bulkhead -> lower wheel upright!)
    addStrut(
      frontGrp,
      `Susp_F_Pushrod_${sTag}`,
      new THREE.Vector3(side * 0.168, 0.468, fz + 0.04),
      new THREE.Vector3(uprightX, 0.258, fz + 0.045),
      0.036,
      0.016,
      mats.carbonAero,
    );

    // Steering tie-rod link
    addStrut(
      frontGrp,
      `Susp_F_TieRod_${sTag}`,
      new THREE.Vector3(side * 0.16, 0.365, fz - 0.14),
      new THREE.Vector3(uprightX, 0.36, fz - 0.065),
      0.032,
      0.014,
      mats.titaniumMetal,
    );
  }
  group.add(frontGrp);

  // REAR SUSPENSION (Pull-rod!)
  const rearGrp = new THREE.Group();
  rearGrp.name = 'Rear_Suspension';

  for (const side of [1, -1] as const) {
    const sTag = side === 1 ? 'L' : 'R';
    const rz = SF24_STATIONS.rearAxleZ; // -1.74
    const uprightX = side * (SF24_STATIONS.rearWheelX - 0.21);

    // Upper wishbone (anti-squat)
    const upUpright = new THREE.Vector3(uprightX, 0.485, rz);
    addStrut(
      rearGrp,
      `Susp_R_UpperFwd_${sTag}`,
      new THREE.Vector3(side * 0.16, 0.435, rz + 0.30),
      upUpright,
      0.068,
      0.018,
    );
    addStrut(
      rearGrp,
      `Susp_R_UpperRear_${sTag}`,
      new THREE.Vector3(side * 0.115, 0.40, rz - 0.24),
      upUpright,
      0.068,
      0.018,
    );

    // Lower wishbone
    const lowUpright = new THREE.Vector3(uprightX, 0.238, rz);
    addStrut(
      rearGrp,
      `Susp_R_LowerFwd_${sTag}`,
      new THREE.Vector3(side * 0.15, 0.205, rz + 0.28),
      lowUpright,
      0.074,
      0.02,
    );
    addStrut(
      rearGrp,
      `Susp_R_LowerRear_${sTag}`,
      new THREE.Vector3(side * 0.11, 0.22, rz - 0.28),
      lowUpright,
      0.074,
      0.02,
    );

    // Diagonal PULL-ROD (lower gearbox keel -> upper rear upright!)
    addStrut(
      rearGrp,
      `Susp_R_Pullrod_${sTag}`,
      new THREE.Vector3(side * 0.125, 0.225, rz + 0.08),
      new THREE.Vector3(uprightX, 0.468, rz + 0.03),
      0.034,
      0.016,
      mats.carbonAero,
    );

    // Rear Driveshaft axle (streamlined fairing around CV halfshaft)
    addStrut(
      rearGrp,
      `Susp_R_Driveshaft_${sTag}`,
      new THREE.Vector3(side * 0.12, 0.335, rz),
      new THREE.Vector3(uprightX, 0.36, rz),
      0.044,
      0.026,
      mats.titaniumMetal,
    );
  }
  group.add(rearGrp);

  return group;
}
