import * as THREE from 'three';
import { CAMERA_PRESETS, type CameraPresetId } from './ShowroomCamera';
import type { LightingPreset } from './StudioLighting';
import type { CarAnimationControls, QualityLevel } from '../assets/cars/types';
import type { TransformMode } from '../editor/PartSelection';

export interface ShowroomUIHooks {
  onTransformMode(mode: TransformMode): void;
  onFocus(): void;
  onResetView(): void;
  onDuplicate(): void;
  onSave(): void;
  onExportGLB(): void;
  onCameraPreset(id: CameraPresetId): void;
  onLightingPreset(preset: LightingPreset): void;
  onBackgroundColor(hex: string): void;
  onGridToggle(visible: boolean): void;
  onQualityChange(level: QualityLevel): void;
  onTurntableToggle(): boolean;
  onTurntableSpeed(speed: number): void;
  onSelectObject(obj: THREE.Object3D): void;
  onFocusObject(obj: THREE.Object3D): void;
  onToggleVisibility(obj: THREE.Object3D, visible: boolean): void;
}

const SKIP_TREE_NAMES = new Set(['__selection_helper']);

export function buildHierarchyTree(
  container: HTMLElement,
  root: THREE.Object3D,
  selected: THREE.Object3D | null,
  hooks: Pick<ShowroomUIHooks, 'onSelectObject' | 'onFocusObject' | 'onToggleVisibility'>,
) {
  container.innerHTML = '';

  const renderNode = (obj: THREE.Object3D, depth: number): HTMLElement | null => {
    if (SKIP_TREE_NAMES.has(obj.name)) return null;
    // Show meaningful named groups and top-level component children (avoid huge clutter of tiny bolts)
    const isMajor =
      depth <= 2 ||
      obj.name.startsWith('FW_') ||
      obj.name.startsWith('RW_') ||
      obj.name.startsWith('DRS_') ||
      obj.name.startsWith('Halo_') ||
      obj.name.startsWith('Mirror_') ||
      obj.name.startsWith('Tire_') ||
      obj.name.startsWith('Wheel_Cover_') ||
      obj.name.startsWith('Front_Suspension') ||
      obj.name.startsWith('Rear_Suspension') ||
      obj.name.startsWith('Floor_') ||
      obj.name.startsWith('Diffuser_') ||
      obj.name.startsWith('Decal_');
    if (!isMajor) return null;

    const wrap = document.createElement('div');
    wrap.className = 'tree-node';

    const row = document.createElement('div');
    row.className = 'tree-row' + (selected === obj ? ' selected' : '');
    row.style.paddingLeft = `${8 + depth * 12}px`;

    const childrenContainer = document.createElement('div');
    childrenContainer.className = 'tree-children';

    const validChildren = obj.children
      .map((c) => renderNode(c, depth + 1))
      .filter((el): el is HTMLElement => Boolean(el));

    const toggle = document.createElement('button');
    toggle.className = 'tree-caret';
    toggle.type = 'button';
    if (validChildren.length > 0) {
      let expanded = depth < 2;
      toggle.textContent = expanded ? '▾' : '▸';
      childrenContainer.style.display = expanded ? 'block' : 'none';
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        expanded = !expanded;
        toggle.textContent = expanded ? '▾' : '▸';
        childrenContainer.style.display = expanded ? 'block' : 'none';
      });
    } else {
      toggle.textContent = '·';
      toggle.disabled = true;
    }

    const label = document.createElement('span');
    label.className = 'tree-label';
    label.textContent = obj.name || 'Node';
    if (!obj.visible) label.classList.add('is-hidden');

    const eye = document.createElement('button');
    eye.className = 'tree-eye' + (obj.visible ? '' : ' off');
    eye.type = 'button';
    eye.title = obj.visible ? 'Hide' : 'Show';
    eye.innerHTML = obj.visible
      ? `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>`
      : `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.8 21.8 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/></svg>`;

    eye.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = !obj.visible;
      obj.visible = next;
      hooks.onToggleVisibility(obj, next);
      eye.classList.toggle('off', !next);
      label.classList.toggle('is-hidden', !next);
      eye.innerHTML = next
        ? `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>`
        : `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.8 21.8 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/></svg>`;
    });

    row.addEventListener('click', () => hooks.onSelectObject(obj));
    row.addEventListener('dblclick', () => hooks.onFocusObject(obj));

    row.append(toggle, label, eye);
    wrap.append(row);
    validChildren.forEach((ch) => childrenContainer.appendChild(ch));
    if (validChildren.length > 0) wrap.append(childrenContainer);
    return wrap;
  };

  const treeEl = renderNode(root, 0);
  if (treeEl) container.appendChild(treeEl);
}

