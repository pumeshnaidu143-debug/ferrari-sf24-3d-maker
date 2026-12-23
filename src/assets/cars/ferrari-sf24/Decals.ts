import * as THREE from 'three';
import { SF24_COLORS } from './VehicleConfig';

/**
 * Original SF-24-inspired canvas decals & livery markings.
 *
 * LICENSING NOTE:
 * To respect trademark and licensing rights, commercial third-party sponsor
 * logos (Shell, Santander, HP, Pirelli, AWS, etc.) are intentionally NOT copied.
 * Instead, this module renders crisp original motorsport substitute typography
 * and geometric emblems faithful to the SF-24 launch car's color hierarchy,
 * placement, and racing-number styling (customizable white italic numerals with
 * bold Modena yellow outline, default #16).
 */

export interface DecalsBuild {
  group: THREE.Group;
  drsFrontDecal: THREE.Mesh;
  drsRearDecal: THREE.Mesh;
  setRacingNumber(num: string): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

function makeCanvasMat(canvas: HTMLCanvasElement): {
  mat: THREE.MeshBasicMaterial;
  tex: THREE.CanvasTexture;
} {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    side: THREE.FrontSide,
  });
  return { mat, tex };
}

/** Draw SF-24 style italic white racing number with bold yellow outline */
function drawNumberCanvas(num: string, w = 256, h = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.54);
  ctx.transform(1, 0, -0.22, 1, 0, 0); // racing italic slant
  ctx.font = `900 ${Math.floor(h * 0.68)}px "Arial Black", Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Subtle drop shadow
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 24;
  ctx.strokeText(num, 3, 4);

  // Bold Modena yellow outline
  ctx.strokeStyle = SF24_COLORS.gialloModena;
  ctx.lineWidth = 18;
  ctx.strokeText(num, 0, 0);

  // Crisp racing white fill
  ctx.fillStyle = SF24_COLORS.racingWhite;
  ctx.fillText(num, 0, 0);
  ctx.restore();
  return c;
}

/** Original stylized Italian racing shield crest (not a trademarked logo) */
function drawShieldCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 320);

  // Outer shield shape
  ctx.beginPath();
  ctx.moveTo(28, 22);
  ctx.lineTo(228, 22);
  ctx.lineTo(228, 175);
  ctx.quadraticCurveTo(220, 255, 128, 304);
  ctx.quadraticCurveTo(36, 255, 28, 175);
  ctx.closePath();
  ctx.fillStyle = SF24_COLORS.gialloModena;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#111113';
  ctx.stroke();

  // Italian tricolore top bar
  ctx.fillStyle = SF24_COLORS.italianGreen;
  ctx.fillRect(36, 30, 61, 22);
  ctx.fillStyle = SF24_COLORS.racingWhite;
  ctx.fillRect(97, 30, 62, 22);
  ctx.fillStyle = SF24_COLORS.italianRed;
  ctx.fillRect(159, 30, 61, 22);

  // Original bold geometric racing chevron emblem
  ctx.fillStyle = '#111113';
  ctx.beginPath();
  ctx.moveTo(128, 86);
  ctx.lineTo(186, 176);
  ctx.lineTo(154, 176);
  ctx.lineTo(128, 132);
  ctx.lineTo(102, 176);
  ctx.lineTo(70, 176);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(128, 168);
  ctx.lineTo(164, 226);
  ctx.lineTo(128, 260);
  ctx.lineTo(92, 226);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#111113';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SF · 24', 128, 80);

  return c;
}

/** Crisp horizontal typographic wordmark for wings / sidepods */
function drawWordmarkCanvas(
  text: string,
  opts?: {
    fg?: string;
    accent?: string;
    italic?: boolean;
    w?: number;
    h?: number;
    fontSize?: number;
    subline?: boolean;
    serif?: boolean;
  },
): HTMLCanvasElement {
  const w = opts?.w ?? 512;
  const h = opts?.h ?? 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.fillStyle = opts?.fg ?? SF24_COLORS.racingWhite;
  const fam = opts?.serif
    ? 'Georgia, "Times New Roman", serif'
    : '"Arial Black", "Helvetica Neue", sans-serif';
  const style = opts?.italic ? 'italic ' : '';
  ctx.font = `${style}900 ${opts?.fontSize ?? 78}px ${fam}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w * 0.5, h * (opts?.subline ? 0.45 : 0.52));

  if (opts?.subline) {
    ctx.fillStyle = opts?.accent ?? SF24_COLORS.gialloModena;
    ctx.fillRect(w * 0.14, h * 0.16, w * 0.72, Math.max(6, h * 0.06));
  }
  ctx.restore();
  return c;
}

