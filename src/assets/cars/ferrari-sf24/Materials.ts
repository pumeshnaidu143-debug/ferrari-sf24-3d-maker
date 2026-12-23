import * as THREE from 'three';
import { SF24_COLORS } from './VehicleConfig';
import type { CarMaterialControls, QualityLevel } from '../types';

export interface SF24MaterialsBundle {
  bodyRed: THREE.MeshPhysicalMaterial;
  bodyRedGloss: THREE.MeshPhysicalMaterial;
  stripeYellow: THREE.MeshPhysicalMaterial;
  stripeWhite: THREE.MeshPhysicalMaterial;
  carbonFiber: THREE.MeshPhysicalMaterial;
  carbonMatte: THREE.MeshStandardMaterial;
  carbonAero: THREE.MeshPhysicalMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  tireTread: THREE.MeshStandardMaterial;
  tireSidewallRing: THREE.MeshStandardMaterial;
  wheelCoverRed: THREE.MeshPhysicalMaterial;
  wheelRimAlloy: THREE.MeshStandardMaterial;
  titaniumMetal: THREE.MeshStandardMaterial;
  brakeDisc: THREE.MeshStandardMaterial;
  brakeCaliper: THREE.MeshStandardMaterial;
  cockpitInterior: THREE.MeshStandardMaterial;
  seatAlcantara: THREE.MeshStandardMaterial;
  mirrorGlass: THREE.MeshPhysicalMaterial;
  dashDisplay: THREE.MeshStandardMaterial;
  rainLight: THREE.MeshStandardMaterial;
  exhaustMetal: THREE.MeshStandardMaterial;
  goldHeatShield: THREE.MeshStandardMaterial;
  boltMetal: THREE.MeshStandardMaterial;
  controls: CarMaterialControls;
  textures: THREE.Texture[];
  applyQuality(level: QualityLevel): void;
  setDisplayNumberHook(fn: (num: string) => void): void;
  setDecalVisHook(fn: (vis: boolean) => void): void;
  setCompoundRingHook(fn: (hex: string) => void): void;
  dispose(): void;
}

/**
 * Procedural 2x2 twill carbon-fiber albedo, normal, and roughness maps.
 */
function createCarbonFiberTextures(size = 512): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  const cNorm = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cNorm.width = cRough.width = size;
  cMap.height = cNorm.height = cRough.height = size;

  const ctxM = cMap.getContext('2d')!;
  const ctxN = cNorm.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;

  const imgM = ctxM.createImageData(size, size);
  const imgN = ctxN.createImageData(size, size);
  const imgR = ctxR.createImageData(size, size);

  const cell = Math.max(4, Math.floor(size / 32)); // 32 repeats of 2x2 twill per tile

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tx = Math.floor(x / cell);
      const ty = Math.floor(y / cell);
      const lx = (x % cell) / cell; // 0..1 inside strand
      const ly = (y % cell) / cell;

      // 2x2 twill pattern: diagonal warp/weft interlock
      const twillPhase = (tx + ty) % 4;
      const isWarp = twillPhase < 2;

      const u = isWarp ? lx : ly;
      const v = isWarp ? ly : lx;
      // Arched bundle height profile across strand width
      const arch = Math.sin(u * Math.PI);
      const microStrand = 0.5 + 0.5 * Math.sin(u * Math.PI * 10);
      const edgeGap = Math.min(1, Math.min(u, 1 - u) * 7) * Math.min(1, Math.min(v, 1 - v) * 9);

      // Subtle directional sheen variation between warp and weft
      const baseLum = isWarp ? 26 + 22 * arch : 18 + 15 * arch;
      const noise = ((x * 37 + y * 17) & 15) * 0.25 - 2;
      const lum = THREE.MathUtils.clamp(baseLum * (0.72 + 0.28 * edgeGap) + noise, 8, 62);

      // Normal perturbation along weave slope
      const slope = Math.cos(u * Math.PI) * 0.55 + (isWarp ? 0.08 : -0.08);
      const nx = isWarp ? slope : 0.0;
      const ny = isWarp ? 0.0 : slope;
      const nz = Math.sqrt(Math.max(0.2, 1 - nx * nx - ny * ny));

      // Roughness: resin tops slightly smoother, gaps rougher
      const roughVal = THREE.MathUtils.clamp(
        (isWarp ? 95 : 138) + (1 - arch) * 45 + (1 - microStrand) * 18,
        70,
        215,
      );

      const idx = (y * size + x) * 4;
      imgM.data[idx] = lum;
      imgM.data[idx + 1] = lum + 1;
      imgM.data[idx + 2] = lum + 3;
      imgM.data[idx + 3] = 255;

      imgN.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      imgN.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      imgN.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      imgN.data[idx + 3] = 255;

      imgR.data[idx] = roughVal;
      imgR.data[idx + 1] = roughVal;
      imgR.data[idx + 2] = roughVal;
      imgR.data[idx + 3] = 255;
    }
  }

  ctxM.putImageData(imgM, 0, 0);
  ctxN.putImageData(imgN, 0, 0);
  ctxR.putImageData(imgR, 0, 0);

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    tex.anisotropy = 8;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: setup(cMap, true),
    normalMap: setup(cNorm, false),
    roughnessMap: setup(cRough, false),
  };
}