export function buildAnimationPanel(
  container: HTMLElement,
  anim: CarAnimationControls,
  hooks: Pick<ShowroomUIHooks, 'onTurntableToggle' | 'onTurntableSpeed'>,
  initialTurntableSpeed: number,
  turntablePlaying: boolean,
) {
  container.innerHTML = `
    <div class="panel-section">
      <div class="section-label">DRS Rear Wing Flap</div>
      <div class="slider-group">
        <label><span>Opening</span><code id="val-drs">${Math.round(anim.getDrsOpen() * 100)}%</code></label>
        <input type="range" id="rng-drs" min="0" max="1" step="0.01" value="${anim.getDrsOpen()}" />
      </div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn btn-sm" id="btn-drs-open">Open DRS</button>
        <button class="btn btn-sm" id="btn-drs-close">Close DRS</button>
      </div>
    </div>

    <div class="panel-section">
      <div class="section-label">Steering & Rolling</div>
      <div class="slider-group">
        <label><span>Front Steer</span><code id="val-steer">${Math.round(THREE.MathUtils.radToDeg(anim.getSteerAngle()))}°</code></label>
        <input type="range" id="rng-steer" min="-24" max="24" step="1" value="${Math.round(THREE.MathUtils.radToDeg(anim.getSteerAngle()))}" />
      </div>
      <div class="slider-group" style="margin-top:10px">
        <label><span>Wheel Spin</span><code id="val-spin">${anim.getWheelSpinRate().toFixed(1)} rad/s</code></label>
        <input type="range" id="rng-spin" min="0" max="24" step="0.5" value="${anim.getWheelSpinRate()}" />
      </div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn btn-sm" id="btn-roll-demo">Roll Test</button>
        <button class="btn btn-sm" id="btn-roll-stop">Stop</button>
      </div>
    </div>

    <div class="panel-section">
      <div class="section-label">Exploded Inspection</div>
      <div class="slider-group">
        <label><span>Separation</span><code id="val-explode">${Math.round(anim.getExplodeAmount() * 100)}%</code></label>
        <input type="range" id="rng-explode" min="0" max="1" step="0.01" value="${anim.getExplodeAmount()}" />
      </div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn btn-sm" id="btn-exp-open">Explode</button>
        <button class="btn btn-sm" id="btn-exp-close">Reassemble</button>
      </div>
    </div>

    <div class="panel-section">
      <div class="section-label">Showroom Turntable</div>
      <div class="btn-row" style="margin-bottom:10px">
        <button class="btn btn-sm ${turntablePlaying ? 'btn-accent' : ''}" id="btn-tt-toggle">${turntablePlaying ? 'Pause' : 'Play'} Turntable</button>
      </div>
      <div class="slider-group">
        <label><span>Rotation Speed</span><code id="val-tt-speed">${initialTurntableSpeed.toFixed(2)}</code></label>
        <input type="range" id="rng-tt-speed" min="-1.2" max="1.2" step="0.05" value="${initialTurntableSpeed}" />
      </div>
    </div>

    <div class="panel-section">
      <button class="btn btn-sm" id="btn-anim-reset" style="width:100%">Reset All Animations & Transforms</button>
    </div>
  `;

  const rngDrs = container.querySelector('#rng-drs') as HTMLInputElement;
  const valDrs = container.querySelector('#val-drs') as HTMLElement;
  rngDrs.addEventListener('input', () => {
    const v = parseFloat(rngDrs.value);
    anim.setDrsOpen(v);
    valDrs.textContent = `${Math.round(v * 100)}%`;
  });
  container.querySelector('#btn-drs-open')?.addEventListener('click', () => {
    anim.setDrsOpen(1);
    rngDrs.value = '1';
    valDrs.textContent = '100%';
  });
  container.querySelector('#btn-drs-close')?.addEventListener('click', () => {
    anim.setDrsOpen(0);
    rngDrs.value = '0';
    valDrs.textContent = '0%';
  });

  const rngSteer = container.querySelector('#rng-steer') as HTMLInputElement;
  const valSteer = container.querySelector('#val-steer') as HTMLElement;
  rngSteer.addEventListener('input', () => {
    const deg = parseFloat(rngSteer.value);
    anim.setSteerAngle(THREE.MathUtils.degToRad(deg));
    valSteer.textContent = `${Math.round(deg)}°`;
  });

  const rngSpin = container.querySelector('#rng-spin') as HTMLInputElement;
  const valSpin = container.querySelector('#val-spin') as HTMLElement;
  rngSpin.addEventListener('input', () => {
    const v = parseFloat(rngSpin.value);
    anim.setWheelSpinRate(v);
    valSpin.textContent = `${v.toFixed(1)} rad/s`;
  });
  container.querySelector('#btn-roll-demo')?.addEventListener('click', () => {
    anim.setWheelSpinRate(8.5);
    rngSpin.value = '8.5';
    valSpin.textContent = '8.5 rad/s';
  });
  container.querySelector('#btn-roll-stop')?.addEventListener('click', () => {
    anim.setWheelSpinRate(0);
    rngSpin.value = '0';
    valSpin.textContent = '0.0 rad/s';
  });

  const rngExp = container.querySelector('#rng-explode') as HTMLInputElement;
  const valExp = container.querySelector('#val-explode') as HTMLElement;
  rngExp.addEventListener('input', () => {
    const v = parseFloat(rngExp.value);
    anim.setExplodeAmount(v);
    valExp.textContent = `${Math.round(v * 100)}%`;
  });
  container.querySelector('#btn-exp-open')?.addEventListener('click', () => {
    anim.setExplodeAmount(1);
    rngExp.value = '1';
    valExp.textContent = '100%';
  });
  container.querySelector('#btn-exp-close')?.addEventListener('click', () => {
    anim.setExplodeAmount(0);
    rngExp.value = '0';
    valExp.textContent = '0%';
  });

  const ttBtn = container.querySelector('#btn-tt-toggle') as HTMLButtonElement;
  ttBtn.addEventListener('click', () => {
    const playing = hooks.onTurntableToggle();
    ttBtn.textContent = `${playing ? 'Pause' : 'Play'} Turntable`;
    ttBtn.classList.toggle('btn-accent', playing);
    const barBtn = document.querySelector('#btn-bar-turntable');
    barBtn?.classList.toggle('active', playing);
  });

  const rngTt = container.querySelector('#rng-tt-speed') as HTMLInputElement;
  const valTt = container.querySelector('#val-tt-speed') as HTMLElement;
  rngTt.addEventListener('input', () => {
    const s = parseFloat(rngTt.value);
    hooks.onTurntableSpeed(s);
    valTt.textContent = s.toFixed(2);
  });

  container.querySelector('#btn-anim-reset')?.addEventListener('click', () => {
    anim.resetTransforms();
    rngDrs.value = '0';
    valDrs.textContent = '0%';
    rngSteer.value = '0';
    valSteer.textContent = '0°';
    rngSpin.value = '0';
    valSpin.textContent = '0.0 rad/s';
    rngExp.value = '0';
    valExp.textContent = '0%';
  });
}