export function buildSF24Decals(initialNumber = '16'): DecalsBuild {
  const group = new THREE.Group();
  group.name = 'Decals';

  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const register = (c: HTMLCanvasElement) => {
    const r = makeCanvasMat(c);
    textures.push(r.tex);
    materials.push(r.mat);
    return r;
  };

  // Dynamic racing number texture shared across nose + engine cover left/right
  let numCanvas = drawNumberCanvas(initialNumber);
  const numRes = register(numCanvas);

  // 1. Nose Upper Racing Number (#16) — conformal to downward slope of nose cone
  const noseNum = new THREE.Mesh(new THREE.PlaneGeometry(0.185, 0.185), numRes.mat);
  noseNum.name = 'Decal_Nose_Number';
  noseNum.position.set(0, 0.365, 2.09);
  noseNum.rotation.x = -Math.PI / 2 + 0.245; // matches nose upper slope!
  group.add(noseNum);

  // 2. Nose Crest Shield Emblem (above number near vanity transition)
  const shieldRes = register(drawShieldCanvas());
  const noseShield = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.112), shieldRes.mat);
  noseShield.name = 'Decal_Nose_Shield';
  noseShield.position.set(0, 0.465, 1.56);
  noseShield.rotation.x = -Math.PI / 2 + 0.21;
  group.add(noseShield);

  // 3. Nose Front Tip "SF-24" label
  const noseTipWord = register(
    drawWordmarkCanvas('SF-24', { fg: SF24_COLORS.racingWhite, fontSize: 90, italic: true }),
  );
  const tipMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.038), noseTipWord.mat);
  tipMesh.position.set(0, 0.244, 2.52);
  tipMesh.rotation.x = -Math.PI / 2 + 0.26;
  group.add(tipMesh);

  // 4. Engine Cover / Rear Deck Side Numbers (#16 on both sides)
  const ecNumL = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.26), numRes.mat);
  ecNumL.name = 'Decal_EngineCover_Number_L';
  ecNumL.position.set(0.228, 0.625, -0.78);
  ecNumL.rotation.y = Math.PI / 2 + 0.08;
  const ecNumR = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.26), numRes.mat);
  ecNumR.name = 'Decal_EngineCover_Number_R';
  ecNumR.position.set(-0.228, 0.625, -0.78);
  ecNumR.rotation.y = -Math.PI / 2 - 0.08;
  group.add(ecNumL, ecNumR);

  // 5. Rear Wing DRS Flap Red Front Face — Classic white serif long-bar wordmark!
  // Facing +Z (and visible from front 3/4 / chase rear!)
  const rwWord = register(
    drawWordmarkCanvas('SCUDERIA', {
      fg: SF24_COLORS.racingWhite,
      accent: SF24_COLORS.racingWhite,
      fontSize: 82,
      w: 768,
      h: 180,
      serif: true,
      subline: true,
    }),
  );
  // Note: mounts directly in world space aligned with DRS flap closed face OR parented to DRS_Flap!
  // We export drsDecalMesh so FerrariSF24.ts parents it cleanly inside DRS_Flap so it swings with DRS!
  const drsWordMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.145), rwWord.mat);
  drsWordMesh.name = 'Decal_DRS_Wordmark';
  drsWordMesh.position.set(0, -0.042, 0.132);
  drsWordMesh.rotation.x = -1.04; // faces upward-forward parallel to red DRS front face!
  drsWordMesh.userData.selectParent = true;
  // Rear-facing decal centered cleanly on the carbon back of the DRS flap (visible from dead rear view)
  const drsWordRear = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 0.115), rwWord.mat);
  drsWordRear.name = 'Decal_DRS_Rear_Wordmark';
  drsWordRear.position.set(0, -0.056, 0.058);
  drsWordRear.rotation.y = Math.PI;
  drsWordRear.rotation.x = 0.92;
  drsWordRear.userData.selectParent = true;

  // 6. Sidepod Shoulder Wordmarks ("MARANELLO" cleanly on upper shoulder ramp, "HYBRID 066" on lower carbon flank)
  const spWord = register(
    drawWordmarkCanvas('MARANELLO', {
      fg: SF24_COLORS.racingWhite,
      fontSize: 66,
      w: 640,
      h: 128,
      italic: true,
    }),
  );
  const spMeshL = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.072), spWord.mat);
  spMeshL.position.set(0.618, 0.492, -0.08);
  spMeshL.rotation.set(0.28, Math.PI / 2 + 0.08, 0);
  const spMeshR = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.072), spWord.mat);
  spMeshR.position.set(-0.618, 0.492, -0.08);
  spMeshR.rotation.set(0.28, -Math.PI / 2 - 0.08, 0);
  group.add(spMeshL, spMeshR);

  const sideShieldL = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.112), shieldRes.mat);
  sideShieldL.position.set(0.288, 0.455, 0.88);
  sideShieldL.rotation.y = Math.PI / 2 + 0.08;
  const sideShieldR = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.112), shieldRes.mat);
  sideShieldR.position.set(-0.288, 0.455, 0.88);
  sideShieldR.rotation.y = -Math.PI / 2 - 0.08;
  group.add(sideShieldL, sideShieldR);

  // 7. Rear Wing Endplate Outer Wordmarks ("SF-24")
  const epWord = register(
    drawWordmarkCanvas('SF-24', {
      fg: SF24_COLORS.racingWhite,
      fontSize: 82,
      w: 384,
      h: 128,
      italic: true,
    }),
  );
  const rwEpL = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.095), epWord.mat);
  rwEpL.position.set(0.514, 0.78, -2.39);
  rwEpL.rotation.y = Math.PI / 2;
  const rwEpR = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.095), epWord.mat);
  rwEpR.position.set(-0.514, 0.78, -2.39);
  rwEpR.rotation.y = -Math.PI / 2;
  group.add(rwEpL, rwEpR);

  // 8. Front Wing Endplate Outer "SF-24" stripe emblem (clear above diveplane!)
  const fwEpL = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.082), epWord.mat);
  fwEpL.position.set(0.996, 0.275, 2.34);
  fwEpL.rotation.set(0, Math.PI / 2 + 0.07, 0.06);
  const fwEpR = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.082), epWord.mat);
  fwEpR.position.set(-0.996, 0.275, 2.34);
  fwEpR.rotation.set(0, -Math.PI / 2 - 0.07, -0.06);
  group.add(fwEpL, fwEpR);

  // 9. Sidepod Lower Carbon Flank technical marks
  const techWord = register(
    drawWordmarkCanvas('HYBRID 066', {
      fg: '#e4e6eb',
      fontSize: 58,
      w: 512,
      h: 112,
      italic: true,
    }),
  );
  const twL = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.072), techWord.mat);
  twL.position.set(0.722, 0.278, 0.14);
  twL.rotation.y = Math.PI / 2 + 0.06;
  const twR = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.072), techWord.mat);
  twR.position.set(-0.722, 0.278, 0.14);
  twR.rotation.y = -Math.PI / 2 - 0.06;
  group.add(twL, twR);

  const setRacingNumber = (num: string) => {
    const updated = drawNumberCanvas(num);
    const oldTex = numRes.tex;
    const newTex = new THREE.CanvasTexture(updated);
    newTex.colorSpace = THREE.SRGBColorSpace;
    newTex.anisotropy = 4;
    numRes.mat.map = newTex;
    numRes.mat.needsUpdate = true;
    oldTex.dispose();
    numRes.tex = newTex;
    numCanvas = updated;
  };

  const setVisible = (visible: boolean) => {
    group.visible = visible;
    drsWordMesh.visible = visible;
    drsWordRear.visible = visible;
  };

  const dispose = () => {
    textures.forEach((t) => t.dispose());
    materials.forEach((m) => m.dispose());
    numRes.tex.dispose();
    void numCanvas;
  };

  return {
    group,
    drsFrontDecal: drsWordMesh,
    drsRearDecal: drsWordRear,
    setRacingNumber,
    setVisible,
    dispose,
  };
}
