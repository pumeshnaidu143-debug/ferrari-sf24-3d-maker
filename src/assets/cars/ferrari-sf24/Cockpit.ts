import * as THREE from 'three';
import { buildSweptTubeGeometry } from './geometryUtils';
import type { SF24MaterialsBundle } from './Materials';
import { buildSF24Halo } from './Halo';
import type { QualityLevel } from '../types';

export interface CockpitBuild {
  group: THREE.Group;
  halo: THREE.Group;
  seat: THREE.Group;
  steeringWheel: THREE.Group;
  mirrors: THREE.Group;
}

/**
 * Open, empty Ferrari SF-24 cockpit interior:
 * - Sculpted Alcantara/carbon bucket seat, side bolsters, padded headrest & 6-point harness straps
 * - High-detail butterfly F1 steering wheel w/ emissive telemetry LCD display, rotary dials, buttons, paddles
 * - Sculpted SF-24 side rear-view mirrors w/ reflective glass, dual stalks, and flow-conditioning vanes
 * - Halo protection structure mounted independently
 */
export function buildSF24Cockpit(
  mats: SF24MaterialsBundle,
  quality: QualityLevel,
): CockpitBuild {
  const group = new THREE.Group();
  group.name = 'Cockpit';

  // 1. Halo
  const halo = buildSF24Halo(mats, quality);
  group.add(halo);

  // 2. Sculpted Driver Seat (empty by default, ready for future optional driver asset)
  const seat = new THREE.Group();
  seat.name = 'Seat';

  const backShape = new THREE.Shape();
  backShape.moveTo(-0.155, 0);
  backShape.lineTo(0.155, 0);
  backShape.lineTo(0.175, 0.34);
  backShape.quadraticCurveTo(0.14, 0.43, 0.0, 0.435);
  backShape.quadraticCurveTo(-0.14, 0.43, -0.175, 0.34);
  backShape.closePath();

  const backGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  const seatBack = new THREE.Mesh(backGeo, mats.seatAlcantara);
  seatBack.position.set(0, 0.14, -0.02);
  seatBack.rotation.x = -0.58; // authentic reclined F1 driving posture!
  seatBack.userData.selectParent = true;
  seat.add(seatBack);

  // Seat base cushion & thigh bolster
  const seatPan = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.055, 0.38),
    mats.seatAlcantara,
  );
  seatPan.position.set(0, 0.155, 0.18);
  seatPan.rotation.x = 0.24;
  seatPan.userData.selectParent = true;
  seat.add(seatPan);

  // Side bolsters cradling driver shoulders/hips
  for (const side of [1, -1] as const) {
    const bolster = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.24, 0.26),
      mats.seatAlcantara,
    );
    bolster.position.set(side * 0.165, 0.28, 0.08);
    bolster.rotation.z = side * -0.12;
    bolster.userData.selectParent = true;
    seat.add(bolster);
  }

  // Headrest foam pad (dark FIA energy-absorbing material behind driver helmet area)
  const headrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.14, 0.045),
    mats.cockpitInterior,
  );
  headrest.position.set(0, 0.505, -0.085);
  headrest.rotation.x = -0.15;
  headrest.userData.selectParent = true;
  seat.add(headrest);

  // 6-point racing harness straps in Ferrari red (high visual payoff inside cockpit close-up!)
  const strapMat = new THREE.MeshStandardMaterial({
    color: '#b0121a',
    roughness: 0.92,
    metalness: 0.02,
  });
  for (const side of [1, -1] as const) {
    const shoulderCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.075, 0.44, -0.06),
      new THREE.Vector3(side * 0.072, 0.35, 0.05),
      new THREE.Vector3(side * 0.055, 0.22, 0.15),
    ]);
    const sMesh = new THREE.Mesh(
      buildSweptTubeGeometry(shoulderCurve, () => ({ rx: 0.022, ry: 0.005 }), 12, 8),
      strapMat,
    );
    sMesh.userData.selectParent = true;
    seat.add(sMesh);
  }
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.045, 0.022), mats.titaniumMetal);
  buckle.position.set(0, 0.225, 0.165);
  buckle.rotation.x = -0.4;
  buckle.userData.selectParent = true;
  seat.add(buckle);

  group.add(seat);

  // 3. F1 Butterfly Steering Wheel (detailed carbon body, glowing LCD, dials, buttons, paddles)
  const steeringWheel = new THREE.Group();
  steeringWheel.name = 'Steering_Wheel';
  steeringWheel.position.set(0, 0.455, 0.425);
  steeringWheel.rotation.x = -0.22; // angled toward driver

  // Steering column shaft disappearing into front bulkhead
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.26, 10),
    mats.titaniumMetal,
  );
  column.rotation.x = Math.PI / 2;
  column.position.set(0, 0, 0.13);
  column.userData.selectParent = true;
  steeringWheel.add(column);

  // Main butterfly carbon plate
  const plateShape = new THREE.Shape();
  plateShape.moveTo(-0.128, -0.058);
  plateShape.lineTo(-0.08, -0.072);
  plateShape.lineTo(0.08, -0.072);
  plateShape.lineTo(0.128, -0.058);
  plateShape.lineTo(0.14, 0.032);
  plateShape.lineTo(0.118, 0.068);
  plateShape.lineTo(-0.118, 0.068);
  plateShape.lineTo(-0.14, 0.032);
  plateShape.closePath();
  const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  const plate = new THREE.Mesh(plateGeo, mats.carbonFiber);
  plate.position.z = -0.009;
  plate.userData.selectParent = true;
  steeringWheel.add(plate);

  // Ergonomic side grips
  for (const side of [1, -1] as const) {
    const grip = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.016, 0.082, 5, 10),
      mats.seatAlcantara,
    );
    grip.position.set(side * 0.128, -0.012, -0.004);
    grip.rotation.z = side * -0.14;
    grip.userData.selectParent = true;
    steeringWheel.add(grip);

    // Carbon gearshift paddle on rear side
    const paddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.022, 0.005),
      mats.carbonAero,
    );
    paddle.position.set(side * 0.075, 0.015, 0.022);
    paddle.userData.selectParent = true;
    steeringWheel.add(paddle);
  }

  // Telemetry LCD display screen facing driver (-Z face!)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.112, 0.058), mats.dashDisplay);
  screen.position.set(0, 0.022, -0.0145);
  screen.rotation.y = Math.PI; // face driver looking +Z
  screen.userData.selectParent = true;
  steeringWheel.add(screen);

  // Multi-color rotary dials & push buttons facing driver
  const btnColors = ['#ff1744', '#ffd500', '#2979ff', '#00e676', '#ffffff', '#ff6d00'];
  const dialGeo = new THREE.CylinderGeometry(0.011, 0.012, 0.012, 10);
  dialGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const dial = new THREE.Mesh(
      dialGeo,
      new THREE.MeshStandardMaterial({ color: btnColors[i], roughness: 0.35, metalness: 0.3 }),
    );
    dial.position.set(-0.045 + i * 0.045, -0.036, -0.015);
    dial.userData.selectParent = true;
    steeringWheel.add(dial);
  }

  const btnGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.01, 8);
  btnGeo.rotateX(Math.PI / 2);
  const btnPos: Array<[number, number, string]> = [
    [-0.088, 0.035, '#ff1744'],
    [-0.088, 0.008, '#2979ff'],
    [-0.088, -0.022, '#00e676'],
    [0.088, 0.035, '#ffd500'],
    [0.088, 0.008, '#ff6d00'],
    [0.088, -0.022, '#ffffff'],
  ];
  for (const [bx, by, col] of btnPos) {
    const btn = new THREE.Mesh(
      btnGeo,
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, emissive: col, emissiveIntensity: 0.12 }),
    );
    btn.position.set(bx, by, -0.015);
    btn.userData.selectParent = true;
    steeringWheel.add(btn);
  }

  group.add(steeringWheel);

  // 4. Sculpted SF-24 Rear-View Mirrors (dual carbon stalks + upper flow conditioner vane)
  const mirrors = new THREE.Group();
  mirrors.name = 'Mirrors';

  const buildMirror = (side: 1 | -1) => {
    const mGrp = new THREE.Group();
    mGrp.name = side === 1 ? 'Mirror_Left' : 'Mirror_Right';

    // Aerodynamic teardrop mirror housing
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.056, 0.105),
      mats.bodyRed,
    );
    body.position.set(side * 0.455, 0.592, 0.495);
    body.rotation.set(0.04, side * -0.18, side * 0.06);
    body.castShadow = true;
    body.userData.selectParent = true;

    // Slight sculpted rounded outer cowl
    const cowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.026, 0.148, 12),
      mats.bodyRed,
    );
    cowl.rotation.z = Math.PI / 2;
    cowl.position.set(side * 0.455, 0.594, 0.535);
    cowl.rotation.y = side * -0.18;
    cowl.userData.selectParent = true;

    // Reflective mirror glass facing driver (-Z)
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.128, 0.044),
      mats.mirrorGlass,
    );
    glass.position.set(side * 0.448, 0.592, 0.44);
    glass.rotation.y = Math.PI + side * -0.18;
    glass.userData.selectParent = true;

    // Upper SF-24 aero arch bridge fairing over mirror pod
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.375, 0.625, 0.50),
      new THREE.Vector3(side * 0.455, 0.642, 0.50),
      new THREE.Vector3(side * 0.535, 0.62, 0.495),
    ]);
    const arch = new THREE.Mesh(
      buildSweptTubeGeometry(archCurve, () => ({ rx: 0.02, ry: 0.006 }), 10, 6),
      mats.carbonAero,
    );
    arch.userData.selectParent = true;

    // Lower vertical stalk anchoring solidly to sidepod upper hood (no floating mirrors!)
    const lowerStalk = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.115, 0.056),
      mats.carbonAero,
    );
    lowerStalk.position.set(side * 0.45, 0.545, 0.52);
    lowerStalk.rotation.y = side * -0.14;
    lowerStalk.castShadow = true;
    lowerStalk.userData.selectParent = true;

    // Inner horizontal stay anchoring solidly to monocoque cockpit cheek!
    const innerStalk = new THREE.Mesh(
      new THREE.BoxGeometry(0.165, 0.014, 0.052),
      mats.carbonAero,
    );
    innerStalk.position.set(side * 0.33, 0.585, 0.515);
    innerStalk.rotation.y = side * -0.12;
    innerStalk.castShadow = true;
    innerStalk.userData.selectParent = true;

    mGrp.add(body, cowl, glass, arch, lowerStalk, innerStalk);
    return mGrp;
  };
  mirrors.add(buildMirror(1), buildMirror(-1));
  group.add(mirrors);

  return { group, halo, seat, steeringWheel, mirrors };
}
