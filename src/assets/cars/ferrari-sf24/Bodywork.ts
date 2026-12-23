import * as THREE from 'three';
import {
  buildLoftGeometry,
  buildSweptTubeGeometry,
  ensureOutwardNormals,
  makeSuperellipseSection,
  mirrorGeometryX,
  sampleProfile,
} from './geometryUtils';
import type { SF24MaterialsBundle } from './Materials';
import { SF24_STATIONS } from './VehicleConfig';
import type { QualityLevel } from '../types';

export interface BodyworkBuild {
  group: THREE.Group;
  monocoque: THREE.Group;
  nose: THREE.Group;
  sidepodLeft: THREE.Group;
  sidepodRight: THREE.Group;
  engineCover: THREE.Group;
  liveryStripes: THREE.Object3D[];
}

export function buildSF24Bodywork(
  mats: SF24MaterialsBundle,
  quality: QualityLevel,
): BodyworkBuild {
  const group = new THREE.Group();
  group.name = 'Body';

  const seg = quality === 'low' ? 20 : quality === 'medium' ? 28 : 36;
  const alongSeg = quality === 'low' ? 20 : quality === 'medium' ? 32 : 44;
  const liveryStripes: THREE.Object3D[] = [];

  // ---------------------------------------------------------------------------
  // 1. MONOCOQUE (with TRUE open cockpit cutout & carbon survival cell interior)
  // ---------------------------------------------------------------------------
  const monocoque = new THREE.Group();
  monocoque.name = 'Monocoque';

  // Forward monocoque section (front bulkhead z=+1.38 to cockpit front z=+0.66)
  const monoFwdSections: THREE.Vector3[][] = [];
  const zFwdStart = 1.4;
  const zFwdEnd = 0.64;
  const fwdRows = quality === 'low' ? 10 : 18;
  for (let i = 0; i <= fwdRows; i++) {
    const t = i / fwdRows;
    const z = THREE.MathUtils.lerp(zFwdStart, zFwdEnd, t);
    const halfW = sampleProfile(
      [
        [0.64, 0.275],
        [0.95, 0.255],
        [1.18, 0.232],
        [1.4, 0.202],
      ],
      z,
    );
    const topY = sampleProfile(
      [
        [0.64, 0.605],
        [0.95, 0.568],
        [1.22, 0.525],
        [1.4, 0.488],
      ],
      z,
    );
    const botY = sampleProfile(
      [
        [0.64, 0.088],
        [1.05, 0.092],
        [1.4, 0.145],
      ],
      z,
    );
    const cy = (topY + botY) * 0.5;
    monoFwdSections.push(
      makeSuperellipseSection({
        cy,
        z,
        halfWidth: halfW,
        heightTop: topY - cy,
        heightBottom: cy - botY,
        nTop: 2.35,
        nBottom: 3.1,
        segments: seg,
        bottomWidthFactor: 0.78,
      }),
    );
  }
  const monoFwdGeo = buildLoftGeometry(monoFwdSections, {
    closed: true,
    capStart: true,
    capEnd: true,
    metricUV: true,
  });
  ensureOutwardNormals(monoFwdGeo);
  const monoFwdMesh = new THREE.Mesh(monoFwdGeo, mats.bodyRed);
  monoFwdMesh.name = 'Monocoque_Forward';
  monoFwdMesh.castShadow = true;
  monoFwdMesh.receiveShadow = true;
  monoFwdMesh.userData.selectParent = true;
  monocoque.add(monoFwdMesh);

  // Cockpit side walls (sculpted U-shaped open monocoque cheeks left/right: z=+0.66 to z=-0.16)
  // Built as extruded smooth curved side walls so the cockpit cavity is GENUINELY open!
  const buildCockpitSideWall = (side: 1 | -1) => {
    const sections: THREE.Vector3[][] = [];
    const rows = quality === 'low' ? 10 : 18;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const z = THREE.MathUtils.lerp(0.66, -0.16, t);
      const outerX = sampleProfile(
        [
          [-0.16, 0.285],
          [0.05, 0.292],
          [0.35, 0.286],
          [0.66, 0.275],
        ],
        z,
      );
      const innerX = sampleProfile(
        [
          [-0.16, 0.165],
          [0.02, 0.212],
          [0.25, 0.228],
          [0.48, 0.212],
          [0.66, 0.125],
        ],
        z,
      );
      const rimY = sampleProfile(
        [
          [-0.16, 0.655],
          [0.02, 0.602],
          [0.3, 0.562],
          [0.52, 0.585],
          [0.66, 0.605],
        ],
        z,
      );
      const botY = 0.088;
      // 12-point cross-section wrapping outer lower -> outer flank -> shoulder -> rim top -> inner wall -> floor
      const loop: THREE.Vector3[] = [
        new THREE.Vector3(side * (innerX - 0.02), botY, z),
        new THREE.Vector3(side * (outerX * 0.86), botY, z),
        new THREE.Vector3(side * (outerX * 0.96), botY + 0.08, z),
        new THREE.Vector3(side * outerX, botY + 0.22, z),
        new THREE.Vector3(side * (outerX * 0.985), rimY - 0.08, z),
        new THREE.Vector3(side * (outerX * 0.92), rimY - 0.015, z),
        new THREE.Vector3(side * THREE.MathUtils.lerp(innerX, outerX, 0.55), rimY + 0.008, z),
        new THREE.Vector3(side * (innerX + 0.015), rimY - 0.004, z),
        new THREE.Vector3(side * innerX, rimY - 0.04, z),
        new THREE.Vector3(side * (innerX - 0.005), botY + 0.12, z),
      ];
      if (side === -1) loop.reverse();
      sections.push(loop);
    }
    const geo = buildLoftGeometry(sections, {
      closed: true,
      capStart: true,
      capEnd: true,
      metricUV: true,
    });
    ensureOutwardNormals(geo, new THREE.Vector3(side * 0.23, 0.35, 0.25));
    return geo;
  };

  const cheekL = new THREE.Mesh(buildCockpitSideWall(1), mats.bodyRed);
  cheekL.name = 'Monocoque_Cockpit_Wall_L';
  cheekL.castShadow = true;
  cheekL.receiveShadow = true;
  cheekL.userData.selectParent = true;
  const cheekR = new THREE.Mesh(buildCockpitSideWall(-1), mats.bodyRed);
  cheekR.name = 'Monocoque_Cockpit_Wall_R';
  cheekR.castShadow = true;
  cheekR.receiveShadow = true;
  cheekR.userData.selectParent = true;
  monocoque.add(cheekL, cheekR);

  // Dark carbon inner cockpit floor & front/rear bulkheads so cavity looks deep and real
  const tubFloor = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.05, 0.88),
    mats.cockpitInterior,
  );
  tubFloor.position.set(0, 0.11, 0.25);
  tubFloor.name = 'Cockpit_Tub_Floor';
  tubFloor.userData.selectParent = true;
  monocoque.add(tubFloor);

  const frontBulkhead = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.36, 0.04),
    mats.cockpitInterior,
  );
  frontBulkhead.position.set(0, 0.29, 0.64);
  frontBulkhead.userData.selectParent = true;
  monocoque.add(frontBulkhead);

  const innerWallGeo = new THREE.BoxGeometry(0.024, 0.39, 0.76);
  const innerWallL = new THREE.Mesh(innerWallGeo, mats.cockpitInterior);
  innerWallL.position.set(0.212, 0.31, 0.25);
  const innerWallR = new THREE.Mesh(innerWallGeo, mats.cockpitInterior);
  innerWallR.position.set(-0.212, 0.31, 0.25);
  innerWallL.userData.selectParent = true;
  innerWallR.userData.selectParent = true;
  monocoque.add(innerWallL, innerWallR);

  // Cockpit edge padding / coaming (dark carbon/black padded rim)
  const buildPadding = (side: 1 | -1) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 0.604, 0.61),
      new THREE.Vector3(side * 0.215, 0.586, 0.48),
      new THREE.Vector3(side * 0.232, 0.564, 0.28),
      new THREE.Vector3(side * 0.218, 0.596, 0.04),
      new THREE.Vector3(side * 0.165, 0.644, -0.14),
    ]);
    const geo = buildSweptTubeGeometry(
      curve,
      (t) => ({ rx: 0.022 + 0.004 * t, ry: 0.018 }),
      20,
      10,
    );
    const mesh = new THREE.Mesh(geo, mats.cockpitInterior);
    mesh.name = side === 1 ? 'Cockpit_Padding_L' : 'Cockpit_Padding_R';
    mesh.castShadow = true;
    mesh.userData.selectParent = true;
    return mesh;
  };
  monocoque.add(buildPadding(1), buildPadding(-1));

  // Rear headrest surround & survival cell bridge behind cockpit
  const headRestBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.17, 0.09),
    mats.cockpitInterior,
  );
  headRestBack.position.set(0, 0.57, -0.13);
  headRestBack.rotation.x = -0.18;
  headRestBack.userData.selectParent = true;
  monocoque.add(headRestBack);

  // Pitot sensor mast on top of front monocoque vanity panel
  const pitotBase = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.068, 8), mats.titaniumMetal);
  pitotBase.position.set(0, 0.575, 1.12);
  pitotBase.rotation.x = -0.15;
  const pitotTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.045, 8), mats.titaniumMetal);
  pitotTip.position.set(0, 0.608, 1.14);
  pitotTip.rotation.x = Math.PI / 2;
  pitotBase.userData.selectParent = true;
  pitotTip.userData.selectParent = true;
  monocoque.add(pitotBase, pitotTip);

  // Tiny metallic vanity panel seam & fasteners (real SF-24 nose-to-chassis seam!)
  const seamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.185, 0.445, 1.38),
    new THREE.Vector3(-0.11, 0.48, 1.385),
    new THREE.Vector3(0, 0.49, 1.388),
    new THREE.Vector3(0.11, 0.48, 1.385),
    new THREE.Vector3(0.185, 0.445, 1.38),
  ]);
  const seamGeo = new THREE.TubeGeometry(seamCurve, 16, 0.0022, 6, false);
  const seamMesh = new THREE.Mesh(seamGeo, mats.carbonMatte);
  seamMesh.name = 'Nose_Chassis_Seam';
  seamMesh.userData.selectParent = true;
  monocoque.add(seamMesh);

  // Signature SF-24 double white (inner) + yellow (outer) stripe hugged flush onto nose -> monocoque -> cockpit rim!
  const buildCockpitStripePair = (side: 1 | -1) => {
    const grp = new THREE.Group();
    grp.name = side === 1 ? 'Stripe_NoseCockpit_L' : 'Stripe_NoseCockpit_R';
    const whitePts = [
      new THREE.Vector3(side * 0.072, 0.250, 2.40),
      new THREE.Vector3(side * 0.105, 0.345, 2.02),
      new THREE.Vector3(side * 0.142, 0.432, 1.62),
      new THREE.Vector3(side * 0.172, 0.486, 1.32),
      new THREE.Vector3(side * 0.200, 0.525, 1.00),
      new THREE.Vector3(side * 0.228, 0.562, 0.72),
      new THREE.Vector3(side * 0.252, 0.578, 0.46),
      new THREE.Vector3(side * 0.264, 0.562, 0.22),
      new THREE.Vector3(side * 0.246, 0.618, -0.08),
    ];
    const yellowPts = whitePts.map(
      (p) => new THREE.Vector3(p.x + side * 0.011, p.y - 0.009, p.z),
    );
    const wGeo = buildSweptTubeGeometry(
      new THREE.CatmullRomCurve3(whitePts),
      () => ({ rx: 0.0075, ry: 0.003 }),
      40,
      8,
    );
    const yGeo = buildSweptTubeGeometry(
      new THREE.CatmullRomCurve3(yellowPts),
      () => ({ rx: 0.0075, ry: 0.003 }),
      40,
      8,
    );
    const wMesh = new THREE.Mesh(wGeo, mats.stripeWhite);
    const yMesh = new THREE.Mesh(yGeo, mats.stripeYellow);
    wMesh.userData.selectParent = true;
    yMesh.userData.selectParent = true;
    grp.add(wMesh, yMesh);
    liveryStripes.push(grp);
    return grp;
  };
  monocoque.add(buildCockpitStripePair(1), buildCockpitStripePair(-1));

  group.add(monocoque);

  // ---------------------------------------------------------------------------
  // 2. NOSE ASSEMBLY (long tapered rounded-blunt SF-24 nose ending on Element 2)
  // ---------------------------------------------------------------------------
  const nose = new THREE.Group();
  nose.name = 'Nose';

  const noseRows = quality === 'low' ? 14 : 26;
  const noseSections: THREE.Vector3[][] = [];
  for (let i = 0; i <= noseRows; i++) {
    const t = i / noseRows;
    const z = THREE.MathUtils.lerp(SF24_STATIONS.noseTipZ, 1.38, t);
    // SF-24 has a moderately wide nose tapering to a smooth rounded-blunt tip!
    const halfW = sampleProfile(
      [
        [1.38, 0.204],
        [1.72, 0.175],
        [2.05, 0.142],
        [2.38, 0.106],
        [2.60, 0.078],
        [2.70, 0.056],
        [2.74, 0.022],
      ],
      z,
    );
    const topY = sampleProfile(
      [
        [1.38, 0.490],
        [1.72, 0.432],
        [2.05, 0.362],
        [2.38, 0.278],
        [2.60, 0.215],
        [2.70, 0.184],
        [2.74, 0.158],
      ],
      z,
    );
    const botY = sampleProfile(
      [
        [1.38, 0.148],
        [1.72, 0.142],
        [2.05, 0.136],
        [2.38, 0.132],
        [2.60, 0.130],
        [2.74, 0.136],
      ],
      z,
    );
    const cy = (topY + botY) * 0.5;
    noseSections.push(
      makeSuperellipseSection({
        cy,
        z,
        halfWidth: halfW,
        heightTop: Math.max(0.012, topY - cy),
        heightBottom: Math.max(0.01, cy - botY),
        nTop: 2.3 + (1 - t) * 0.3,
        nBottom: 2.7,
        segments: seg,
        bottomWidthFactor: 0.92,
      }),
    );
  }
  const noseGeo = buildLoftGeometry(noseSections, {
    closed: true,
    capStart: true,
    capEnd: true,
    metricUV: true,
  });
  ensureOutwardNormals(noseGeo);
  const noseMesh = new THREE.Mesh(noseGeo, mats.bodyRed);
  noseMesh.name = 'Nose_Cone';
  noseMesh.castShadow = true;
  noseMesh.receiveShadow = true;
  noseMesh.userData.selectParent = true;
  nose.add(noseMesh);

  // Subtle nose camera pods (left & right, black carbon + glass lens)
  const buildNoseCam = (side: 1 | -1) => {
    const camGrp = new THREE.Group();
    camGrp.name = side === 1 ? 'Nose_Camera_L' : 'Nose_Camera_R';
    const stalk = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.018, 0.055),
      mats.carbonAero,
    );
    stalk.position.set(side * 0.135, 0.255, 2.28);
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.02, 0.075, 10),
      mats.carbonAero,
    );
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 0.172, 0.255, 2.28);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.01, 10), mats.mirrorGlass);
    lens.position.set(side * 0.172, 0.255, 2.319);
    [stalk, pod, lens].forEach((m) => (m.userData.selectParent = true));
    camGrp.add(stalk, pod, lens);
    return camGrp;
  };
  nose.add(buildNoseCam(1), buildNoseCam(-1));

  // Small surface fasteners along nose vanity seam
  const fastenerGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.003, 6);
  const fastenerPositions: Array<[number, number, number]> = [
    [0.09, 0.483, 1.40],
    [-0.09, 0.483, 1.40],
    [0.0, 0.491, 1.405],
    [0.08, 0.415, 1.75],
    [-0.08, 0.415, 1.75],
    [0.055, 0.305, 2.25],
    [-0.055, 0.305, 2.25],
  ];
  for (const [fx, fy, fz] of fastenerPositions) {
    const bolt = new THREE.Mesh(fastenerGeo, mats.boltMetal);
    bolt.position.set(fx, fy, fz);
    bolt.rotation.x = 0.26;
    bolt.userData.selectParent = true;
    nose.add(bolt);
  }

  // NACA duct / driver cooling slot right on nose tip top
  const nacaLip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.008, 0.032), mats.cockpitInterior);
  nacaLip.position.set(0, 0.176, 2.66);
  nacaLip.rotation.x = 0.22;
  nacaLip.userData.selectParent = true;
  nose.add(nacaLip);

  group.add(nose);

  // ---------------------------------------------------------------------------
  // 3. SIDEPODS (REAL open letterbox inlet, prominent red lower lip "underbite",
  //    deep black carbon undercut, smooth downwash ramp, 4 cooling louvers)
  // ---------------------------------------------------------------------------
  const buildSidepod = (side: 1 | -1): THREE.Group => {
    const podGrp = new THREE.Group();
    podGrp.name = side === 1 ? 'Sidepod_Left' : 'Sidepod_Right';

    // Outer sculpted sidepod body loft (from inlet z=+0.70 tapering back to coke bottle z=-1.36)
    const podRows = quality === 'low' ? 14 : 26;
    const podSections: THREE.Vector3[][] = [];
    for (let i = 0; i <= podRows; i++) {
      const t = i / podRows;
      const z = THREE.MathUtils.lerp(0.68, -1.38, t);

      // Prominent SF-24 wide shoulder tapering steeply toward rear coke-bottle
      const outerX = sampleProfile(
        [
          [-1.38, 0.25],
          [-1.08, 0.36],
          [-0.75, 0.505],
          [-0.35, 0.645],
          [0.10, 0.722],
          [0.45, 0.742],
          [0.68, 0.705],
        ],
        z,
      );
      const innerX = sampleProfile(
        [
          [-1.38, 0.13],
          [-0.90, 0.17],
          [-0.25, 0.215],
          [0.35, 0.235],
          [0.68, 0.24],
        ],
        z,
      );
      // Smooth downwash ramp top profile (NO deep bathtub gully, faithful to SF-24!)
      const topY = sampleProfile(
        [
          [-1.38, 0.255],
          [-1.08, 0.33],
          [-0.72, 0.425],
          [-0.32, 0.495],
          [0.12, 0.538],
          [0.48, 0.545],
          [0.68, 0.515],
        ],
        z,
      );
      // Deep undercut at front rising smoothly into sculpted flank toward rear
      const botOuterY = sampleProfile(
        [
          [-1.38, 0.105],
          [-1.0, 0.11],
          [-0.55, 0.135],
          [-0.10, 0.185],
          [0.25, 0.265],
          [0.52, 0.335],
          [0.68, 0.372],
        ],
        z,
      );
      const botInnerY = sampleProfile(
        [
          [-1.38, 0.085],
          [-0.65, 0.095],
          [0.10, 0.105],
          [0.68, 0.115],
        ],
        z,
      );

      // Build organic curved sidepod cross-section (16 pts)
      const cx = (innerX + outerX) * 0.5;
      const hw = (outerX - innerX) * 0.5;
      const cy = (botOuterY + topY) * 0.5;
      const ht = Math.max(0.04, topY - cy);
      const hb = Math.max(0.04, cy - botOuterY);

      const ring: THREE.Vector3[] = [];
      const nPts = 20;
      for (let j = 0; j < nPts; j++) {
        const theta = (j / nPts) * Math.PI * 2;
        const ct = Math.cos(theta);
        const st = Math.sin(theta);
        const isTop = st >= 0;
        const nExp = isTop ? 2.6 : 2.3;
        const sx = Math.sign(ct) * Math.pow(Math.abs(ct), 2 / nExp);
        const sy = Math.sign(st) * Math.pow(Math.abs(st), 2 / nExp);

        let x = cx + sx * hw;
        let y = cy + (isTop ? sy * ht : sy * hb);

        // Carve dramatic SF-24 underbite curve on lower-outer underside
        if (!isTop && sx > 0) {
          y = THREE.MathUtils.lerp(botInnerY, botOuterY, 0.38 + 0.62 * Math.pow(sx, 0.72));
        }
        // Subtle crown along upper shoulder
        if (isTop) {
          const shoulderT = Math.abs(sx);
          y -= 0.028 * Math.pow(shoulderT, 2.2);
          // Slight inward roll at inner wall to meet monocoque cleanly
          if (sx < -0.5) x -= 0.015;
        }

        ring.push(new THREE.Vector3(side * x, y, z));
      }
      if (side === -1) ring.reverse();
      podSections.push(ring);
    }

    const podGeo = buildLoftGeometry(podSections, {
      closed: true,
      capStart: false, // OPEN front inlet — recessed dark duct placed inside!
      capEnd: true,
      metricUV: true,
      subdivideAlong: alongSeg,
    });
    ensureOutwardNormals(podGeo, new THREE.Vector3(side * 0.45, 0.36, -0.25));
    const podMesh = new THREE.Mesh(podGeo, mats.bodyRed);
    podMesh.name = side === 1 ? 'Sidepod_Shell_L' : 'Sidepod_Shell_R';
    podMesh.castShadow = true;
    podMesh.receiveShadow = true;
    podMesh.userData.selectParent = true;
    podGrp.add(podMesh);

    // REAL protruding SF-24 lower inlet lip ("underbite") extending well ahead of recessed upper lip!
    const lipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.24, 0.365, 0.745),
      new THREE.Vector3(side * 0.44, 0.368, 0.768),
      new THREE.Vector3(side * 0.62, 0.376, 0.745),
      new THREE.Vector3(side * 0.715, 0.398, 0.675),
      new THREE.Vector3(side * 0.708, 0.468, 0.615),
    ]);
    const lowerLipGeo = buildSweptTubeGeometry(
      lipCurve,
      (t) => ({
        rx: 0.022 + 0.008 * Math.sin(t * Math.PI),
        ry: 0.014,
        flattenBottom: 0.35,
      }),
      20,
      10,
    );
    const lowerLip = new THREE.Mesh(lowerLipGeo, mats.bodyRed);
    lowerLip.name = side === 1 ? 'Sidepod_Lower_Lip_L' : 'Sidepod_Lower_Lip_R';
    lowerLip.castShadow = true;
    lowerLip.userData.selectParent = true;
    podGrp.add(lowerLip);

    // Upper recessed inlet hood lip
    const upperLipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.25, 0.502, 0.688),
      new THREE.Vector3(side * 0.46, 0.508, 0.692),
      new THREE.Vector3(side * 0.64, 0.498, 0.665),
      new THREE.Vector3(side * 0.708, 0.468, 0.615),
    ]);
    const upperLipGeo = buildSweptTubeGeometry(
      upperLipCurve,
      () => ({ rx: 0.018, ry: 0.012 }),
      16,
      10,
    );
    const upperLip = new THREE.Mesh(upperLipGeo, mats.bodyRed);
    upperLip.name = side === 1 ? 'Sidepod_Upper_Lip_L' : 'Sidepod_Upper_Lip_R';
    upperLip.castShadow = true;
    upperLip.userData.selectParent = true;
    podGrp.add(upperLip);

    // Deep recessed radiator cavity & dark radiator core mesh inside opening (NO protruding box!)
    const ductInner = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.102, 0.16),
      mats.cockpitInterior,
    );
    ductInner.position.set(side * 0.455, 0.435, 0.40);
    ductInner.rotation.y = side * -0.14;
    ductInner.userData.selectParent = true;
    podGrp.add(ductInner);

    // Inner radiator vertical intake splitter vane tucked cleanly inside opening
    const splitter = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.098, 0.10),
      mats.carbonAero,
    );
    splitter.position.set(side * 0.465, 0.435, 0.47);
    splitter.userData.selectParent = true;
    podGrp.add(splitter);

    // Deep exposed BLACK CARBON undercut skirt connecting lower sidepod lip down to floor
    const undercutSections: THREE.Vector3[][] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const z = THREE.MathUtils.lerp(0.66, -1.25, t);
      const topX = sampleProfile(
        [
          [-1.25, 0.27],
          [-0.75, 0.48],
          [-0.20, 0.62],
          [0.35, 0.70],
          [0.66, 0.67],
        ],
        z,
      );
      const topY = sampleProfile(
        [
          [-1.25, 0.14],
          [-0.65, 0.16],
          [-0.10, 0.21],
          [0.35, 0.29],
          [0.66, 0.365],
        ],
        z,
      );
      const midX = sampleProfile(
        [
          [-1.25, 0.22],
          [-0.65, 0.32],
          [0.05, 0.38],
          [0.66, 0.34],
        ],
        z,
      );
      const botX = 0.22;
      const ring = [
        new THREE.Vector3(side * botX, 0.082, z),
        new THREE.Vector3(side * midX, THREE.MathUtils.lerp(0.082, topY, 0.42), z),
        new THREE.Vector3(side * topX, topY, z),
        new THREE.Vector3(side * (topX - 0.08), topY + 0.012, z),
        new THREE.Vector3(side * (midX - 0.04), THREE.MathUtils.lerp(0.082, topY, 0.45), z),
        new THREE.Vector3(side * (botX - 0.04), 0.082, z),
      ];
      if (side === -1) ring.reverse();
      undercutSections.push(ring);
    }
    const undercutGeo = buildLoftGeometry(undercutSections, {
      closed: true,
      capStart: true,
      capEnd: true,
      metricUV: true,
    });
    ensureOutwardNormals(undercutGeo, new THREE.Vector3(side * 0.45, 0.16, -0.25));
    const undercutMesh = new THREE.Mesh(undercutGeo, mats.carbonAero);
    undercutMesh.name = side === 1 ? 'Sidepod_Undercut_L' : 'Sidepod_Undercut_R';
    undercutMesh.castShadow = true;
    undercutMesh.receiveShadow = true;
    undercutMesh.userData.selectParent = true;
    podGrp.add(undercutMesh);

    // Sleek lower exposed black carbon flank band (flush & continuous along lower sidepod crease)
    const flankPts = [
      new THREE.Vector3(side * 0.668, 0.292, 0.50),
      new THREE.Vector3(side * 0.728, 0.272, 0.20),
      new THREE.Vector3(side * 0.692, 0.222, -0.15),
      new THREE.Vector3(side * 0.588, 0.178, -0.58),
      new THREE.Vector3(side * 0.432, 0.148, -1.00),
    ];
    const flankGeo = buildSweptTubeGeometry(
      new THREE.CatmullRomCurve3(flankPts),
      (t) => ({ rx: 0.014, ry: 0.042 * (1 - 0.35 * t) }),
      24,
      8,
    );
    const flankMesh = new THREE.Mesh(flankGeo, mats.carbonFiber);
    flankMesh.name = side === 1 ? 'Sidepod_Carbon_Flank_L' : 'Sidepod_Carbon_Flank_R';
    flankMesh.castShadow = true;
    flankMesh.userData.selectParent = true;
    podGrp.add(flankMesh);

    // Signature SF-24 double white (upper) + yellow (lower) stripe seated tightly on sidepod shoulder!
    const spStripeWhitePts = [
      new THREE.Vector3(side * 0.682, 0.342, 0.56),
      new THREE.Vector3(side * 0.722, 0.398, 0.28),
      new THREE.Vector3(side * 0.695, 0.435, -0.02),
      new THREE.Vector3(side * 0.618, 0.422, -0.38),
      new THREE.Vector3(side * 0.492, 0.380, -0.78),
      new THREE.Vector3(side * 0.345, 0.326, -1.12),
      new THREE.Vector3(side * 0.238, 0.272, -1.36),
    ];
    const spStripeYellowPts = spStripeWhitePts.map(
      (p) => new THREE.Vector3(p.x + side * 0.002, p.y - 0.022, p.z),
    );
    const spGrp = new THREE.Group();
    spGrp.name = side === 1 ? 'Stripe_Sidepod_L' : 'Stripe_Sidepod_R';
    const sw = new THREE.Mesh(
      buildSweptTubeGeometry(
        new THREE.CatmullRomCurve3(spStripeWhitePts),
        (t) => ({ rx: 0.008, ry: 0.0125 * (1 - 0.35 * t) }),
        34,
        8,
      ),
      mats.stripeWhite,
    );
    const sy = new THREE.Mesh(
      buildSweptTubeGeometry(
        new THREE.CatmullRomCurve3(spStripeYellowPts),
        (t) => ({ rx: 0.008, ry: 0.0125 * (1 - 0.35 * t) }),
        34,
        8,
      ),
      mats.stripeYellow,
    );
    sw.userData.selectParent = true;
    sy.userData.selectParent = true;
    spGrp.add(sw, sy);
    liveryStripes.push(spGrp);
    podGrp.add(spGrp);

    // Subtle forward sidepod intake SIS / winglet strake right behind front wheel
    const cobra = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.008, 0.28),
      mats.carbonAero,
    );
    cobra.position.set(side * 0.70, 0.505, 0.44);
    cobra.rotation.set(0.04, side * -0.15, side * -0.18);
    cobra.userData.selectParent = true;
    podGrp.add(cobra);

    // 4 angled black cooling louver gills on upper sidepod/engine cover shoulder!
    const louverMat = mats.cockpitInterior;
    for (let g = 0; g < 4; g++) {
      const gz = 0.05 - g * 0.135;
      const gx = sampleProfile(
        [
          [-0.45, 0.38],
          [0.05, 0.44],
        ],
        gz,
      );
      const gy = sampleProfile(
        [
          [-0.45, 0.485],
          [0.05, 0.532],
        ],
        gz,
      );
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.024), louverMat);
      louver.position.set(side * gx, gy, gz);
      louver.rotation.set(0.18, side * 0.35, side * -0.22);
      louver.userData.selectParent = true;
      podGrp.add(louver);
    }

    return podGrp;
  };

  const sidepodLeft = buildSidepod(1);
  const sidepodRight = buildSidepod(-1);
  group.add(sidepodLeft, sidepodRight);

  // ---------------------------------------------------------------------------
  // 4. ENGINE COVER (airbox w/ ears, T-cam, shark fin, rear cooling cannons, exhaust, rain light)
  // ---------------------------------------------------------------------------
  const engineCover = new THREE.Group();
  engineCover.name = 'Engine_Cover';

  const ecRows = quality === 'low' ? 14 : 26;
  const ecSections: THREE.Vector3[][] = [];
  for (let i = 0; i <= ecRows; i++) {
    const t = i / ecRows;
    const z = THREE.MathUtils.lerp(-0.12, -2.05, t);
    const halfW = sampleProfile(
      [
        [-2.05, 0.105],
        [-1.65, 0.175],
        [-1.25, 0.235],
        [-0.82, 0.265],
        [-0.38, 0.282],
        [-0.12, 0.285],
      ],
      z,
    );
    const topY = sampleProfile(
      [
        [-2.05, 0.335],
        [-1.72, 0.435],
        [-1.32, 0.565],
        [-0.88, 0.725],
        [-0.45, 0.885],
        [-0.22, 0.96],
        [-0.12, 0.935],
      ],
      z,
    );
    const botY = sampleProfile(
      [
        [-2.05, 0.16],
        [-1.65, 0.13],
        [-1.0, 0.10],
        [-0.12, 0.10],
      ],
      z,
    );
    const cy = (topY + botY) * 0.5;
    ecSections.push(
      makeSuperellipseSection({
        cy,
        z,
        halfWidth: halfW,
        heightTop: topY - cy,
        heightBottom: cy - botY,
        // Tighter top exponent makes roll hoop triangular-oval & sporty like SF-24!
        nTop: 1.85 + 0.35 * (1 - t),
        nBottom: 2.8,
        segments: seg,
        bottomWidthFactor: 0.94,
      }),
    );
  }
  const ecGeo = buildLoftGeometry(ecSections, {
    closed: true,
    capStart: false, // Open airbox intake at front!
    capEnd: true,
    metricUV: true,
    subdivideAlong: alongSeg,
  });
  ensureOutwardNormals(ecGeo, new THREE.Vector3(0, 0.5, -0.95));
  const ecMesh = new THREE.Mesh(ecGeo, mats.bodyRed);
  ecMesh.name = 'Engine_Cover_Body';
  ecMesh.castShadow = true;
  ecMesh.receiveShadow = true;
  ecMesh.userData.selectParent = true;
  engineCover.add(ecMesh);

  // Open roll-hoop airbox inlet recess + rounded lip!
  const airboxLipGeo = new THREE.TorusGeometry(0.112, 0.016, 12, 24);
  airboxLipGeo.scale(1.06, 0.92, 1.3);
  const airboxLip = new THREE.Mesh(airboxLipGeo, mats.bodyRed);
  airboxLip.position.set(0, 0.84, -0.135);
  airboxLip.rotation.x = 0.08;
  airboxLip.userData.selectParent = true;
  engineCover.add(airboxLip);

  const airboxRecess = new THREE.Mesh(
    new THREE.CylinderGeometry(0.098, 0.085, 0.22, 18),
    mats.cockpitInterior,
  );
  airboxRecess.rotation.x = Math.PI / 2;
  airboxRecess.position.set(0, 0.838, -0.22);
  airboxRecess.userData.selectParent = true;
  engineCover.add(airboxRecess);

  // Small horizontal airbox side winglets ("ears") verified on SF-24 launch car
  const earGeo = new THREE.BoxGeometry(0.095, 0.01, 0.08);
  const earL = new THREE.Mesh(earGeo, mats.bodyRed);
  earL.position.set(0.16, 0.865, -0.20);
  earL.rotation.z = -0.1;
  const earR = new THREE.Mesh(earGeo, mats.bodyRed);
  earR.position.set(-0.16, 0.865, -0.20);
  earR.rotation.z = 0.1;
  earL.userData.selectParent = true;
  earR.userData.selectParent = true;
  engineCover.add(earL, earR);

  // Black T-Cam pod atop airbox (launch car: black stalk & black bar)
  const tcamStalk = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.075, 0.11), mats.carbonAero);
  tcamStalk.position.set(0, 0.985, -0.20);
  const tcamBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.056), mats.carbonFiber);
  tcamBar.position.set(0, 1.022, -0.20);
  const tcamLensGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10);
  tcamLensGeo.rotateZ(Math.PI / 2);
  const tcamLensL = new THREE.Mesh(tcamLensGeo, mats.cockpitInterior);
  tcamLensL.position.set(0.138, 1.022, -0.20);
  const tcamLensR = new THREE.Mesh(tcamLensGeo, mats.cockpitInterior);
  tcamLensR.position.set(-0.138, 1.022, -0.20);
  [tcamStalk, tcamBar, tcamLensL, tcamLensR].forEach((m) => (m.userData.selectParent = true));
  engineCover.add(tcamStalk, tcamBar, tcamLensL, tcamLensR);

  // Sleek low all-red shark fin along spine (SF-24 launch spec: no stripes on fin)
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); // local x = -z
  finShape.lineTo(0.28, 0.89);
  finShape.lineTo(1.75, 0.72);
  finShape.lineTo(1.98, 0.56);
  finShape.lineTo(1.98, 0.34);
  finShape.lineTo(0.28, 0.55);
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  // Map Shape (x=rearward dist, y=height) -> World (x=lateral, y=height, z=-x)
  finGeo.translate(0, 0, -0.007);
  finGeo.rotateY(Math.PI / 2);
  const finMesh = new THREE.Mesh(finGeo, mats.bodyRed);
  finMesh.position.set(0, 0.0, 0.04);
  finMesh.name = 'Engine_Cover_Shark_Fin';
  finMesh.castShadow = true;
  finMesh.receiveShadow = true;
  finMesh.userData.selectParent = true;
  engineCover.add(finMesh);

  // Sculpted rear cooling exit cannon fairings blended cleanly out of engine cover shoulders
  const buildCoolingCannon = (side: 1 | -1) => {
    const cCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.12, 0.58, -0.58), // starts deeply embedded inside engine cover body!
      new THREE.Vector3(side * 0.17, 0.52, -0.96),
      new THREE.Vector3(side * 0.18, 0.45, -1.38),
      new THREE.Vector3(side * 0.135, 0.385, -1.84),
    ]);
    const cGeo = buildSweptTubeGeometry(
      cCurve,
      (t) => ({
        rx: 0.088 - 0.022 * t,
        ry: 0.084 - 0.028 * t,
        flattenBottom: 0.25,
      }),
      22,
      14,
    );
    const cannon = new THREE.Mesh(cGeo, mats.bodyRed);
    cannon.castShadow = true;
    cannon.userData.selectParent = true;

    const exitRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.064, 0.11, 14),
      mats.cockpitInterior,
    );
    exitRing.rotation.x = Math.PI / 2;
    exitRing.position.set(side * 0.135, 0.385, -1.85);
    exitRing.userData.selectParent = true;
    const grp = new THREE.Group();
    grp.add(cannon, exitRing);
    return grp;
  };
  engineCover.add(buildCoolingCannon(1), buildCoolingCannon(-1));

  // Rear gearbox casing & tapered carbon crash structure
  const gearboxSections = [
    makeSuperellipseSection({ cy: 0.28, z: -1.65, halfWidth: 0.145, heightTop: 0.13, heightBottom: 0.14, segments: 20 }),
    makeSuperellipseSection({ cy: 0.285, z: -2.05, halfWidth: 0.115, heightTop: 0.105, heightBottom: 0.115, segments: 20 }),
    makeSuperellipseSection({ cy: 0.295, z: -2.42, halfWidth: 0.088, heightTop: 0.08, heightBottom: 0.085, segments: 20 }),
    makeSuperellipseSection({ cy: 0.305, z: -2.68, halfWidth: 0.058, heightTop: 0.056, heightBottom: 0.06, segments: 20 }),
  ];
  const gbGeo = buildLoftGeometry(gearboxSections, { closed: true, capStart: true, capEnd: true, metricUV: true });
  ensureOutwardNormals(gbGeo);
  const gearbox = new THREE.Mesh(gbGeo, mats.carbonAero);
  gearbox.name = 'Gearbox_Crash_Structure';
  gearbox.castShadow = true;
  gearbox.userData.selectParent = true;
  engineCover.add(gearbox);

  // Single central Inconel exhaust tailpipe with heat shield collar
  const exhaustCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.072, 0.09, 20),
    mats.goldHeatShield,
  );
  exhaustCollar.rotation.x = Math.PI / 2 - 0.06;
  exhaustCollar.position.set(0, 0.425, -1.96);
  exhaustCollar.userData.selectParent = true;
  const exhaustPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.054, 0.058, 0.32, 20, 1, true),
    mats.exhaustMetal,
  );
  exhaustPipe.material.side = THREE.DoubleSide;
  exhaustPipe.rotation.x = Math.PI / 2 - 0.06;
  exhaustPipe.position.set(0, 0.432, -2.09);
  exhaustPipe.userData.selectParent = true;
  const exhaustInner = new THREE.Mesh(
    new THREE.CircleGeometry(0.052, 16),
    mats.cockpitInterior,
  );
  exhaustInner.position.set(0, 0.426, -1.99);
  exhaustInner.rotation.y = Math.PI;
  engineCover.add(exhaustCollar, exhaustPipe, exhaustInner);

  // Rectangular glowing FIA rain light mounted at tip of crash structure
  const rainHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.105, 0.036),
    mats.carbonAero,
  );
  rainHousing.position.set(0, 0.305, SF24_STATIONS.crashStructureTipZ + 0.01);
  rainHousing.userData.selectParent = true;
  const rainLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.082, 0.012),
    mats.rainLight,
  );
  rainLed.position.set(0, 0.305, SF24_STATIONS.crashStructureTipZ - 0.006);
  rainLed.userData.selectParent = true;
  engineCover.add(rainHousing, rainLed);

  group.add(engineCover);

  // Helper check to prevent unused import warning
  void mirrorGeometryX;

  return {
    group,
    monocoque,
    nose,
    sidepodLeft,
    sidepodRight,
    engineCover,
    liveryStripes,
  };
}