/**
 * Subtle metallic-flake micro-grain normal map for matte/satin automotive paint.
 */
function createPaintMicroNormal(size = 256): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < size * size; i++) {
    const dx = (rand() - 0.5) * 0.06;
    const dy = (rand() - 0.5) * 0.06;
    const idx = i * 4;
    img.data[idx] = Math.round((dx + 0.5) * 255);
    img.data[idx + 1] = Math.round((dy + 0.5) * 255);
    img.data[idx + 2] = 254;
    img.data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * Realistic matte rubber grain + faint circumferential scrub lines for F1 slicks.
 */
function createRubberTextures(size = 512): {
  treadMap: THREE.CanvasTexture;
  treadBump: THREE.CanvasTexture;
  treadRough: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = size;
  cMap.height = cBump.height = cRough.height = size;
  const ctxM = cMap.getContext('2d')!;
  const ctxB = cBump.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;

  const imgM = ctxM.createImageData(size, size);
  const imgB = ctxB.createImageData(size, size);
  const imgR = ctxR.createImageData(size, size);

  let seed = 4201;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    const wearBand = 0.85 + 0.15 * Math.sin((y / size) * Math.PI * 6);
    const faintGroove = Math.abs(((y / size) * 4) % 1 - 0.5) > 0.485 ? 0.6 : 1.0;
    for (let x = 0; x < size; x++) {
      const grain = rand();
      const speck = grain > 0.96 ? 10 : grain * 5;
      const lum = THREE.MathUtils.clamp((20 + speck) * wearBand * faintGroove, 12, 46);
      const bump = THREE.MathUtils.clamp(120 + (grain - 0.5) * 44, 60, 200);
      const rough = THREE.MathUtils.clamp(215 + (grain - 0.5) * 32 - (1 - wearBand) * 35, 168, 250);

      const idx = (y * size + x) * 4;
      imgM.data[idx] = lum;
      imgM.data[idx + 1] = lum;
      imgM.data[idx + 2] = lum + 1;
      imgM.data[idx + 3] = 255;

      imgB.data[idx] = bump;
      imgB.data[idx + 1] = bump;
      imgB.data[idx + 2] = bump;
      imgB.data[idx + 3] = 255;

      imgR.data[idx] = rough;
      imgR.data[idx + 1] = rough;
      imgR.data[idx + 2] = rough;
      imgR.data[idx + 3] = 255;
    }
  }
  ctxM.putImageData(imgM, 0, 0);
  ctxB.putImageData(imgB, 0, 0);
  ctxR.putImageData(imgR, 0, 0);

  // Subtle mold seam line across circumference
  ctxB.fillStyle = 'rgba(180,180,180,0.4)';
  ctxB.fillRect(0, size * 0.5 - 1, size, 2);

  const mk = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1);
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return {
    treadMap: mk(cMap, true),
    treadBump: mk(cBump, false),
    treadRough: mk(cRough, false),
  };
}

/**
 * High-contrast F1 steering wheel telemetry LCD display texture.
 */
function createSteeringDisplayTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#070a0d';
  ctx.fillRect(0, 0, 512, 256);

  // Shift LED bar
  const ledColors = [
    '#00e676', '#00e676', '#00e676', '#00e676', '#00e676',
    '#ff1744', '#ff1744', '#ff1744', '#ff1744', '#ff1744',
    '#2979ff', '#2979ff', '#2979ff', '#2979ff', '#2979ff',
  ];
  ledColors.forEach((col, i) => {
    ctx.fillStyle = i < 11 ? col : '#1d2229';
    ctx.fillRect(28 + i * 31, 14, 24, 18);
  });

  // Top status boxes
  ctx.fillStyle = '#ffd500';
  ctx.fillRect(22, 46, 130, 36);
  ctx.fillStyle = '#0a0a0c';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('SOC 84%', 34, 72);

  ctx.fillStyle = '#00e676';
  ctx.fillRect(360, 46, 130, 36);
  ctx.fillStyle = '#0a0a0c';
  ctx.fillText('-0.242', 376, 72);

  // Gear big center
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 126px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('7', 256, 178);

  // RPM & speed
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#90a4ae';
  ctx.fillText('SPD', 26, 128);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('314', 26, 162);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#90a4ae';
  ctx.fillText('ERS', 486, 128);
  ctx.fillStyle = '#00e5ff';
  ctx.fillText('HOT', 486, 162);

  // Tire temp bars bottom
  const temps = ['#50c878', '#50c878', '#ffab00', '#50c878'];
  const lbls = ['FL 98°', 'FR 101°', 'RL 106°', 'RR 99°'];
  lbls.forEach((lbl, i) => {
    const bx = 26 + i * 118;
    ctx.fillStyle = '#181e26';
    ctx.fillRect(bx, 200, 108, 38);
    ctx.fillStyle = temps[i];
    ctx.fillRect(bx, 200, 6, 38);
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eceff1';
    ctx.fillText(lbl, bx + 14, 226);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Radial brushed anodized finish for ventilated carbon-ceramic brake discs.
 */
function createBrakeDiscTexture(size = 256): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const cM = document.createElement('canvas');
  const cB = document.createElement('canvas');
  cM.width = cB.width = size;
  cM.height = cB.height = size;
  const ctxM = cM.getContext('2d')!;
  const ctxB = cB.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  ctxM.fillStyle = '#262423';
  ctxM.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);

  // Concentric rotor sweep grooves
  for (let r = size * 0.22; r < size * 0.48; r += 3) {
    const v = 36 + ((r * 7) % 18);
    ctxM.strokeStyle = `rgb(${v},${v - 2},${v - 4})`;
    ctxM.lineWidth = 1.5;
    ctxM.beginPath();
    ctxM.arc(cx, cy, r, 0, Math.PI * 2);
    ctxM.stroke();
  }

  // Drilled cooling holes spiral pattern (realistic F1 Brembo carbon disc)
  for (let a = 0; a < 32; a++) {
    const baseAngle = (a / 32) * Math.PI * 2;
    for (let ring = 0; ring < 4; ring++) {
      const rr = size * (0.27 + ring * 0.055);
      const ang = baseAngle + ring * 0.07;
      const hx = cx + Math.cos(ang) * rr;
      const hy = cy + Math.sin(ang) * rr;
      ctxM.fillStyle = '#09090a';
      ctxM.beginPath();
      ctxM.arc(hx, hy, 2.2, 0, Math.PI * 2);
      ctxM.fill();
      ctxB.fillStyle = '#181818';
      ctxB.beginPath();
      ctxB.arc(hx, hy, 2.5, 0, Math.PI * 2);
      ctxB.fill();
    }
  }

  const map = new THREE.CanvasTexture(cM);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cB);
  bumpMap.colorSpace = THREE.NoColorSpace;
  return { map, bumpMap };
}

