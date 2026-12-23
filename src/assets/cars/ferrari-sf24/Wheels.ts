import * as THREE from 'three';
import type { SF24MaterialsBundle } from './Materials';
import { SF24_COLORS, SF24_DIMENSIONS, SF24_STATIONS } from './VehicleConfig';
import type { QualityLevel, WheelRig } from '../types';

export interface WheelsBuild {
  group: THREE.Group;
  rigs: WheelRig[];
  updateCompoundColor(hex: string): void;
  dispose(): void;
}

/**
 * Generates a high-contrast radial tire sidewall texture featuring subtle rubber grain,
 * racing slick lettering (original motorsport artwork), and colored compound arcs.
 */
function createSidewallTexture(compoundHex: string): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Colored outer compound arcs (2 sweeping motorsport arcs, classic 18" F1 style!)
  ctx.strokeStyle = compoundHex;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.425, 0.38, Math.PI - 0.38);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.425, Math.PI + 0.38, Math.PI * 2 - 0.38);
  ctx.stroke();

  // Thin inner accent ring
  ctx.strokeStyle = compoundHex;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Curved radial lettering: "ZERO SLICK" & "PRO RACING" (original non-trademark substitute)
  const drawArcText = (text: string, radius: number, isBottom = false) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.font = 'bold 24px "Arial Black", sans-serif';
    ctx.fillStyle = compoundHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = 0.088;
    const total = step * (text.length - 1);
    for (let i = 0; i < text.length; i++) {
      ctx.save();
      if (!isBottom) {
        // Top arc: left-to-right clockwise around -Y
        const ang = -total / 2 + i * step;
        ctx.rotate(ang);
        ctx.translate(0, -radius);
      } else {
        // Bottom arc: left-to-right upright reading around +Y
        const ang = total / 2 - i * step;
        ctx.rotate(ang);
        ctx.translate(0, radius);
      }
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  drawArcText('RACING ZERO', size * 0.405, false);
  drawArcText('SLICK 18', size * 0.405, true);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates the signature SF-24 2024 red wheel cover face texture with
 * concentric white (inner) + yellow (outer) double stripe around the dark hub recess.
 */
function createWheelCoverTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Outer black carbon rim lip
  ctx.strokeStyle = '#15161a';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.468, 0, Math.PI * 2);
  ctx.stroke();

  // Signature double stripe around dark hub: WHITE inner, YELLOW outer!
  ctx.strokeStyle = SF24_COLORS.gialloModena;
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.305, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = SF24_COLORS.racingWhite;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.258, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle aero radial micro-vane shading lines (realistic F1 aero wheel cover)
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.33, cy + Math.sin(a) * size * 0.33);
    ctx.lineTo(cx + Math.cos(a) * size * 0.435, cy + Math.sin(a) * size * 0.435);
    ctx.stroke();
  }

  // Dark inner center-lock recess ring
  ctx.fillStyle = '#18191e';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.165, 0, Math.PI * 2);
  ctx.fill();

  // Recessed chamfer ring
  ctx.strokeStyle = '#33363e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.165, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a realistic rounded-shoulder 18-inch F1 slick tire via LatheGeometry.
 * Rotated so the wheel axle lies along the X axis.
 */
