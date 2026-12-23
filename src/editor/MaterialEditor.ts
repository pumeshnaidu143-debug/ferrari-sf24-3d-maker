import type { CarMaterialControls } from '../assets/cars/types';

export class MaterialEditor {
  constructor(
    private container: HTMLElement,
    private controls: CarMaterialControls,
    private onUpdate?: () => void,
  ) {
    this.render();
  }

  public setControls(controls: CarMaterialControls) {
    this.controls = controls;
    this.render();
  }

  private render() {
    const s = this.controls.getState();
    const swatches = [
      { label: 'Rosso SF-24', hex: '#c8101c' },
      { label: 'Rosso Corsa', hex: '#df0014' },
      { label: 'Monza Wine', hex: '#7c0c16' },
      { label: 'Giallo Modena', hex: '#ffd500' },
      { label: 'Azzurro Dino', hex: '#145a9e' },
      { label: 'Carbon Stealth', hex: '#222428' },
    ];
    const compounds = [
      { label: 'Soft', hex: '#e10600' },
      { label: 'Medium', hex: '#ffd100' },
      { label: 'Hard', hex: '#f0f0f0' },
    ];

    this.container.innerHTML = `
      <div class="panel-section">
        <div class="section-label">Body Finish Preset</div>
        <div class="seg-row">
          <button class="seg-btn" data-finish="matte">Matte</button>
          <button class="seg-btn active" data-finish="satin">Satin</button>
          <button class="seg-btn" data-finish="gloss">Gloss</button>
        </div>
      </div>

      <div class="panel-section">
        <div class="section-label">Body Paint Color</div>
        <div class="color-row">
          <input type="color" id="mat-body-color" value="${s.bodyColor}" />
          <code id="mat-body-hex">${s.bodyColor.toUpperCase()}</code>
        </div>
        <div class="swatch-row">
          ${swatches
            .map(
              (sw) =>
                `<button class="swatch" title="${sw.label}" data-swatch="${sw.hex}" style="background:${sw.hex}"></button>`,
            )
            .join('')}
        </div>
      </div>

      <div class="panel-section">
        <div class="slider-group">
          <label><span>Roughness</span><code id="val-rough">${s.bodyRoughness.toFixed(2)}</code></label>
          <input type="range" id="rng-rough" min="0.06" max="0.95" step="0.01" value="${s.bodyRoughness}" />
        </div>
        <div class="slider-group">
          <label><span>Metalness</span><code id="val-metal">${s.bodyMetalness.toFixed(2)}</code></label>
          <input type="range" id="rng-metal" min="0" max="0.95" step="0.01" value="${s.bodyMetalness}" />
        </div>
        <div class="slider-group">
          <label><span>Clearcoat</span><code id="val-clear">${s.bodyClearcoat.toFixed(2)}</code></label>
          <input type="range" id="rng-clear" min="0" max="1" step="0.02" value="${s.bodyClearcoat}" />
        </div>
      </div>

      <div class="panel-section">
        <div class="section-label">Carbon Fiber Weave</div>
        <div class="slider-group">
          <label><span>Weave Scale</span><code id="val-cscale">${s.carbonScale.toFixed(0)}</code></label>
          <input type="range" id="rng-cscale" min="2" max="20" step="1" value="${s.carbonScale}" />
        </div>
        <div class="slider-group">
          <label><span>Carbon Roughness</span><code id="val-crough">${s.carbonRoughness.toFixed(2)}</code></label>
          <input type="range" id="rng-crough" min="0.2" max="1" step="0.02" value="${s.carbonRoughness}" />
        </div>
      </div>

      <div class="panel-section">
        <div class="section-label">Tires & Compound</div>
        <div class="color-row" style="margin-bottom:8px">
          <span style="font-size:11px;color:var(--text-muted)">Rubber</span>
          <input type="color" id="mat-tire-color" value="${s.tireColor}" />
        </div>
        <div class="seg-row">
          ${compounds
            .map(
              (c) =>
                `<button class="seg-btn ${c.hex === s.tireCompoundColor ? 'active' : ''}" data-comp="${c.hex}">
                  <span class="dot" style="background:${c.hex}"></span>${c.label}
                </button>`,
            )
            .join('')}
        </div>
      </div>

      <div class="panel-section">
        <div class="section-label">Livery & Racing Number</div>
        <label class="toggle-row" style="margin-bottom:8px">
          <span>Show Decals & Stripes</span>
          <input type="checkbox" id="chk-decals" ${s.decalsVisible ? 'checked' : ''} />
        </label>
        <div class="inline-field">
          <span>Car #</span>
          <input type="text" id="inp-race-num" maxlength="2" value="${s.racingNumber}" />
          <button class="btn btn-sm" data-num="16">#16</button>
          <button class="btn btn-sm" data-num="55">#55</button>
        </div>
        <p class="muted-note" style="margin-top:8px">Original substitute decals used to respect brand trademarks and licensing.</p>
      </div>
    `;

    const colorInp = this.container.querySelector('#mat-body-color') as HTMLInputElement;
    const hexEl = this.container.querySelector('#mat-body-hex') as HTMLElement;
    const roughInp = this.container.querySelector('#rng-rough') as HTMLInputElement;
    const metalInp = this.container.querySelector('#rng-metal') as HTMLInputElement;
    const clearInp = this.container.querySelector('#rng-clear') as HTMLInputElement;

    const syncPaintUI = () => {
      const st = this.controls.getState();
      roughInp.value = String(st.bodyRoughness);
      metalInp.value = String(st.bodyMetalness);
      clearInp.value = String(st.bodyClearcoat);
      (this.container.querySelector('#val-rough') as HTMLElement).textContent = st.bodyRoughness.toFixed(2);
      (this.container.querySelector('#val-metal') as HTMLElement).textContent = st.bodyMetalness.toFixed(2);
      (this.container.querySelector('#val-clear') as HTMLElement).textContent = st.bodyClearcoat.toFixed(2);
      this.onUpdate?.();
    };

    this.container.querySelectorAll('[data-finish]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = (btn as HTMLElement).dataset.finish as 'matte' | 'satin' | 'gloss';
        this.controls.setFinishPreset(preset);
        this.container.querySelectorAll('[data-finish]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        syncPaintUI();
      });
    });

    colorInp.addEventListener('input', () => {
      this.controls.setBodyColor(colorInp.value);
      hexEl.textContent = colorInp.value.toUpperCase();
      this.onUpdate?.();
    });

    this.container.querySelectorAll('[data-swatch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hex = (btn as HTMLElement).dataset.swatch!;
        colorInp.value = hex;
        hexEl.textContent = hex.toUpperCase();
        this.controls.setBodyColor(hex);
        this.onUpdate?.();
      });
    });

    roughInp.addEventListener('input', () => {
      this.controls.setBodyRoughness(parseFloat(roughInp.value));
      syncPaintUI();
    });
    metalInp.addEventListener('input', () => {
      this.controls.setBodyMetalness(parseFloat(metalInp.value));
      syncPaintUI();
    });
    clearInp.addEventListener('input', () => {
      this.controls.setBodyClearcoat(parseFloat(clearInp.value));
      syncPaintUI();
    });

    const cScale = this.container.querySelector('#rng-cscale') as HTMLInputElement;
    cScale.addEventListener('input', () => {
      const v = parseFloat(cScale.value);
      this.controls.setCarbonScale(v);
      (this.container.querySelector('#val-cscale') as HTMLElement).textContent = v.toFixed(0);
      this.onUpdate?.();
    });
    const cRough = this.container.querySelector('#rng-crough') as HTMLInputElement;
    cRough.addEventListener('input', () => {
      const v = parseFloat(cRough.value);
      this.controls.setCarbonRoughness(v);
      (this.container.querySelector('#val-crough') as HTMLElement).textContent = v.toFixed(2);
      this.onUpdate?.();
    });

    const tireColor = this.container.querySelector('#mat-tire-color') as HTMLInputElement;
    tireColor.addEventListener('input', () => {
      this.controls.setTireColor(tireColor.value);
      this.onUpdate?.();
    });

    this.container.querySelectorAll('[data-comp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hex = (btn as HTMLElement).dataset.comp!;
        this.controls.setTireCompoundColor(hex);
        this.container.querySelectorAll('[data-comp]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.onUpdate?.();
      });
    });

    const chkDecals = this.container.querySelector('#chk-decals') as HTMLInputElement;
    chkDecals.addEventListener('change', () => {
      this.controls.setDecalsVisible(chkDecals.checked);
      this.onUpdate?.();
    });

    const inpNum = this.container.querySelector('#inp-race-num') as HTMLInputElement;
    inpNum.addEventListener('input', () => {
      this.controls.setRacingNumber(inpNum.value);
      this.onUpdate?.();
    });
    this.container.querySelectorAll('[data-num]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const n = (btn as HTMLElement).dataset.num!;
        inpNum.value = n;
        this.controls.setRacingNumber(n);
        this.onUpdate?.();
      });
    });
  }
}
