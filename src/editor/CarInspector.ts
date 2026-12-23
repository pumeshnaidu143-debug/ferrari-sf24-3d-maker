import * as THREE from 'three';

export interface InspectorCallbacks {
  onFocus(obj: THREE.Object3D): void;
  onVisibilityChange(obj: THREE.Object3D, visible: boolean): void;
  onResetPart(obj: THREE.Object3D): void;
  onTransformChange(): void;
  onToggleCollisions(show: boolean): void;
}

export class CarInspector {
  private container: HTMLElement;
  private currentObj: THREE.Object3D | null = null;
  private defaultTransforms = new Map<
    string,
    { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }
  >();
  private statsEl: HTMLElement | null = null;
  private fieldsEl: HTMLElement | null = null;
  private collisionsOn = false;

  constructor(container: HTMLElement, private callbacks: InspectorCallbacks) {
    this.container = container;
    this.renderEmpty();
  }

  public recordDefaults(root: THREE.Object3D) {
    this.defaultTransforms.clear();
    root.traverse((o) => {
      if (o.name) {
        this.defaultTransforms.set(o.name, {
          pos: [o.position.x, o.position.y, o.position.z],
          rot: [o.rotation.x, o.rotation.y, o.rotation.z],
          scale: [o.scale.x, o.scale.y, o.scale.z],
        });
      }
    });
  }

  public updateStats(stats: { triangles: number; meshes: number; drawCallsEstimate: number }, fps: number) {
    if (!this.statsEl) return;
    this.statsEl.innerHTML = `
      <div class="stat-item"><span>Triangles</span><strong>${stats.triangles.toLocaleString()}</strong></div>
      <div class="stat-item"><span>Meshes</span><strong>${stats.meshes}</strong></div>
      <div class="stat-item"><span>Draw Calls</span><strong>~${stats.drawCallsEstimate}</strong></div>
      <div class="stat-item"><span>Frame Rate</span><strong>${fps.toFixed(0)} FPS</strong></div>
    `;
  }

  public setSelected(obj: THREE.Object3D | null) {
    this.currentObj = obj;
    if (!obj) {
      this.renderEmpty();
      return;
    }
    this.renderObject(obj);
  }

  private renderEmpty() {
    this.container.innerHTML = `
      <div class="panel-section">
        <div class="section-label">Selection</div>
        <p class="muted-note">Click any car part in the viewport or Scene Hierarchy to inspect and edit its transform, visibility, or material.</p>
      </div>
      <div class="panel-section">
        <div class="section-label">Asset Specifications</div>
        <div class="spec-grid">
          <div class="spec-row"><span>Length</span><code>5.54 m</code></div>
          <div class="spec-row"><span>Width</span><code>2.00 m</code></div>
          <div class="spec-row"><span>Height</span><code>0.96 m</code></div>
          <div class="spec-row"><span>Wheelbase</span><code>3.58 m</code></div>
          <div class="spec-row"><span>Suspension</span><code>Push / Pull</code></div>
          <div class="spec-row"><span>Axes</span><code>+Y Up · +Z Fwd</code></div>
        </div>
      </div>
      <div class="panel-section">
        <label class="toggle-row">
          <span>Show Collision Shapes</span>
          <input type="checkbox" id="chk-collisions" ${this.collisionsOn ? 'checked' : ''} />
        </label>
      </div>
      <div class="panel-section">
        <div class="section-label">Scene Metrics</div>
        <div class="stats-grid" id="inspector-stats"></div>
      </div>
    `;
    this.statsEl = this.container.querySelector('#inspector-stats');
    const chk = this.container.querySelector('#chk-collisions') as HTMLInputElement | null;
    chk?.addEventListener('change', () => {
      this.collisionsOn = chk.checked;
      this.callbacks.onToggleCollisions(this.collisionsOn);
    });
  }