function buildTireGeometry(
  outerR: number,
  rimR: number,
  width: number,
  radialSeg: number,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const shoulderR = 0.036; // generous rounded shoulder radius for 18" F1 slicks!
  const bulge = 0.011; // subtle pressurized sidewall bulge

  const profile: THREE.Vector2[] = [
    // Inner bead (right side)
    new THREE.Vector2(rimR - 0.008, -hw + 0.012),
    new THREE.Vector2(rimR + 0.016, -hw - 0.002),
    // Sidewall curving outward smoothly (right)
    new THREE.Vector2(THREE.MathUtils.lerp(rimR, outerR, 0.38), -hw - bulge),
    new THREE.Vector2(THREE.MathUtils.lerp(rimR, outerR, 0.72), -hw - bulge * 0.65),
    // Rounded shoulder (right)
    new THREE.Vector2(outerR - shoulderR * 0.45, -hw + shoulderR * 0.15),
    new THREE.Vector2(outerR - shoulderR * 0.12, -hw + shoulderR * 0.52),
    new THREE.Vector2(outerR, -hw + shoulderR),
    // Slightly crowned contact tread surface across width
    new THREE.Vector2(outerR + 0.002, -hw * 0.45),
    new THREE.Vector2(outerR + 0.003, 0),
    new THREE.Vector2(outerR + 0.002, hw * 0.45),
    // Rounded shoulder (left)
    new THREE.Vector2(outerR, hw - shoulderR),
    new THREE.Vector2(outerR - shoulderR * 0.12, hw - shoulderR * 0.52),
    new THREE.Vector2(outerR - shoulderR * 0.45, hw - shoulderR * 0.15),
    // Sidewall curving inward (left)
    new THREE.Vector2(THREE.MathUtils.lerp(rimR, outerR, 0.72), hw + bulge * 0.65),
    new THREE.Vector2(THREE.MathUtils.lerp(rimR, outerR, 0.38), hw + bulge),
    new THREE.Vector2(rimR + 0.016, hw + 0.002),
    new THREE.Vector2(rimR - 0.008, hw - 0.012),
    // Close inner barrel face
    new THREE.Vector2(rimR - 0.015, hw - 0.025),
    new THREE.Vector2(rimR - 0.015, -hw + 0.025),
    new THREE.Vector2(rimR - 0.008, -hw + 0.012),
  ];

  const geo = new THREE.LatheGeometry(profile, radialSeg);
  // Rotate so Lathe Y-axis aligns with wheel axle X-axis
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildSF24Wheels(
  mats: SF24MaterialsBundle,
  quality: QualityLevel,
): WheelsBuild {
  const group = new THREE.Group();
  group.name = 'Wheels';

  const radialSeg = quality === 'low' ? 28 : quality === 'medium' ? 40 : 56;
  let currentSidewallTex = createSidewallTexture(SF24_COLORS.pirelliMedYellow);
  const coverTex = createWheelCoverTexture();

  const sidewallMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Tire_Sidewall_Decal',
    map: currentSidewallTex,
    transparent: true,
    roughness: 0.78,
    metalness: 0.04,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const coverGraphicMat = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Wheel_Cover_Stripe_Overlay',
    map: coverTex,
    transparent: true,
    roughness: 0.32,
    metalness: 0.14,
    clearcoat: 0.38,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const frontTireGeo = buildTireGeometry(
    SF24_DIMENSIONS.tireRadius,
    SF24_DIMENSIONS.rimRadius,
    SF24_DIMENSIONS.frontTireWidth,
    radialSeg,
  );
  const rearTireGeo = buildTireGeometry(
    SF24_DIMENSIONS.tireRadius,
    SF24_DIMENSIONS.rimRadius,
    SF24_DIMENSIONS.rearTireWidth,
    radialSeg,
  );

  const rigs: WheelRig[] = [];

  const specs = [
    {
      name: 'Front_Left',
      isFront: true,
      isLeft: true,
      x: SF24_STATIONS.frontWheelX,
      z: SF24_STATIONS.frontAxleZ,
      width: SF24_DIMENSIONS.frontTireWidth,
      geo: frontTireGeo,
    },
    {
      name: 'Front_Right',
      isFront: true,
      isLeft: false,
      x: -SF24_STATIONS.frontWheelX,
      z: SF24_STATIONS.frontAxleZ,
      width: SF24_DIMENSIONS.frontTireWidth,
      geo: frontTireGeo,
    },
    {
      name: 'Rear_Left',
      isFront: false,
      isLeft: true,
      x: SF24_STATIONS.rearWheelX,
      z: SF24_STATIONS.rearAxleZ,
      width: SF24_DIMENSIONS.rearTireWidth,
      geo: rearTireGeo,
    },
    {
      name: 'Rear_Right',
      isFront: false,
      isLeft: false,
      x: -SF24_STATIONS.rearWheelX,
      z: SF24_STATIONS.rearAxleZ,
      width: SF24_DIMENSIONS.rearTireWidth,
      geo: rearTireGeo,
    },
  ];

  for (const sp of specs) {
    const outSign = sp.isLeft ? 1 : -1;
    const hw = sp.width * 0.5;

    // Assembly root positioned right at wheel center (y = 0.360 m -> tire flush on y=0!)
    const assembly = new THREE.Group();
    assembly.name = sp.name;
    assembly.position.set(sp.x, SF24_STATIONS.wheelCenterY, sp.z);

    // Steering pivot (only rotates around Y for front wheels)
    const steerPivot = new THREE.Group();
    steerPivot.name = `Steer_${sp.name}`;
    assembly.add(steerPivot);

    // Non-rotating upright / carbon brake duct / brake caliper assembly inside wheel barrel
    const brakeGrp = new THREE.Group();
    brakeGrp.name = `Brake_Assembly_${sp.name}`;

    // Carbon brake duct drum shielding inner wheel cavity
    const drumGeo = new THREE.CylinderGeometry(
      SF24_DIMENSIONS.rimRadius - 0.018,
      SF24_DIMENSIONS.rimRadius - 0.018,
      sp.width * 0.42,
      24,
    );
    drumGeo.rotateZ(Math.PI / 2);
    const drum = new THREE.Mesh(drumGeo, mats.carbonAero);
    drum.position.x = -outSign * (hw * 0.52);
    drum.userData.selectParent = true;
    brakeGrp.add(drum);

    // Inner brake cooling inlet scoop facing forward (+Z)
    const scoop = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.145, 0.15),
      mats.carbonFiber,
    );
    scoop.position.set(-outSign * (hw + 0.036), 0.02, 0.075);
    scoop.userData.selectParent = true;
    brakeGrp.add(scoop);

    // Visible Brembo-style anodized brake caliper inside drum
    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.125, 0.075),
      mats.brakeCaliper,
    );
    caliper.position.set(-outSign * (hw * 0.32), 0.02, sp.isFront ? -0.145 : 0.145);
    caliper.userData.selectParent = true;
    brakeGrp.add(caliper);

    // Iconic 2022-2025 F1 over-wheel wake deflector ("wheel brow") mounted directly to front brake drum!
    if (sp.isFront) {
      const browX = -outSign * (hw + 0.022);
      const browShape = new THREE.Shape();
      // 2D shape: x = local Z, y = local Y, curves closely over inner shoulder of front tire (r ~0.375)
      browShape.moveTo(0.24, 0.27);
      browShape.quadraticCurveTo(0.22, 0.365, 0.06, 0.39);
      browShape.lineTo(-0.14, 0.375);
      browShape.lineTo(-0.14, 0.348);
      browShape.lineTo(0.05, 0.36);
      browShape.quadraticCurveTo(0.17, 0.34, 0.20, 0.255);
      browShape.closePath();

      const browGeo = new THREE.ExtrudeGeometry(browShape, {
        depth: 0.068,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.003,
        bevelSegments: 2,
      });
      browGeo.translate(0, 0, -0.034);
      browGeo.rotateY(-Math.PI / 2);
      const brow = new THREE.Mesh(browGeo, mats.carbonFiber);
      brow.position.set(browX + outSign * 0.024, 0, 0);
      brow.castShadow = true;
      brow.userData.selectParent = true;
      brakeGrp.add(brow);

      // Vertical carbon mounting stay joining brow cleanly down onto inner brake duct scoop
      const browStay = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.24, 0.065),
        mats.carbonAero,
      );
      browStay.position.set(browX - outSign * 0.008, 0.19, 0.12);
      browStay.rotation.x = 0.22;
      browStay.castShadow = true;
      browStay.userData.selectParent = true;
      brakeGrp.add(browStay);
    }

    steerPivot.add(brakeGrp);

    // Spinning pivot rotating around local X axis!
    const spinPivot = new THREE.Group();
    spinPivot.name = `Spin_${sp.name}`;
    steerPivot.add(spinPivot);

    // Tire mesh (rounded LatheGeometry)
    const tireMesh = new THREE.Mesh(sp.geo, mats.tireTread);
    tireMesh.name = `Tire_${sp.name}`;
    tireMesh.castShadow = true;
    tireMesh.receiveShadow = true;
    tireMesh.userData.selectParent = true;
    spinPivot.add(tireMesh);

    // Sidewall decal disc on outer face (slightly proud of bulge, zero Z-fighting)
    const swDiscGeo = new THREE.RingGeometry(
      SF24_DIMENSIONS.rimRadius + 0.008,
      SF24_DIMENSIONS.tireRadius - 0.024,
      radialSeg,
    );
    // Planar circular UVs mapping 0..1 across disc diameter
    const swPos = swDiscGeo.getAttribute('position') as THREE.BufferAttribute;
    const swUv = new Float32Array(swPos.count * 2);
    const maxR = SF24_DIMENSIONS.tireRadius - 0.004;
    for (let i = 0; i < swPos.count; i++) {
      swUv[i * 2] = swPos.getX(i) / (maxR * 2) + 0.5;
      swUv[i * 2 + 1] = swPos.getY(i) / (maxR * 2) + 0.5;
    }
    swDiscGeo.setAttribute('uv', new THREE.BufferAttribute(swUv, 2));
    swDiscGeo.rotateY(sp.isLeft ? Math.PI / 2 : -Math.PI / 2);
    const swDecal = new THREE.Mesh(swDiscGeo, sidewallMat);
    swDecal.position.x = outSign * (hw + 0.012);
    swDecal.userData.selectParent = true;
    spinPivot.add(swDecal);

    // Inner metallic rim barrel
    const rimGeo = new THREE.CylinderGeometry(
      SF24_DIMENSIONS.rimRadius - 0.003,
      SF24_DIMENSIONS.rimRadius - 0.003,
      sp.width * 0.92,
      radialSeg,
      1,
      true,
    );
    rimGeo.rotateZ(Math.PI / 2);
    const rimBarrel = new THREE.Mesh(rimGeo, mats.wheelRimAlloy);
    rimBarrel.material.side = THREE.DoubleSide;
    rimBarrel.userData.selectParent = true;
    spinPivot.add(rimBarrel);

    // Spinning ventilated carbon-ceramic brake rotor disc inside wheel
    const rotorGeo = new THREE.CylinderGeometry(0.168, 0.168, 0.026, 28);
    rotorGeo.rotateZ(Math.PI / 2);
    const rotor = new THREE.Mesh(rotorGeo, mats.brakeDisc);
    rotor.position.x = -outSign * (hw * 0.34);
    rotor.userData.selectParent = true;
    spinPivot.add(rotor);

    // Signature SF-24 18" RED aero wheel cover dish (exact outward normals on both left & right wheels!)
    const coverDiscGeo = new THREE.CircleGeometry(SF24_DIMENSIONS.rimRadius - 0.002, radialSeg);
    coverDiscGeo.rotateY(sp.isLeft ? Math.PI / 2 : -Math.PI / 2);
    const coverMesh = new THREE.Mesh(coverDiscGeo, mats.wheelCoverRed);
    coverMesh.name = `Wheel_Cover_${sp.name}`;
    coverMesh.position.x = outSign * (hw + 0.004);
    coverMesh.castShadow = true;
    coverMesh.receiveShadow = true;
    coverMesh.userData.selectParent = true;
    spinPivot.add(coverMesh);

    // Subtle convex dome lip ring framing the red wheel cover inside outer black rim
    const coverLipGeo = new THREE.TorusGeometry(SF24_DIMENSIONS.rimRadius - 0.006, 0.012, 10, radialSeg);
    coverLipGeo.rotateY(Math.PI / 2);
    const coverLip = new THREE.Mesh(coverLipGeo, mats.carbonAero);
    coverLip.position.x = outSign * (hw + 0.004);
    coverLip.userData.selectParent = true;
    spinPivot.add(coverLip);

    // Wheel cover white (inner) + yellow (outer) double stripe graphic overlay!
    const covOverlayGeo = new THREE.CircleGeometry(SF24_DIMENSIONS.rimRadius + 0.002, radialSeg);
    covOverlayGeo.rotateY(sp.isLeft ? Math.PI / 2 : -Math.PI / 2);
    const covOverlay = new THREE.Mesh(covOverlayGeo, coverGraphicMat);
    covOverlay.position.x = outSign * (hw + 0.009);
    covOverlay.userData.selectParent = true;
    spinPivot.add(covOverlay);

    // Center-lock titanium wheel nut & spline ring
    const nutGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.032, 12);
    nutGeo.rotateZ(Math.PI / 2);
    const nut = new THREE.Mesh(nutGeo, mats.titaniumMetal);
    nut.position.x = outSign * (hw + 0.006);
    nut.userData.selectParent = true;
    spinPivot.add(nut);

    const nutCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.022, 0.038, 6),
      mats.boltMetal,
    );
    nutCap.rotation.z = Math.PI / 2;
    nutCap.position.x = outSign * (hw + 0.008);
    nutCap.userData.selectParent = true;
    spinPivot.add(nutCap);

    // Expose rim spoke silhouettes slightly visible on inner side for rear/underfloor views
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.028, SF24_DIMENSIONS.rimRadius * 1.65),
        mats.wheelRimAlloy,
      );
      spoke.rotation.x = a;
      spoke.position.x = -outSign * (hw * 0.14);
      spoke.userData.selectParent = true;
      spinPivot.add(spoke);
    }

    group.add(assembly);

    rigs.push({
      name: sp.name,
      isFront: sp.isFront,
      isLeft: sp.isLeft,
      steerPivot,
      spinPivot,
      assembly,
      hubCenter: new THREE.Vector3(sp.x, SF24_STATIONS.wheelCenterY, sp.z),
      radius: SF24_DIMENSIONS.tireRadius,
      width: sp.width,
    });
  }

  const updateCompoundColor = (hex: string) => {
    const newTex = createSidewallTexture(hex);
    sidewallMat.map = newTex;
    sidewallMat.needsUpdate = true;
    currentSidewallTex.dispose();
    currentSidewallTex = newTex;
  };

  const dispose = () => {
    currentSidewallTex.dispose();
    coverTex.dispose();
    sidewallMat.dispose();
    coverGraphicMat.dispose();
    frontTireGeo.dispose();
    rearTireGeo.dispose();
  };

  return { group, rigs, updateCompoundColor, dispose };
}