export function buildShowroomPanel(
  container: HTMLElement,
  currentLighting: LightingPreset,
  currentQuality: QualityLevel,
  hooks: Pick<
    ShowroomUIHooks,
    'onLightingPreset' | 'onBackgroundColor' | 'onGridToggle' | 'onQualityChange' | 'onExportGLB'
  >,
) {
  const lightings: Array<{ id: LightingPreset; label: string }> = [
    { id: 'studio', label: 'Studio' },
    { id: 'dramatic', label: 'Dramatic' },
    { id: 'daylight', label: 'Daylight' },
    { id: 'crimson', label: 'Crimson' },
  ];
  const qualities: Array<{ id: QualityLevel; label: string }> = [
    { id: 'low', label: 'Low' },
    { id: 'medium', label: 'Medium' },
    { id: 'high', label: 'High' },
    { id: 'ultra', label: 'Ultra' },
  ];

  container.innerHTML = `
    <div class="panel-section">
      <div class="section-label">Lighting Preset</div>
      <div class="grid-2">
        ${lightings
          .map(
            (l) =>
              `<button class="seg-btn ${l.id === currentLighting ? 'active' : ''}" data-light="${l.id}">${l.label}</button>`,
          )
          .join('')}
      </div>
    </div>

    <div class="panel-section">
      <div class="section-label">Background & Floor</div>
      <div class="color-row" style="margin-bottom:10px">
        <span style="font-size:11px;color:var(--text-muted)">Backdrop</span>
        <input type="color" id="showroom-bg-color" value="#0c0d12" />
      </div>
      <label class="toggle-row">
        <span>Show Floor Reference Grid</span>
        <input type="checkbox" id="chk-grid" />
      </label>
    </div>

    <div class="panel-section">
      <div class="section-label">Graphics Quality (PC / Android)</div>
      <div class="grid-2">
        ${qualities
          .map(
            (q) =>
              `<button class="seg-btn ${q.id === currentQuality ? 'active' : ''}" data-qual="${q.id}">${q.label}</button>`,
          )
          .join('')}
      </div>
      <p class="muted-note" style="margin-top:8px">Low/Medium reduce pixel ratio, shadow map size, and clearcoat for smooth Android performance.</p>
    </div>

    <div class="panel-section">
      <div class="section-label">Reusable Asset Export</div>
      <button class="btn btn-accent" id="btn-panel-export" style="width:100%">Export & Verify GLB</button>
      <div id="glb-status" class="glb-status"></div>
    </div>
  `;

  container.querySelectorAll('[data-light]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLElement).dataset.light as LightingPreset;
      container.querySelectorAll('[data-light]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      hooks.onLightingPreset(id);
    });
  });

  container.querySelector('#showroom-bg-color')?.addEventListener('input', (e) => {
    hooks.onBackgroundColor((e.target as HTMLInputElement).value);
  });

  container.querySelector('#chk-grid')?.addEventListener('change', (e) => {
    hooks.onGridToggle((e.target as HTMLInputElement).checked);
  });

  container.querySelectorAll('[data-qual]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = (btn as HTMLElement).dataset.qual as QualityLevel;
      container.querySelectorAll('[data-qual]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      hooks.onQualityChange(q);
    });
  });

  container.querySelector('#btn-panel-export')?.addEventListener('click', () => {
    hooks.onExportGLB();
  });
}

export function buildCameraBar(
  container: HTMLElement,
  activeId: CameraPresetId,
  onSelect: (id: CameraPresetId) => void,
  onTurntable: () => boolean,
) {
  container.innerHTML = '';
  for (const preset of CAMERA_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cam-btn' + (preset.id === activeId ? ' active' : '');
    btn.dataset.cam = preset.id;
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      container.querySelectorAll('.cam-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      onSelect(preset.id);
    });
    container.appendChild(btn);
  }

  const sep = document.createElement('div');
  sep.className = 'bar-sep';
  container.appendChild(sep);

  const tt = document.createElement('button');
  tt.type = 'button';
  tt.id = 'btn-bar-turntable';
  tt.className = 'cam-btn cam-tt';
  tt.textContent = 'Turntable';
  tt.addEventListener('click', () => {
    const playing = onTurntable();
    tt.classList.toggle('active', playing);
    const panelBtn = document.querySelector('#btn-tt-toggle') as HTMLButtonElement | null;
    if (panelBtn) {
      panelBtn.textContent = `${playing ? 'Pause' : 'Play'} Turntable`;
      panelBtn.classList.toggle('btn-accent', playing);
    }
  });
  container.appendChild(tt);
}