export function createSF24Materials(initialQuality: QualityLevel = 'high'): SF24MaterialsBundle {
  const carbonTex = createCarbonFiberTextures(initialQuality === 'low' ? 256 : 512);
  const paintMicroNorm = createPaintMicroNormal(256);
  const rubberTex = createRubberTextures(initialQuality === 'low' ? 256 : 512);
  const dashTex = createSteeringDisplayTexture();
  const brakeTex = createBrakeDiscTexture(256);

  const allTextures: THREE.Texture[] = [
    carbonTex.map,
    carbonTex.normalMap,
    carbonTex.roughnessMap,
    paintMicroNorm,
    rubberTex.treadMap,
    rubberTex.treadBump,
    rubberTex.treadRough,
    dashTex,
    brakeTex.map,
    brakeTex.bumpMap,
  ];

  // Authentic SF-24 matte-satin racing red (WEC 499P / SF-24 Rosso Scuderia)
  const bodyRed = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Ferrari_Rosso_SF24',
    color: new THREE.Color(SF24_COLORS.rossoScuderia),
    metalness: 0.14,
    roughness: 0.36,
    clearcoat: 0.28, // authentic satin-matte clearcoat that still reveals sculpted reflections
    clearcoatRoughness: 0.26,
    sheen: 0.18,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#ff3b3b'),
    normalMap: paintMicroNorm,
    normalScale: new THREE.Vector2(0.06, 0.06),
    envMapIntensity: 1.1,
  });

  // Slightly glossier red for trim accents / wheel covers
  const bodyRedGloss = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Ferrari_Rosso_Accent',
    color: new THREE.Color(SF24_COLORS.rossoScuderia),
    metalness: 0.18,
    roughness: 0.28,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.15,
  });

  const stripeYellow = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Giallo_Modena',
    color: new THREE.Color(SF24_COLORS.gialloModena),
    metalness: 0.08,
    roughness: 0.32,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
  });

  const stripeWhite = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Bianco_Racing',
    color: new THREE.Color(SF24_COLORS.racingWhite),
    metalness: 0.05,
    roughness: 0.34,
    clearcoat: 0.32,
    clearcoatRoughness: 0.24,
  });

  const carbonFiber = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Carbon_Twill',
    color: new THREE.Color('#ffffff'),
    map: carbonTex.map,
    normalMap: carbonTex.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: carbonTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.22,
    clearcoat: 0.42,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.05,
  });

  const carbonAero = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Carbon_Aero',
    color: new THREE.Color('#e8eaef'),
    map: carbonTex.map,
    normalMap: carbonTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: carbonTex.roughnessMap,
    roughness: 0.78,
    metalness: 0.18,
    clearcoat: 0.22,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.95,
  });

  const carbonMatte = new THREE.MeshStandardMaterial({
    name: 'Mat_Carbon_Matte_Floor',
    color: new THREE.Color('#c8cbd2'),
    map: carbonTex.map,
    normalMap: carbonTex.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.68,
    metalness: 0.16,
    envMapIntensity: 0.85,
  });

  const tireRubber = new THREE.MeshStandardMaterial({
    name: 'Mat_Tire_Rubber_Sidewall',
    color: new THREE.Color('#19191b'),
    roughness: 0.86,
    metalness: 0.04,
    envMapIntensity: 0.55,
  });

  const tireTread = new THREE.MeshStandardMaterial({
    name: 'Mat_Tire_Rubber_Tread',
    color: new THREE.Color('#b8b8bc'),
    map: rubberTex.treadMap,
    bumpMap: rubberTex.treadBump,
    bumpScale: 0.0025,
    roughnessMap: rubberTex.treadRough,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.45,
  });

  const tireSidewallRing = new THREE.MeshStandardMaterial({
    name: 'Mat_Tire_Compound_Stripe',
    color: new THREE.Color(SF24_COLORS.pirelliSoftRed),
    roughness: 0.72,
    metalness: 0.05,
  });

  const wheelCoverRed = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Wheel_Cover_SF24',
    color: new THREE.Color(SF24_COLORS.rossoScuderia),
    metalness: 0.16,
    roughness: 0.34,
    clearcoat: 0.4,
    clearcoatRoughness: 0.22,
  });

  const wheelRimAlloy = new THREE.MeshStandardMaterial({
    name: 'Mat_Wheel_Rim_Alloy',
    color: new THREE.Color('#2b2d32'),
    metalness: 0.82,
    roughness: 0.34,
  });

  const titaniumMetal = new THREE.MeshStandardMaterial({
    name: 'Mat_Titanium_Hardware',
    color: new THREE.Color(SF24_COLORS.titanium),
    metalness: 0.88,
    roughness: 0.28,
  });

  const brakeDisc = new THREE.MeshStandardMaterial({
    name: 'Mat_Brake_Carbon_Disc',
    color: new THREE.Color('#d2c8be'),
    map: brakeTex.map,
    bumpMap: brakeTex.bumpMap,
    bumpScale: 0.003,
    roughness: 0.62,
    metalness: 0.38,
  });

  const brakeCaliper = new THREE.MeshStandardMaterial({
    name: 'Mat_Brake_Caliper',
    color: new THREE.Color('#c2a564'),
    roughness: 0.32,
    metalness: 0.78,
  });

  const cockpitInterior = new THREE.MeshStandardMaterial({
    name: 'Mat_Cockpit_Tub',
    color: new THREE.Color('#101113'),
    roughness: 0.88,
    metalness: 0.05,
  });

  const seatAlcantara = new THREE.MeshStandardMaterial({
    name: 'Mat_Seat_Alcantara',
    color: new THREE.Color('#17181c'),
    roughness: 0.96,
    metalness: 0.02,
  });

  const mirrorGlass = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Mirror_Glass',
    color: new THREE.Color('#dce8f0'),
    metalness: 0.96,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });

  const dashDisplay = new THREE.MeshStandardMaterial({
    name: 'Mat_Steering_Display',
    map: dashTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: dashTex,
    emissiveIntensity: 0.75,
    roughness: 0.18,
    metalness: 0.1,
  });

  const rainLight = new THREE.MeshStandardMaterial({
    name: 'Mat_FIA_Rain_Light',
    color: new THREE.Color('#ff1744'),
    emissive: new THREE.Color('#ff1744'),
    emissiveIntensity: 1.6,
    roughness: 0.25,
    metalness: 0.1,
  });

  const exhaustMetal = new THREE.MeshStandardMaterial({
    name: 'Mat_Exhaust_Inconel',
    color: new THREE.Color('#6f6a66'),
    metalness: 0.9,
    roughness: 0.3,
  });

  const goldHeatShield = new THREE.MeshStandardMaterial({
    name: 'Mat_Gold_Heat_Shield',
    color: new THREE.Color(SF24_COLORS.goldFoil),
    metalness: 0.94,
    roughness: 0.26,
  });

  const boltMetal = new THREE.MeshStandardMaterial({
    name: 'Mat_Fastener_Steel',
    color: new THREE.Color('#b6bac2'),
    metalness: 0.92,
    roughness: 0.25,
  });

  let displayNumberHook: (n: string) => void = () => {};
  let decalVisHook: (v: boolean) => void = () => {};
  let compoundRingHook: (hex: string) => void = () => {};

  const state = {
    bodyColor: SF24_COLORS.rossoScuderia,
    bodyRoughness: 0.36,
    bodyMetalness: 0.14,
    bodyClearcoat: 0.28,
    carbonScale: 8,
    carbonRoughness: 0.72,
    tireColor: '#19191b',
    tireCompoundColor: SF24_COLORS.pirelliMedYellow,
    decalsVisible: true,
    racingNumber: '16',
  };

  const controls: CarMaterialControls = {
    setBodyColor(hex: string) {
      state.bodyColor = hex;
      bodyRed.color.set(hex);
      bodyRedGloss.color.set(hex);
      wheelCoverRed.color.set(hex);
    },
    setBodyRoughness(value: number) {
      state.bodyRoughness = THREE.MathUtils.clamp(value, 0.05, 1.0);
      bodyRed.roughness = state.bodyRoughness;
      bodyRedGloss.roughness = Math.max(0.05, state.bodyRoughness * 0.8);
      wheelCoverRed.roughness = Math.max(0.08, state.bodyRoughness * 0.95);
    },
    setBodyMetalness(value: number) {
      state.bodyMetalness = THREE.MathUtils.clamp(value, 0, 1);
      bodyRed.metalness = state.bodyMetalness;
      bodyRedGloss.metalness = Math.min(1, state.bodyMetalness + 0.04);
      wheelCoverRed.metalness = Math.min(1, state.bodyMetalness + 0.02);
    },
    setBodyClearcoat(value: number) {
      state.bodyClearcoat = THREE.MathUtils.clamp(value, 0, 1);
      bodyRed.clearcoat = state.bodyClearcoat;
      bodyRedGloss.clearcoat = Math.min(1, state.bodyClearcoat + 0.2);
      wheelCoverRed.clearcoat = Math.min(1, state.bodyClearcoat + 0.1);
    },
    setCarbonScale(value: number) {
      state.carbonScale = THREE.MathUtils.clamp(value, 1, 24);
      carbonTex.map.repeat.set(state.carbonScale, state.carbonScale);
      carbonTex.normalMap.repeat.set(state.carbonScale, state.carbonScale);
      carbonTex.roughnessMap.repeat.set(state.carbonScale, state.carbonScale);
    },
    setCarbonRoughness(value: number) {
      state.carbonRoughness = THREE.MathUtils.clamp(value, 0.15, 1);
      carbonFiber.roughness = state.carbonRoughness;
      carbonAero.roughness = Math.min(1, state.carbonRoughness + 0.06);
      carbonMatte.roughness = Math.min(1, state.carbonRoughness + 0.05);
    },
    setTireColor(hex: string) {
      state.tireColor = hex;
      tireRubber.color.set(hex);
      // Tint tread relative to base rubber
      const c = new THREE.Color(hex);
      tireTread.color.setRGB(
        THREE.MathUtils.clamp(c.r * 7.2, 0.25, 1),
        THREE.MathUtils.clamp(c.g * 7.2, 0.25, 1),
        THREE.MathUtils.clamp(c.b * 7.2, 0.25, 1),
      );
    },
    setTireCompoundColor(hex: string) {
      state.tireCompoundColor = hex;
      tireSidewallRing.color.set(hex);
      compoundRingHook(hex);
    },
    setDecalsVisible(visible: boolean) {
      state.decalsVisible = visible;
      decalVisHook(visible);
    },
    setRacingNumber(num: string) {
      const cleaned = num.replace(/[^0-9A-Z]/gi, '').slice(0, 2) || '16';
      state.racingNumber = cleaned;
      displayNumberHook(cleaned);
    },
    setFinishPreset(preset: 'matte' | 'satin' | 'gloss') {
      if (preset === 'matte') {
        this.setBodyRoughness(0.56);
        this.setBodyMetalness(0.08);
        this.setBodyClearcoat(0.1);
        bodyRed.clearcoatRoughness = 0.5;
      } else if (preset === 'satin') {
        this.setBodyRoughness(0.36);
        this.setBodyMetalness(0.14);
        this.setBodyClearcoat(0.28);
        bodyRed.clearcoatRoughness = 0.26;
      } else {
        this.setBodyRoughness(0.18);
        this.setBodyMetalness(0.22);
        this.setBodyClearcoat(0.92);
        bodyRed.clearcoatRoughness = 0.06;
      }
    },
    getState() {
      return { ...state };
    },
  };

  const applyQuality = (level: QualityLevel) => {
    const aniso = level === 'low' ? 1 : level === 'medium' ? 4 : 8;
    for (const t of allTextures) {
      t.anisotropy = aniso;
    }
    if (level === 'low') {
      bodyRed.normalMap = null;
      carbonFiber.clearcoat = 0;
      carbonAero.clearcoat = 0;
    } else {
      bodyRed.normalMap = paintMicroNorm;
      carbonFiber.clearcoat = 0.42;
      carbonAero.clearcoat = 0.22;
    }
    bodyRed.needsUpdate = true;
    carbonFiber.needsUpdate = true;
    carbonAero.needsUpdate = true;
  };

  const dispose = () => {
    const mats = [
      bodyRed, bodyRedGloss, stripeYellow, stripeWhite, carbonFiber, carbonMatte,
      carbonAero, tireRubber, tireTread, tireSidewallRing, wheelCoverRed, wheelRimAlloy,
      titaniumMetal, brakeDisc, brakeCaliper, cockpitInterior, seatAlcantara, mirrorGlass,
      dashDisplay, rainLight, exhaustMetal, goldHeatShield, boltMetal,
    ];
    mats.forEach((m) => m.dispose());
    allTextures.forEach((t) => t.dispose());
  };

  return {
    bodyRed,
    bodyRedGloss,
    stripeYellow,
    stripeWhite,
    carbonFiber,
    carbonMatte,
    carbonAero,
    tireRubber,
    tireTread,
    tireSidewallRing,
    wheelCoverRed,
    wheelRimAlloy,
    titaniumMetal,
    brakeDisc,
    brakeCaliper,
    cockpitInterior,
    seatAlcantara,
    mirrorGlass,
    dashDisplay,
    rainLight,
    exhaustMetal,
    goldHeatShield,
    boltMetal,
    controls,
    textures: allTextures,
    applyQuality,
    setDisplayNumberHook: (fn) => { displayNumberHook = fn; },
    setDecalVisHook: (fn) => { decalVisHook = fn; },
    setCompoundRingHook: (fn) => { compoundRingHook = fn; },
    dispose,
  };
}
