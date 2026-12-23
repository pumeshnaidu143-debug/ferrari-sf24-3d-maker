import * as THREE from 'three';
import {
  buildWingElementGeometry,
  type WingSpanStation,
} from './geometryUtils';
import type { SF24MaterialsBundle } from './Materials';
import { SF24_COLORS } from './VehicleConfig';
import type { QualityLevel } from '../types';

/**
 * 2024 Ferrari SF-24 4-element Front Wing assembly.
 * Verified launch layout:
 * - Element 1 (lowest mainplane): black carbon across full span, protruding center lip w/ Italian tricolor accent
 * - Element 2: red painted inner-to-mid span transitioning to black carbon near endplate
 * - Elements 3 & 4: full-span exposed black carbon with swept outwash arches
 * - Endplates: predominant red outer face w/ white upper edge accent, black carbon inner face & footplate
 * - Nose attaches cleanly to Element 2 just behind Element 1's leading edge
 */
export function buildSF24FrontWing(
  mats: SF24MaterialsBundle,
  quality: QualityLevel,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Front_Wing';

  const profileSamples = quality === 'low' ? 8 : quality === 'medium' ? 12 : 16;

  // Helper for symmetric span stations from -1.00 (right) to +1.00 (left)
  const buildElement = (
    name: string,
    mat: THREE.Material,
    def: (absX: number) => Omit<WingSpanStation, 'x'>,
  ) => {
    const xs = [-0.97, -0.82, -0.62, -0.38, -0.18, 0, 0.18, 0.38, 0.62, 0.82, 0.97];
    const stations: WingSpanStation[] = xs.map((x) => ({
      x,
      ...def(Math.abs(x)),
    }));
    const geo = buildWingElementGeometry(stations, profileSamples);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.selectParent = true;
    return mesh;
  };

  // Element 1 — Lowest Mainplane (full-span exposed black carbon)
  const el1 = buildElement('FW_Element_1_Mainplane', mats.carbonFiber, (ax) => {
    const sweep = Math.pow(ax, 1.35) * 0.25;
    const archY = Math.sin(THREE.MathUtils.clamp((ax - 0.12) / 0.85, 0, 1) * Math.PI) * 0.024;
    return {
      zLead: 2.84 - sweep,
      yLead: 0.088 + (ax < 0.18 ? -0.014 * (1 - ax / 0.18) : archY),
      chord: 0.24 - 0.045 * ax,
      aoaDeg: 7.5 + ax * 4.5,
      thicknessRatio: 0.11,
      camber: -0.075,
    };
  });
  group.add(el1);

  // Subtle Italian tricolore accent strip on Element 1 protruding center lip
  const triGrp = new THREE.Group();
  triGrp.name = 'FW_Center_Tricolore';
  const mkTri = (color: string, ox: number) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.012, 0.048),
      new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.08 }),
    );
    m.position.set(ox, 0.078, 2.828);
    m.rotation.x = 0.14;
    m.userData.selectParent = true;
    return m;
  };
  triGrp.add(
    mkTri(SF24_COLORS.italianGreen, -0.056),
    mkTri(SF24_COLORS.racingWhite, 0),
    mkTri(SF24_COLORS.italianRed, 0.056),
  );
  group.add(triGrp);

  // Element 2 — Split color (RED inner/mid span [-0.66..+0.66], BLACK carbon outboard tips!)
  const el2Def = (ax: number): Omit<WingSpanStation, 'x'> => {
    const sweep = Math.pow(ax, 1.32) * 0.24;
    const archY = Math.sin(THREE.MathUtils.clamp((ax - 0.08) / 0.9, 0, 1) * Math.PI) * 0.036;
    return {
      zLead: 2.66 - sweep,
      yLead: 0.125 + archY,
      chord: 0.195 - 0.03 * ax,
      aoaDeg: 13.5 + ax * 5.0,
      thicknessRatio: 0.105,
      camber: -0.085,
    };
  };
  const el2CenterStations = [-0.66, -0.45, -0.22, 0, 0.22, 0.45, 0.66].map((x) => ({
    x,
    ...el2Def(Math.abs(x)),
  }));
  const el2Red = new THREE.Mesh(
    buildWingElementGeometry(el2CenterStations, profileSamples),
    mats.bodyRed,
  );
  el2Red.name = 'FW_Element_2_Red';
  el2Red.castShadow = true;
  el2Red.receiveShadow = true;
  el2Red.userData.selectParent = true;
  group.add(el2Red);

  for (const side of [1, -1] as const) {
    const tipStations = [0.655, 0.80, 0.97].map((ax) => ({
      x: side * ax,
      ...el2Def(ax),
    }));
    if (side === -1) tipStations.reverse();
    const el2Tip = new THREE.Mesh(
      buildWingElementGeometry(tipStations, profileSamples),
      mats.carbonFiber,
    );
    el2Tip.name = side === 1 ? 'FW_Element_2_Tip_L' : 'FW_Element_2_Tip_R';
    el2Tip.castShadow = true;
    el2Tip.userData.selectParent = true;
    group.add(el2Tip);
  }

  // Element 3 — Upper Flap (full-span exposed black carbon, arches higher mid-span)
  const el3 = buildElement('FW_Element_3_Carbon', mats.carbonFiber, (ax) => {
    const sweep = Math.pow(ax, 1.28) * 0.22;
    const archY = Math.sin(THREE.MathUtils.clamp((ax - 0.06) / 0.92, 0, 1) * Math.PI) * 0.056;
    const innerDrop = ax < 0.16 ? 0.024 * (1 - ax / 0.16) : 0;
    return {
      zLead: 2.50 - sweep,
      yLead: 0.172 + archY - innerDrop,
      chord: 0.155 - 0.025 * ax,
      aoaDeg: 20.5 + ax * 4.0,
      thicknessRatio: 0.1,
      camber: -0.095,
    };
  });
  group.add(el3);

  // Element 4 — Topmost Trailing Flap (exposed black carbon with aggressive downforce rake)
  const el4 = buildElement('FW_Element_4_TopFlap', mats.carbonFiber, (ax) => {
    const sweep = Math.pow(ax, 1.25) * 0.2;
    const archY = Math.sin(THREE.MathUtils.clamp((ax - 0.08) / 0.92, 0, 1) * Math.PI) * 0.068;
    const taper = ax < 0.15 ? 0.03 * (1 - ax / 0.15) : 0;
    return {
      zLead: 2.36 - sweep,
      yLead: 0.224 + archY - taper,
      chord: 0.125 - 0.02 * ax,
      aoaDeg: 26.5 + (1 - Math.abs(ax - 0.55) * 1.4) * 5.0,
      thicknessRatio: 0.095,
      camber: -0.09,
    };
  });
  group.add(el4);

  // Slot-gap separator brackets (5 pairs per side, realistic metallic/titanium aero hardware!)
  const bracketGeo = new THREE.BoxGeometry(0.008, 0.036, 0.024);
  for (const side of [1, -1] as const) {
    for (const bx of [0.28, 0.48, 0.68, 0.85]) {
      const zOff = Math.pow(bx, 1.3) * 0.22;
      const b1 = new THREE.Mesh(bracketGeo, mats.titaniumMetal);
      b1.position.set(side * bx, 0.16 + bx * 0.025, 2.55 - zOff);
      b1.rotation.x = 0.25;
      b1.userData.selectParent = true;
      const b2 = new THREE.Mesh(bracketGeo, mats.titaniumMetal);
      b2.position.set(side * bx, 0.22 + bx * 0.03, 2.41 - zOff);
      b2.rotation.x = 0.3;
      b2.userData.selectParent = true;
      group.add(b1, b2);
    }
  }

  // Swept curved 2024 F1 Endplates (outer face RED w/ thin white top accent, inner/footplate BLACK carbon!)
  const buildEndplate = (side: 1 | -1) => {
    const epGrp = new THREE.Group();
    epGrp.name = side === 1 ? 'FW_Endplate_L' : 'FW_Endplate_R';

    // Side profile (x = local Z, y = world Y)
    const shape = new THREE.Shape();
    shape.moveTo(-0.46, 0.09); // trailing bottom
    shape.lineTo(0.18, 0.085); // leading bottom
    shape.quadraticCurveTo(0.28, 0.12, 0.26, 0.24); // swept rounded nose
    shape.quadraticCurveTo(0.22, 0.32, 0.06, 0.34); // upper leading arch
    shape.lineTo(-0.34, 0.365); // high rear top edge
    shape.quadraticCurveTo(-0.46, 0.36, -0.49, 0.24); // trailing curve
    shape.closePath();

    // Inner carbon core
    const innerGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    innerGeo.translate(0, 0, -0.006);
    // rotateY(-PI/2) maps 2D shape +X -> world +Z directly!
    innerGeo.rotateY(-Math.PI / 2);
    const innerMesh = new THREE.Mesh(innerGeo, mats.carbonAero);
    innerMesh.position.set(side * 0.968, 0, 2.48);
    innerMesh.rotation.y = side * 0.07; // subtle outwash angle
    innerMesh.rotation.z = side * -0.06; // slight outward lean matching 2024 F1 rules
    innerMesh.castShadow = true;
    innerMesh.receiveShadow = true;
    innerMesh.userData.selectParent = true;
    epGrp.add(innerMesh);

    // Outer painted RED skin panel
    const outerGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.005, bevelEnabled: false });
    outerGeo.translate(0, 0, side === 1 ? -0.013 : 0.008);
    outerGeo.rotateY(-Math.PI / 2);
    const outerSkin = new THREE.Mesh(outerGeo, mats.bodyRed);
    outerSkin.position.set(side * 0.968, 0, 2.48);
    outerSkin.rotation.y = side * 0.07;
    outerSkin.rotation.z = side * -0.06;
    outerSkin.castShadow = true;
    outerSkin.userData.selectParent = true;
    epGrp.add(outerSkin);

    // Thin white upper-front border stripe tucked flush along endplate crest
    const whiteTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.013, 0.42),
      mats.stripeWhite,
    );
    whiteTrim.position.set(side * 0.986, 0.352, 2.34);
    whiteTrim.rotation.set(-0.06, side * 0.07, side * -0.06);
    whiteTrim.userData.selectParent = true;
    epGrp.add(whiteTrim);

    // Black carbon bottom footplate skimming near ground
    const footplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.014, 0.68),
      mats.carbonFiber,
    );
    footplate.position.set(side * 0.98, 0.082, 2.36);
    footplate.rotation.y = side * 0.07;
    footplate.userData.selectParent = true;
    epGrp.add(footplate);

    // Outwash diveplane vane on lower-mid outer endplate flank (clear of SF-24 decal!)
    const diveplane = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.009, 0.34),
      mats.carbonAero,
    );
    diveplane.position.set(side * 0.996, 0.168, 2.40);
    diveplane.rotation.set(0.18, side * 0.08, side * -0.14);
    diveplane.userData.selectParent = true;
    epGrp.add(diveplane);

    return epGrp;
  };
  group.add(buildEndplate(1), buildEndplate(-1));

  // Small under-wing strakes (invisible from top, accurate in low/front inspection)
  for (const side of [1, -1] as const) {
    for (const sx of [0.32, 0.58]) {
      const strake = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.032, 0.18),
        mats.carbonAero,
      );
      strake.position.set(side * sx, 0.08, 2.66 - Math.pow(sx, 1.3) * 0.2);
      strake.rotation.y = side * 0.12;
      strake.userData.selectParent = true;
      group.add(strake);
    }
  }

  return group;
}
