import './styles.css';
import * as THREE from 'three';
import { getCarById } from './assets/cars/registry';
import type { CarBuildResult, QualityLevel } from './assets/cars/types';
import { StudioLighting, type LightingPreset } from './showroom/StudioLighting';
import { ShowroomCamera, type CameraPresetId } from './showroom/ShowroomCamera';
import { Turntable } from './showroom/Turntable';
import {
  buildAnimationPanel,
  buildCameraBar,
  buildHierarchyTree,
  buildShowroomPanel,
} from './showroom/ShowroomUI';
import { PartSelection, type TransformMode } from './editor/PartSelection';
import { CarInspector } from './editor/CarInspector';
import { MaterialEditor } from './editor/MaterialEditor';
import {
  buildExportAnimations,
  exportCarToGLB,
  triggerDownload,
  verifyGLBBuffer,
} from './export/CarGLBExporter';

const STORAGE_KEY = '3d-maker-sf24-state-v1';

interface SavedState {
  bodyColor: string;
  bodyRoughness: number;
  bodyMetalness: number;
  bodyClearcoat: number;
  racingNumber: string;
  decalsVisible: boolean;
  lighting: LightingPreset;
  quality: QualityLevel;
}

function detectInitialQuality(): QualityLevel {
  const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  return isMobile ? 'medium' : 'high';
}

function loadSavedState(): Partial<SavedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<SavedState>) : {};
  } catch {
    return {};
  }
}

function showToast(msg: string, duration = 2600) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  window.clearTimeout((el as unknown as { _tid?: number })._tid);
  (el as unknown as { _tid?: number })._tid = window.setTimeout(() => {
    el.classList.remove('show');
  }, duration);
}

// ---------------------------------------------------------------------------
// Core Three.js Renderer, Scene & Showroom Setup
// ---------------------------------------------------------------------------
const canvas = document.getElementById('viewport') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true, // allows clean screenshots / canvas captures
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setSize(window.innerWidth, window.innerHeight);

const saved = loadSavedState();
let currentQuality: QualityLevel = saved.quality ?? detectInitialQuality();
let currentLighting: LightingPreset = saved.lighting ?? 'studio';

const applyPixelRatio = (q: QualityLevel) => {
  const dpr = window.devicePixelRatio || 1;
  if (q === 'low') renderer.setPixelRatio(Math.min(dpr, 1.0));
  else if (q === 'medium') renderer.setPixelRatio(Math.min(dpr, 1.5));
  else if (q === 'high') renderer.setPixelRatio(Math.min(dpr, 2.0));
  else renderer.setPixelRatio(Math.min(dpr, 2.25));
};
applyPixelRatio(currentQuality);

const scene = new THREE.Scene();
const lighting = new StudioLighting(renderer, scene);
lighting.setPreset(currentLighting);
lighting.applyQuality(currentQuality);

const showroomCam = new ShowroomCamera(canvas, window.innerWidth, window.innerHeight);

// Car collection root (supports duplication of complete cars!)
const carsGroup = new THREE.Group();
carsGroup.name = 'Cars_Collection';
scene.add(carsGroup);

const carAsset = getCarById('ferrari-sf24')!;
const activeCar: CarBuildResult = carAsset.build({
  quality: currentQuality,
  racingNumber: saved.racingNumber ?? '16',
  includeCollisions: false,
});
carsGroup.add(activeCar.root);
carsGroup.add(activeCar.collisionGroup);

// Apply any saved material preferences
if (saved.bodyColor) activeCar.materialControls.setBodyColor(saved.bodyColor);
if (typeof saved.bodyRoughness === 'number') activeCar.materialControls.setBodyRoughness(saved.bodyRoughness);
if (typeof saved.bodyMetalness === 'number') activeCar.materialControls.setBodyMetalness(saved.bodyMetalness);
if (typeof saved.bodyClearcoat === 'number') activeCar.materialControls.setBodyClearcoat(saved.bodyClearcoat);
if (typeof saved.decalsVisible === 'boolean') activeCar.materialControls.setDecalsVisible(saved.decalsVisible);

const duplicatedCars: THREE.Group[] = [];

const turntable = new Turntable(activeCar.root, (angle) => {
  lighting.setContactShadowRotation(angle);
});

// ---------------------------------------------------------------------------
// Selection, TransformControls & UI Wiring
// ---------------------------------------------------------------------------
const selection = new PartSelection(scene, showroomCam.camera, canvas, (dragging) => {
  showroomCam.controls.enabled = !dragging;
});
selection.setSelectableRoots([activeCar.root]);

