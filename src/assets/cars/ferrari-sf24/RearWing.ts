import * as THREE from 'three';
import {
  buildWingElementGeometry,
  type WingSpanStation,
} from './geometryUtils';
import type { SF24MaterialsBundle } from './Materials';
import type { QualityLevel } from '../types';

export interface RearWingBuild {
  group: THREE.Group;
  drsFlapPivot: THREE.Group;
  drsFlapFrontFace: THREE.Mesh;
}

/**
 * 2024 Ferrari SF-24 Rear Wing + independent DRS Flap + dual-element Beam Wing.
 * Verified launch layout:
 * - Single central black carbon swan-neck pylon
 * - Lower curved black carbon mainplane
 * - Swept rounded black carbon endplates w/ vertical LED rain-light strips on trailing edge
 * - Upper DRS Flap: RED front face, BLACK carbon rear/underside w/ thin red trailing lip accent
 * - Real hinge pivot positioned at trailing edge for smooth reversible DRS opening
 */
export function buildSF24RearWing(
  mats: SF24MaterialsBundle,
  quality: QualityLevel,
): RearWingBuild {
  const group = new THREE.Group();
  group.name = 'Rear_Wing';

  const profileSamples = quality === 'low' ? 8 : quality === 'medium' ? 12 : 16;

  // Lower curved black carbon Mainplane (slightly spoon-shaped higher at center for SF-24 aero)
  const mainXs = [-0.495, -0.36, -0.18, 0, 0.18, 0.36, 0.495];
  const mainStations: WingSpanStation[] = mainXs.map((x) => {
    const ax = Math.abs(x) / 0.495;
    return {
      x,
      zLead: -2.18 - ax * 0.03,
      yLead: 0.675 + (1 - ax * ax) * 0.022,
      chord: 0.255 - ax * 0.025,
      aoaDeg: 22.0,
      thicknessRatio: 0.125,
      camber: -0.095,
    };
  });
  const mainGeo = buildWingElementGeometry(mainStations, profileSamples);
  const mainMesh = new THREE.Mesh(mainGeo, mats.carbonFiber);
  mainMesh.name = 'RW_Mainplane';
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;
  mainMesh.userData.selectParent = true;
  group.add(mainMesh);

  // Swept rounded 2024-style F1 Endplates (seamless transition from wide top down to beam wing!)
  const buildEndplate = (side: 1 | -1) => {
    const epGrp = new THREE.Group();
    epGrp.name = side === 1 ? 'RW_Endplate_L' : 'RW_Endplate_R';

    const shape = new THREE.Shape();
    // Shape x = local Z offset from -2.35, y = world Y
    shape.moveTo(-0.27, 0.90); // top trailing
    shape.lineTo(0.18, 0.90); // top leading
    shape.quadraticCurveTo(0.24, 0.89, 0.22, 0.72); // upper leading curve
    shape.quadraticCurveTo(0.16, 0.50, 0.14, 0.31); // narrow lower waist
    shape.lineTo(-0.18, 0.31); // bottom foot
    shape.quadraticCurveTo(-0.25, 0.34, -0.25, 0.52);
    shape.lineTo(-0.28, 0.78);
    shape.quadraticCurveTo(-0.285, 0.88, -0.27, 0.90);

    const epGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    epGeo.translate(0, 0, -0.007);
    // rotateY(-PI/2) maps 2D shape +X -> world +Z directly so -0.27 = trailing edge!
    epGeo.rotateY(-Math.PI / 2);
    const epMesh = new THREE.Mesh(epGeo, mats.carbonFiber);
    epMesh.position.set(side * 0.498, 0, -2.35);
    epMesh.castShadow = true;
    epMesh.receiveShadow = true;
    epMesh.userData.selectParent = true;
    epGrp.add(epMesh);

    // Subtle red top-edge accent lip aligned flush with endplate top curve
    const topLip = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.012, 0.43), mats.bodyRed);
    topLip.position.set(side * 0.498, 0.898, -2.395);
    topLip.userData.selectParent = true;
    epGrp.add(topLip);

    // Vertical FIA LED rain light strips flush on rear wing endplate trailing edges
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.20, 0.012), mats.rainLight);
    ledStrip.position.set(side * 0.498, 0.64, -2.608);
    ledStrip.rotation.x = -0.05;
    ledStrip.userData.selectParent = true;
    epGrp.add(ledStrip);

    // Outer upper titanium cap at DRS hinge joint
    const hingeCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.022, 10),
      mats.titaniumMetal,
    );
    hingeCap.rotation.z = Math.PI / 2;
    hingeCap.position.set(side * 0.502, 0.868, -2.575);
    hingeCap.userData.selectParent = true;
    epGrp.add(hingeCap);

    return epGrp;
  };
  group.add(buildEndplate(1), buildEndplate(-1));

  // Single Central Black Carbon Swan-Neck Pylon (verified SF-24 launch car!)
  const pylonShape = new THREE.Shape();
  // With rotateY(-PI/2): x=+Z offset from -2.22 -> +0.20 = gearbox forward, -0.22 = wing rear
  pylonShape.moveTo(0.24, 0.30); // mounts solidly to gearbox casing
  pylonShape.lineTo(0.05, 0.30);
  pylonShape.quadraticCurveTo(-0.02, 0.52, 0.05, 0.72);
  pylonShape.quadraticCurveTo(0.09, 0.82, -0.02, 0.835); // arches over top of mainplane
  pylonShape.lineTo(-0.18, 0.82);
  pylonShape.lineTo(-0.18, 0.765);
  pylonShape.quadraticCurveTo(0.0, 0.755, -0.04, 0.62);
  pylonShape.quadraticCurveTo(-0.09, 0.46, 0.24, 0.30);
  pylonShape.closePath();

  const pylonGeo = new THREE.ExtrudeGeometry(pylonShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  pylonGeo.translate(0, 0, -0.013);
  pylonGeo.rotateY(-Math.PI / 2);
  const pylon = new THREE.Mesh(pylonGeo, mats.carbonAero);
  pylon.position.set(0, 0, -2.22);
  pylon.name = 'RW_Swan_Neck_Pylon';
  pylon.castShadow = true;
  pylon.userData.selectParent = true;
  group.add(pylon);

  // DRS Actuator Pod housing on top-center behind pylon
  const actuator = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.022, 0.14, 6, 10),
    mats.carbonFiber,
  );
  actuator.rotation.x = Math.PI / 2 - 0.12;
  actuator.position.set(0, 0.835, -2.38);
  actuator.name = 'RW_DRS_Actuator_Pod';
  actuator.castShadow = true;
  actuator.userData.selectParent = true;
  group.add(actuator);

  // Dual-element Rear Beam Wing (between gearbox & diffuser / lower endplate feet)
  const beamXs = [-0.485, -0.32, -0.14, 0, 0.14, 0.32, 0.485];
  const beam1Stations: WingSpanStation[] = beamXs.map((x) => ({
    x,
    zLead: -2.18,
    yLead: 0.325,
    chord: 0.19,
    aoaDeg: 18,
    thicknessRatio: 0.11,
    camber: -0.075,
  }));
  const beam1 = new THREE.Mesh(
    buildWingElementGeometry(beam1Stations, 10),
    mats.carbonFiber,
  );
  beam1.name = 'RW_Beam_Wing_Lower';
  beam1.castShadow = true;
  beam1.userData.selectParent = true;
  group.add(beam1);

  const beam2Stations: WingSpanStation[] = beamXs.map((x) => ({
    x,
    zLead: -2.31,
    yLead: 0.415,
    chord: 0.165,
    aoaDeg: 26,
    thicknessRatio: 0.1,
    camber: -0.085,
  }));
  const beam2 = new THREE.Mesh(
    buildWingElementGeometry(beam2Stations, 10),
    mats.carbonFiber,
  );
  beam2.name = 'RW_Beam_Wing_Upper';
  beam2.castShadow = true;
  beam2.userData.selectParent = true;
  group.add(beam2);

  // ---------------------------------------------------------------------------
  // Independent DRS_Flap pivoted right at the trailing-edge hinge!
  // Leading edge lies at +Z relative to pivot -> negative rotation.x opens LE UP!
  // ---------------------------------------------------------------------------
  const drsPivotPos = new THREE.Vector3(0, 0.878, -2.575);
  const drsFlapPivot = new THREE.Group();
  drsFlapPivot.name = 'DRS_Flap';
  drsFlapPivot.position.copy(drsPivotPos);

  const flapXs = [-0.488, -0.32, -0.14, 0, 0.14, 0.32, 0.488];
  const flapStations: WingSpanStation[] = flapXs.map((x) => ({
    x,
    zLead: 0.215, // ahead of pivot
    yLead: -0.115, // sloped steeply down-forward relative to TE pivot
    chord: 0.245,
    aoaDeg: 32.0,
    thicknessRatio: 0.085,
    camber: -0.06,
  }));
  const flapGeo = buildWingElementGeometry(flapStations, profileSamples);
  const flapRearCarbon = new THREE.Mesh(flapGeo, mats.carbonFiber);
  flapRearCarbon.name = 'DRS_Flap_Carbon_Core';
  flapRearCarbon.castShadow = true;
  flapRearCarbon.receiveShadow = true;
  flapRearCarbon.userData.selectParent = true;
  drsFlapPivot.add(flapRearCarbon);

  // Painted RED front face overlay panel on DRS flap (authentic SF-24 red front face!)
  // Uses smooth slightly proud airfoil-matched shell so zero black carbon pokes through!
  const faceGeo = new THREE.PlaneGeometry(0.974, 0.245, 16, 8);
  const fPos = faceGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const u = fPos.getX(i); // -0.487 .. +0.487
    const v = fPos.getY(i); // -0.1225 .. +0.1225
    const tNorm = (v + 0.1225) / 0.245; // 0 = lower/LE, 1 = upper/TE
    const localY = THREE.MathUtils.lerp(-0.118, 0.008, tNorm) + Math.sin(tNorm * Math.PI) * 0.014;
    const localZ = THREE.MathUtils.lerp(0.218, 0.006, tNorm) + Math.sin(tNorm * Math.PI) * 0.022;
    fPos.setXYZ(i, u, localY, localZ);
  }
  faceGeo.computeVertexNormals();
  const drsFlapFrontFace = new THREE.Mesh(faceGeo, mats.bodyRed);
  drsFlapFrontFace.name = 'DRS_Flap_Red_FrontFace';
  drsFlapFrontFace.castShadow = true;
  drsFlapFrontFace.receiveShadow = true;
  drsFlapFrontFace.userData.selectParent = true;
  drsFlapPivot.add(drsFlapFrontFace);

  // Subtle thin red trailing-edge lip accent matching SF-24 launch car
  const gurneyLip = new THREE.Mesh(
    new THREE.BoxGeometry(0.976, 0.012, 0.012),
    mats.bodyRed,
  );
  gurneyLip.position.set(0, 0.011, 0.0);
  gurneyLip.userData.selectParent = true;
  drsFlapPivot.add(gurneyLip);

  return {
    group,
    drsFlapPivot,
    drsFlapFrontFace,
  };
}