  private renderObject(obj: THREE.Object3D) {
    const matName = (obj as THREE.Mesh).isMesh
      ? ((obj as THREE.Mesh).material as THREE.Material)?.name || 'Shared PBR'
      : 'Assembly Group';

    const px = obj.position.x.toFixed(3);
    const py = obj.position.y.toFixed(3);
    const pz = obj.position.z.toFixed(3);
    const rx = THREE.MathUtils.radToDeg(obj.rotation.x).toFixed(1);
    const ry = THREE.MathUtils.radToDeg(obj.rotation.y).toFixed(1);
    const rz = THREE.MathUtils.radToDeg(obj.rotation.z).toFixed(1);
    const sx = obj.scale.x.toFixed(2);
    const sy = obj.scale.y.toFixed(2);
    const sz = obj.scale.z.toFixed(2);

    this.container.innerHTML = `
      <div class="panel-section">
        <div class="selected-header">
          <div class="selected-title">${obj.name || 'Unnamed Part'}</div>
          <span class="badge">${matName}</span>
        </div>
        <div class="btn-row">
          <button class="btn btn-sm" id="btn-insp-focus">Focus</button>
          <button class="btn btn-sm" id="btn-insp-vis">${obj.visible ? 'Hide' : 'Show'}</button>
          <button class="btn btn-sm" id="btn-insp-reset">Reset</button>
        </div>
      </div>
      <div class="panel-section" id="inspector-fields">
        <div class="section-label">Position (m)</div>
        <div class="vec3-row">
          <label><span>X</span><input type="number" step="0.02" data-axis="pos-x" value="${px}" /></label>
          <label><span>Y</span><input type="number" step="0.02" data-axis="pos-y" value="${py}" /></label>
          <label><span>Z</span><input type="number" step="0.02" data-axis="pos-z" value="${pz}" /></label>
        </div>
        <div class="section-label" style="margin-top:10px">Rotation (°)</div>
        <div class="vec3-row">
          <label><span>X</span><input type="number" step="1" data-axis="rot-x" value="${rx}" /></label>
          <label><span>Y</span><input type="number" step="1" data-axis="rot-y" value="${ry}" /></label>
          <label><span>Z</span><input type="number" step="1" data-axis="rot-z" value="${rz}" /></label>
        </div>
        <div class="section-label" style="margin-top:10px">Scale</div>
        <div class="vec3-row">
          <label><span>X</span><input type="number" step="0.05" data-axis="scl-x" value="${sx}" /></label>
          <label><span>Y</span><input type="number" step="0.05" data-axis="scl-y" value="${sy}" /></label>
          <label><span>Z</span><input type="number" step="0.05" data-axis="scl-z" value="${sz}" /></label>
        </div>
      </div>
      <div class="panel-section">
        <label class="toggle-row">
          <span>Show Collision Shapes</span>
          <input type="checkbox" id="chk-collisions" ${this.collisionsOn ? 'checked' : ''} />
        </label>
      </div>
      <div class="panel-section">
        <div class="section-label">Scene Metrics</div>
        <div class="stats-grid" id="inspector-stats"></div>
      </div>
    `;

    this.statsEl = this.container.querySelector('#inspector-stats');
    this.fieldsEl = this.container.querySelector('#inspector-fields');

    this.container.querySelector('#btn-insp-focus')?.addEventListener('click', () => {
      if (this.currentObj) this.callbacks.onFocus(this.currentObj);
    });
    const visBtn = this.container.querySelector('#btn-insp-vis') as HTMLButtonElement | null;
    visBtn?.addEventListener('click', () => {
      if (!this.currentObj) return;
      const next = !this.currentObj.visible;
      this.currentObj.visible = next;
      visBtn.textContent = next ? 'Hide' : 'Show';
      this.callbacks.onVisibilityChange(this.currentObj, next);
    });
    this.container.querySelector('#btn-insp-reset')?.addEventListener('click', () => {
      if (!this.currentObj) return;
      const def = this.defaultTransforms.get(this.currentObj.name);
      if (def) {
        this.currentObj.position.set(...def.pos);
        this.currentObj.rotation.set(...def.rot);
        this.currentObj.scale.set(...def.scale);
      }
      this.callbacks.onResetPart(this.currentObj);
      this.renderObject(this.currentObj);
    });
    const chk = this.container.querySelector('#chk-collisions') as HTMLInputElement | null;
    chk?.addEventListener('change', () => {
      this.collisionsOn = chk.checked;
      this.callbacks.onToggleCollisions(this.collisionsOn);
    });

    this.fieldsEl?.querySelectorAll('input').forEach((input) => {
      input.addEventListener('input', () => {
        if (!this.currentObj) return;
        const val = parseFloat(input.value);
        if (Number.isNaN(val)) return;
        const axis = input.dataset.axis;
        if (axis === 'pos-x') this.currentObj.position.x = val;
        if (axis === 'pos-y') this.currentObj.position.y = val;
        if (axis === 'pos-z') this.currentObj.position.z = val;
        if (axis === 'rot-x') this.currentObj.rotation.x = THREE.MathUtils.degToRad(val);
        if (axis === 'rot-y') this.currentObj.rotation.y = THREE.MathUtils.degToRad(val);
        if (axis === 'rot-z') this.currentObj.rotation.z = THREE.MathUtils.degToRad(val);
        if (axis === 'scl-x') this.currentObj.scale.x = Math.max(0.05, val);
        if (axis === 'scl-y') this.currentObj.scale.y = Math.max(0.05, val);
        if (axis === 'scl-z') this.currentObj.scale.z = Math.max(0.05, val);
        this.callbacks.onTransformChange();
      });
    });
  }
}