const hierarchyEl = document.getElementById('hierarchy-container')!;
const paneInspect = document.getElementById('pane-inspect')!;
const paneMaterial = document.getElementById('pane-material')!;
const paneAnimate = document.getElementById('pane-animate')!;
const paneShowroom = document.getElementById('pane-showroom')!;
const cameraBarEl = document.getElementById('camera-bar')!;
const carCountChip = document.getElementById('car-count-chip')!;

const inspector = new CarInspector(paneInspect, {
  onFocus: (obj) => showroomCam.focusObject(obj),
  onVisibilityChange: () => refreshHierarchy(),
  onResetPart: () => {
    selection.updateBoxHelper();
  },
  onTransformChange: () => {
    selection.updateBoxHelper();
  },
  onToggleCollisions: (show) => {
    activeCar.collisionGroup.visible = show;
  },
});
inspector.recordDefaults(activeCar.root);
inspector.updateStats(activeCar.getStats(), 60);

const refreshHierarchy = () => {
  buildHierarchyTree(hierarchyEl, activeCar.root, selection.getSelected(), {
    onSelectObject: (obj) => selection.select(obj),
    onFocusObject: (obj) => {
      selection.select(obj);
      showroomCam.focusObject(obj);
    },
    onToggleVisibility: () => {
      selection.updateBoxHelper();
    },
  });
};
refreshHierarchy();

selection.onChange((evt) => {
  inspector.setSelected(evt.object);
  refreshHierarchy();
});

new MaterialEditor(paneMaterial, activeCar.materialControls, () => {});

const handleExportGLB = async (download = true) => {
  const statusEl = document.getElementById('glb-status');
  if (statusEl) {
    statusEl.className = 'glb-status';
    statusEl.textContent = 'Exporting & verifying GLB...';
  }
  showToast('Exporting Ferrari SF-24 GLB...');
  // Export assembled car at origin (reset turntable angle temporarily)
  const prevRotY = activeCar.root.rotation.y;
  activeCar.root.rotation.y = 0;
  activeCar.root.updateMatrixWorld(true);

  try {
    const clips = buildExportAnimations(activeCar.root);
    const res = await exportCarToGLB(activeCar.root, 'ferrari_sf24.glb', {
      animations: clips,
      onlyVisible: true,
    });
    const report = await verifyGLBBuffer(res.arrayBuffer);
    if (download) triggerDownload(res);

    const mb = (res.byteLength / (1024 * 1024)).toFixed(2);
    const summary = report.ok
      ? `OK · ${mb} MB · ${report.meshCount} meshes · ${report.boundsSize.join('×')} m · ${report.animations.length} anims`
      : `Issues: ${report.issues.join('; ')}`;
    if (statusEl) {
      statusEl.className = 'glb-status' + (report.ok ? ' ok' : '');
      statusEl.textContent = summary;
    }
    showToast(report.ok ? `Exported ferrari_sf24.glb (${mb} MB, verified)` : `GLB check warnings: ${report.issues.length}`, 3600);
    return { res, report };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (statusEl) statusEl.textContent = `Export failed: ${msg}`;
    showToast(`Export failed: ${msg}`, 4000);
    throw err;
  } finally {
    activeCar.root.rotation.y = prevRotY;
    activeCar.root.updateMatrixWorld(true);
  }
};

buildAnimationPanel(
  paneAnimate,
  activeCar.animationControls,
  {
    onTurntableToggle: () => turntable.toggle(),
    onTurntableSpeed: (speed) => {
      turntable.speed = speed;
    },
  },
  turntable.speed,
  turntable.playing,
);

const setQuality = (level: QualityLevel) => {
  currentQuality = level;
  applyPixelRatio(level);
  lighting.applyQuality(level);
  activeCar.applyQuality(level);
  showToast(`Quality set to ${level.toUpperCase()}`);
};

const setLighting = (preset: LightingPreset) => {
  currentLighting = preset;
  lighting.setPreset(preset);
};

buildShowroomPanel(paneShowroom, currentLighting, currentQuality, {
  onLightingPreset: setLighting,
  onBackgroundColor: (hex) => lighting.setBackgroundHex(hex),
  onGridToggle: (vis) => lighting.setGridVisible(vis),
  onQualityChange: setQuality,
  onExportGLB: () => void handleExportGLB(true),
});

buildCameraBar(
  cameraBarEl,
  'hero',
  (id) => showroomCam.setPreset(id),
  () => turntable.toggle(),
);

