import * as THREE from 'three';
import {
  buildLoftGeometry,
  ensureOutwardNormals,
} from './geometryUtils';
import type { SF24MaterialsBundle } from './Materials';
import { SF24_STATIONS } from './VehicleConfig';
import type { QualityLevel } from '../types';

export interface FloorBuild {
  floorGroup: THREE.Group;
  diffuserGroup: THREE.Group;
}

/**
 * 2024 FIA Ground-Effect Underfloor & Venturi Diffuser.
 * Visible both top-side (edge wings, Venturi fences, rear tire cutouts)
 * and underside (plank/skid block, titanium wear skids, curved Venturi tunnels, 6 diffuser strakes).
 */
export function buildSF24Floor(
  mats: SF24MaterialsBundle,
  quality: QualityLevel,
): FloorBuild {
  const floorGroup = new THREE.Group();
  floorGroup.name = 'Floor';

  const diffuserGroup = new THREE.Group();
  diffuserGroup.name = 'Diffuser';

  // Main contoured floor deck (FIA max 1.60 m width between front & rear wheels)
  const shape = new THREE.Shape();
  // Coordinates in 2D shape: x = lateral X, y = world Z
  shape.moveTo(-0.22, 1.06); // bib front right
  shape.lineTo(0.22, 1.06); // bib front left
  shape.quadraticCurveTo(0.62, 0.96, 0.78, 0.72); // Venturi tunnel inlet flare
  shape.lineTo(0.80, 0.25); // max width outer edge
  shape.lineTo(0.79, -0.78);
  shape.quadraticCurveTo(0.76, -1.16, 0.62, -1.32); // sculpted rear cutout ahead of rear tire
  shape.lineTo(0.49, -1.38);
  shape.lineTo(0.48, -1.55); // feeds into diffuser
  shape.lineTo(-0.48, -1.55);
  shape.lineTo(-0.49, -1.38);
  shape.lineTo(-0.62, -1.32);
  shape.quadraticCurveTo(-0.76, -1.16, -0.79, -0.78);
  shape.lineTo(-0.80, 0.25);
  shape.lineTo(-0.78, 0.72);
  shape.quadraticCurveTo(-0.62, 0.96, -0.22, 1.06);
  shape.closePath();

  const floorGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.006,
    bevelSegments: quality === 'low' ? 1 : 2,
  });
  floorGeo.rotateX(-Math.PI / 2); // Shape (x,y)->(X, -Z), wait check sign!
  // Let's verify: rotateX(-PI/2) transforms (x, y, z) -> (x, z, -y). So invert shape y -> multiplyZ? Easier: rotateX(PI/2)!
  // rotateX(+PI/2): (x, y, z) -> (x, -z, y) -> shape y becomes +Z directly!
  const floorGeoFixed = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.006,
    bevelSegments: quality === 'low' ? 1 : 2,
  });
  floorGeoFixed.rotateX(Math.PI / 2);
  floorGeo.dispose();

  const floorMesh = new THREE.Mesh(floorGeoFixed, mats.carbonMatte);
  floorMesh.position.y = SF24_STATIONS.plankY + 0.044; // top ~0.086 m, underside ~0.064 m
  floorMesh.name = 'Floor_Main_Deck';
  floorMesh.castShadow = true;
  floorMesh.receiveShadow = true;
  floorMesh.userData.selectParent = true;
  floorGroup.add(floorMesh);

  // Central FIA Legal Plank / Skid Block (slightly lower than outer floor, w/ titanium skid pucks!)
  const plankGeo = new THREE.BoxGeometry(0.30, 0.012, 2.52);
  const plankMat = new THREE.MeshStandardMaterial({
    color: '#3e3226',
    roughness: 0.88,
    metalness: 0.05,
  });
  const plank = new THREE.Mesh(plankGeo, plankMat);
  plank.position.set(0, SF24_STATIONS.plankY + 0.006, -0.22);
  plank.name = 'Floor_FIA_Plank';
  plank.userData.selectParent = true;
  floorGroup.add(plank);

  // Titanium wear blocks along plank underside (spark producers!)
  const puckGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.004, 12);
  for (const pz of [0.82, 0.32, -0.22, -0.78, -1.24]) {
    const puck = new THREE.Mesh(puckGeo, mats.titaniumMetal);
    puck.position.set(0, SF24_STATIONS.plankY + 0.001, pz);
    puck.userData.selectParent = true;
    floorGroup.add(puck);
  }

  // Sculpted Venturi Tunnel Inlet Fences (4 curved vertical blades per side + upturned outer bargeboard!)
  const buildFences = (side: 1 | -1) => {
    const fGrp = new THREE.Group();
    fGrp.name = side === 1 ? 'Floor_Fences_L' : 'Floor_Fences_R';
    const fenceConfigs = [
      { bx: 0.30, zFront: 0.94, len: 0.38, h: 0.10 },
      { bx: 0.44, zFront: 0.88, len: 0.36, h: 0.105 },
      { bx: 0.58, zFront: 0.80, len: 0.34, h: 0.11 },
      { bx: 0.70, zFront: 0.68, len: 0.42, h: 0.13 },
    ];
    fenceConfigs.forEach(({ bx, zFront, len, h }, idx) => {
      const fenceShape = new THREE.Shape();
      // Shape x = Z offset from trailing edge, y = height
      fenceShape.moveTo(0, 0);
      fenceShape.lineTo(len, 0);
      fenceShape.quadraticCurveTo(len + 0.02, h * 0.55, len - 0.05, h);
      fenceShape.quadraticCurveTo(len * 0.35, h * 0.92, 0, h * 0.18);
      fenceShape.closePath();

      const bGeo = new THREE.ExtrudeGeometry(fenceShape, { depth: 0.008, bevelEnabled: false });
      bGeo.translate(0, 0, -0.004);
      bGeo.rotateY(-Math.PI / 2);
      const blade = new THREE.Mesh(bGeo, mats.carbonFiber);
      blade.position.set(side * bx, SF24_STATIONS.plankY + 0.056, zFront - len);
      blade.rotation.y = side * (0.1 + idx * 0.08);
      blade.castShadow = true;
      blade.userData.selectParent = true;
      fGrp.add(blade);
    });

    // Mid-floor longitudinal edge wing (signature 2024 F1 aero detail with metallic stays!)
    const edgeWing = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.014, 1.48),
      mats.carbonFiber,
    );
    edgeWing.position.set(side * 0.79, 0.092, -0.18);
    edgeWing.rotation.z = side * 0.24;
    edgeWing.castShadow = true;
    edgeWing.userData.selectParent = true;
    fGrp.add(edgeWing);

    // Metallic stay brackets holding the edge wing to main floor deck
    for (const sz of [0.35, -0.05, -0.45, -0.78]) {
      const stay = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.006, 0.012),
        mats.titaniumMetal,
      );
      stay.position.set(side * 0.77, 0.082, sz);
      stay.userData.selectParent = true;
      fGrp.add(stay);
    }

    // Small rear floor flick ("mouse-hole" scroll wing ahead of rear wheel)
    const flick = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.06, 0.22),
      mats.carbonAero,
    );
    flick.position.set(side * 0.64, 0.11, -1.24);
    flick.rotation.set(0.22, side * -0.28, side * -0.18);
    flick.userData.selectParent = true;
    fGrp.add(flick);

    return fGrp;
  };
  floorGroup.add(buildFences(1), buildFences(-1));

  // Front tea-tray / bib T-stay beneath monocoque nose-to-floor junction
  const bib = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.022, 0.34),
    mats.carbonAero,
  );
  bib.position.set(0, 0.072, 1.15);
  bib.rotation.x = -0.05;
  bib.userData.selectParent = true;
  floorGroup.add(bib);

  // ---------------------------------------------------------------------------
  // REAR DIFFUSER (rising curved dual-tunnel expansion ramp + 6 vertical strakes!)
  // ---------------------------------------------------------------------------
  const diffRows = 12;
  const diffSections: THREE.Vector3[][] = [];
  for (let i = 0; i <= diffRows; i++) {
    const t = i / diffRows;
    const z = THREE.MathUtils.lerp(-1.38, SF24_STATIONS.diffuserExitZ, t);
    // Smooth exponential upsweep matching real ground-effect Venturi expansion
    const bottomY = SF24_STATIONS.plankY + 0.028 + Math.pow(t, 1.85) * 0.225;
    const topY = bottomY + 0.036 + (1 - t) * 0.015;
    const hw = THREE.MathUtils.lerp(0.49, 0.495, t);
    // Subtle central keel arch + twin side tunnels
    const ring = [
      new THREE.Vector3(-hw, bottomY - 0.01, z),
      new THREE.Vector3(-hw * 0.55, bottomY + 0.018 * t, z),
      new THREE.Vector3(-0.08, bottomY, z),
      new THREE.Vector3(0.08, bottomY, z),
      new THREE.Vector3(hw * 0.55, bottomY + 0.018 * t, z),
      new THREE.Vector3(hw, bottomY - 0.01, z),
      new THREE.Vector3(hw, topY, z),
      new THREE.Vector3(0, topY + 0.015, z),
      new THREE.Vector3(-hw, topY, z),
    ];
    diffSections.push(ring);
  }
  const diffGeo = buildLoftGeometry(diffSections, {
    closed: true,
    capStart: true,
    capEnd: true,
    metricUV: true,
  });
  ensureOutwardNormals(diffGeo, new THREE.Vector3(0, 0.16, -1.9));
  const diffRamp = new THREE.Mesh(diffGeo, mats.carbonFiber);
  diffRamp.name = 'Diffuser_Expansion_Ramp';
  diffRamp.castShadow = true;
  diffRamp.receiveShadow = true;
  diffRamp.userData.selectParent = true;
  diffuserGroup.add(diffRamp);

  // Outer diffuser side walls rising smoothly
  for (const side of [1, -1] as const) {
    const wallShape = new THREE.Shape();
    wallShape.moveTo(0, 0.07); // z = -1.38
    wallShape.lineTo(1.04, 0.27); // z = -2.42
    wallShape.lineTo(1.04, 0.075);
    wallShape.lineTo(0, 0.068);
    wallShape.closePath();

    const wGeo = new THREE.ExtrudeGeometry(wallShape, { depth: 0.014, bevelEnabled: false });
    wGeo.translate(0, 0, -0.007);
    wGeo.rotateY(Math.PI / 2);
    const wMesh = new THREE.Mesh(wGeo, mats.carbonFiber);
    wMesh.position.set(side * 0.492, 0, -1.38);
    wMesh.castShadow = true;
    wMesh.userData.selectParent = true;
    diffuserGroup.add(wMesh);

    // 3 internal longitudinal diffuser strakes per side (6 total channels!)
    for (const sx of [0.16, 0.30, 0.42]) {
      const strakeShape = new THREE.Shape();
      strakeShape.moveTo(0.12, 0.078);
      strakeShape.lineTo(1.02, 0.268);
      strakeShape.lineTo(1.02, 0.11 + sx * 0.08);
      strakeShape.lineTo(0.12, 0.065);
      strakeShape.closePath();
      const sGeo = new THREE.ExtrudeGeometry(strakeShape, { depth: 0.009, bevelEnabled: false });
      sGeo.translate(0, 0, -0.0045);
      sGeo.rotateY(Math.PI / 2);
      const sMesh = new THREE.Mesh(sGeo, mats.carbonAero);
      sMesh.position.set(side * sx, 0, -1.38);
      sMesh.userData.selectParent = true;
      diffuserGroup.add(sMesh);
    }
  }

  return { floorGroup, diffuserGroup };
}