// ---------------------------------------------------------------------------
// Top Toolbar & Drawer Events
// ---------------------------------------------------------------------------
const setTransformMode = (mode: TransformMode) => {
  selection.setMode(mode);
  document.querySelectorAll('[data-mode]').forEach((b) => {
    b.classList.toggle('active', (b as HTMLElement).dataset.mode === mode);
  });
};

document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setTransformMode((btn as HTMLElement).dataset.mode as TransformMode);
  });
});

document.getElementById('btn-focus')?.addEventListener('click', () => {
  showroomCam.focusObject(selection.getSelected() ?? activeCar.root);
});

document.getElementById('btn-reset-view')?.addEventListener('click', () => {
  turntable.reset();
  showroomCam.setPreset('hero');
  cameraBarEl.querySelectorAll('.cam-btn').forEach((b) => {
    b.classList.toggle('active', (b as HTMLElement).dataset.cam === 'hero');
  });
});

document.getElementById('btn-duplicate')?.addEventListener('click', () => {
  const clone = activeCar.root.clone(true);
  const idx = duplicatedCars.length + 1;
  clone.name = `Ferrari_SF24_Copy_${idx}`;
  clone.position.set(idx * 2.55, 0, idx * -0.4);
  carsGroup.add(clone);
  duplicatedCars.push(clone);
  carCountChip.textContent = `${duplicatedCars.length + 1} cars`;
  showToast(`Duplicated car #${idx + 1} alongside primary model`);
});

document.getElementById('btn-save')?.addEventListener('click', () => {
  const ms = activeCar.materialControls.getState();
  const payload: SavedState = {
    bodyColor: ms.bodyColor,
    bodyRoughness: ms.bodyRoughness,
    bodyMetalness: ms.bodyMetalness,
    bodyClearcoat: ms.bodyClearcoat,
    racingNumber: ms.racingNumber,
    decalsVisible: ms.decalsVisible,
    lighting: currentLighting,
    quality: currentQuality,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    showToast('Saved car configuration locally');
  } catch {
    showToast('Could not save to localStorage');
  }
});

document.getElementById('btn-export-glb')?.addEventListener('click', () => {
  void handleExportGLB(true);
});

// Right panel tabs
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = (btn as HTMLElement).dataset.tab!;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.tab-pane').forEach((p) => {
      p.classList.toggle('active', p.id === `pane-${tab}`);
    });
  });
});

// Responsive drawer collapsing (auto-collapse on mobile width <= 960px!)
const leftPanel = document.getElementById('left-panel')!;
const rightPanel = document.getElementById('right-panel')!;
const leftToggle = document.getElementById('btn-toggle-left')!;
const rightToggle = document.getElementById('btn-toggle-right')!;

const syncToggleVisibility = () => {
  leftToggle.style.display = leftPanel.classList.contains('collapsed') ? 'block' : 'none';
  rightToggle.style.display = rightPanel.classList.contains('collapsed') ? 'block' : 'none';
};

// Close button header affordance via clicking panel header on narrow screens
if (window.innerWidth <= 960) {
  leftPanel.classList.add('collapsed');
  rightPanel.classList.add('collapsed');
}
syncToggleVisibility();

leftToggle.addEventListener('click', () => {
  leftPanel.classList.remove('collapsed');
  syncToggleVisibility();
});
rightToggle.addEventListener('click', () => {
  rightPanel.classList.remove('collapsed');
  syncToggleVisibility();
});

// Add compact close buttons to panels
const leftClose = document.createElement('button');
leftClose.className = 'btn btn-sm';
leftClose.textContent = '×';
leftClose.title = 'Collapse';
leftClose.style.padding = '1px 6px';
leftClose.addEventListener('click', () => {
  leftPanel.classList.add('collapsed');
  syncToggleVisibility();
});
leftPanel.querySelector('.panel-header')?.appendChild(leftClose);

const rightClose = document.createElement('button');
rightClose.className = 'btn btn-sm';
rightClose.textContent = '×';
rightClose.title = 'Collapse editor';
rightClose.style.position = 'absolute';
rightClose.style.top = '7px';
rightClose.style.right = '6px';
rightClose.style.padding = '2px 6px';
rightClose.style.zIndex = '4';
rightClose.style.display = window.innerWidth <= 960 ? 'block' : 'none';
rightClose.addEventListener('click', () => {
  rightPanel.classList.add('collapsed');
  syncToggleVisibility();
});
rightPanel.appendChild(rightClose);

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  const k = e.key.toLowerCase();
  if (k === 'q') setTransformMode('select');
  else if (k === 'w') setTransformMode('translate');
  else if (k === 'e') setTransformMode('rotate');
  else if (k === 'r') setTransformMode('scale');
  else if (k === 'f') showroomCam.focusObject(selection.getSelected() ?? activeCar.root);
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  showroomCam.resize(w, h);
  rightClose.style.display = w <= 960 ? 'block' : 'none';
});

// ---------------------------------------------------------------------------
// Animation & Render Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
let fpsFrames = 0;
let fpsAccum = 0;
let currentFps = 60;
let statsTimer = 0;
let loopPaused = false;

const renderFrame = (dt: number) => {
  turntable.update(dt);
  activeCar.animationControls.update(dt);
  showroomCam.update(dt);
  selection.updateBoxHelper();
  renderer.render(scene, showroomCam.camera);
};

const animate = () => {
  requestAnimationFrame(animate);
  if (loopPaused) return;
  const dt = Math.min(0.05, clock.getDelta());
  renderFrame(dt);

  fpsFrames++;
  fpsAccum += dt;
  statsTimer += dt;
  if (fpsAccum >= 0.4) {
    currentFps = fpsFrames / fpsAccum;
    fpsFrames = 0;
    fpsAccum = 0;
  }
  if (statsTimer >= 0.5) {
    statsTimer = 0;
    inspector.updateStats(activeCar.getStats(), currentFps);
  }
};
animate();

// Expose clean automation handle for visual QA & GLB reimport verification
declare global {
  interface Window {
    __SF24_APP__?: {
      setCameraPreset(id: CameraPresetId, instant?: boolean): void;
      setCameraCustom(pos: [number, number, number], target: [number, number, number], fov?: number): void;
      setDrs(val: number): void;
      setSteer(deg: number): void;
      setExplode(val: number): void;
      setLighting(preset: LightingPreset): void;
      setQuality(level: QualityLevel): void;
      setPanelsVisible(visible: boolean): void;
      setRacingNumber(num: string): void;
      setLoopPaused(paused: boolean): void;
      renderNow(): void;
      getStats(): ReturnType<CarBuildResult['getStats']> & { boundsSize: number[]; boundsMinY: number };
      exportAndVerifyGLB(): Promise<{
        ok: boolean;
        byteLength: number;
        meshCount: number;
        boundsSize: [number, number, number];
        boundsMinY: number;
        animations: string[];
        issues: string[];
      }>;
    };
  }
}

window.__SF24_APP__ = {
  setCameraPreset: (id, instant = true) => {
    showroomCam.setPreset(id, instant);
    cameraBarEl.querySelectorAll('.cam-btn').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.cam === id);
    });
  },
  setCameraCustom: (pos, target, fov = 36) => {
    showroomCam.moveTo(new THREE.Vector3(...pos), new THREE.Vector3(...target), fov, true);
  },
  setDrs: (val) => {
    activeCar.animationControls.setDrsOpen(val);
    for (let i = 0; i < 60; i++) activeCar.animationControls.update(0.05);
  },
  setSteer: (deg) => {
    activeCar.animationControls.setSteerAngle(THREE.MathUtils.degToRad(deg));
    for (let i = 0; i < 60; i++) activeCar.animationControls.update(0.05);
  },
  setExplode: (val) => {
    activeCar.animationControls.setExplodeAmount(val);
    for (let i = 0; i < 80; i++) activeCar.animationControls.update(0.05);
  },
  setLighting,
  setQuality,
  setPanelsVisible: (vis) => {
    leftPanel.classList.toggle('collapsed', !vis);
    rightPanel.classList.toggle('collapsed', !vis);
    const bar = document.getElementById('camera-bar')!;
    const top = document.getElementById('topbar')!;
    bar.style.display = vis ? 'flex' : 'none';
    top.style.display = vis ? 'flex' : 'none';
    leftToggle.style.display = 'none';
    rightToggle.style.display = 'none';
  },
  setRacingNumber: (n) => activeCar.materialControls.setRacingNumber(n),
  setLoopPaused: (paused) => {
    loopPaused = paused;
  },
  renderNow: () => {
    renderFrame(0.016);
  },
  getStats: () => {
    const b = new THREE.Box3().setFromObject(activeCar.root);
    const s = new THREE.Vector3();
    b.getSize(s);
    return {
      ...activeCar.getStats(),
      boundsSize: [Number(s.x.toFixed(3)), Number(s.y.toFixed(3)), Number(s.z.toFixed(3))],
      boundsMinY: Number(b.min.y.toFixed(3)),
    };
  },
  exportAndVerifyGLB: async () => {
    const { res, report } = await handleExportGLB(false);
    return { byteLength: res.byteLength, ...report };
  },
};
