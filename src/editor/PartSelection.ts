import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';

export type TransformMode = 'select' | 'translate' | 'rotate' | 'scale';

export interface SelectionChangeEvent {
  object: THREE.Object3D | null;
  partName: string;
}

export class PartSelection {
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private selected: THREE.Object3D | null = null;
  private boxHelper: THREE.BoxHelper | null = null;
  public readonly transformControls: TransformControls;
  private mode: TransformMode = 'select';
  private pointerDownPos = new THREE.Vector2();
  private selectableRoots: THREE.Object3D[] = [];
  private listeners = new Set<(e: SelectionChangeEvent) => void>();

  constructor(
    private scene: THREE.Scene,
    private camera: THREE.Camera,
    private domElement: HTMLElement,
    private onDraggingChange: (dragging: boolean) => void,
  ) {
    this.transformControls = new TransformControls(camera, domElement);
    this.transformControls.setSize(0.72);
    this.transformControls.enabled = false;
    this.scene.add(this.transformControls.getHelper());

    this.transformControls.addEventListener('dragging-changed', (ev) => {
      onDraggingChange(Boolean(ev.value));
    });

    this.transformControls.addEventListener('objectChange', () => {
      this.updateBoxHelper();
      if (this.selected) {
        this.emit();
      }
    });

    domElement.addEventListener('pointerdown', this.handlePointerDown);
    domElement.addEventListener('pointerup', this.handlePointerUp);
  }

  public setSelectableRoots(roots: THREE.Object3D[]) {
    this.selectableRoots = roots;
  }

  public onChange(cb: (e: SelectionChangeEvent) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit() {
    const evt: SelectionChangeEvent = {
      object: this.selected,
      partName: this.selected?.name || '',
    };
    this.listeners.forEach((fn) => fn(evt));
  }

  public setMode(mode: TransformMode) {
    this.mode = mode;
    if (mode === 'select' || !this.selected) {
      this.transformControls.enabled = false;
      this.transformControls.detach();
    } else {
      this.transformControls.setMode(mode);
      this.transformControls.enabled = true;
      this.transformControls.attach(this.selected);
    }
  }

  public getMode(): TransformMode {
    return this.mode;
  }

  public getSelected(): THREE.Object3D | null {
    return this.selected;
  }

  public select(obj: THREE.Object3D | null) {
    this.selected = obj;
    if (this.boxHelper) {
      this.scene.remove(this.boxHelper);
      this.boxHelper.dispose();
      this.boxHelper = null;
    }

    if (obj) {
      this.boxHelper = new THREE.BoxHelper(obj, 0xffd500);
      this.boxHelper.name = '__selection_helper';
      const mat = this.boxHelper.material as THREE.LineBasicMaterial;
      mat.transparent = true;
      mat.opacity = 0.72;
      mat.depthTest = false;
      this.boxHelper.renderOrder = 999;
      this.scene.add(this.boxHelper);
      if (this.mode !== 'select') {
        this.transformControls.setMode(this.mode);
        this.transformControls.enabled = true;
        this.transformControls.attach(obj);
      }
    } else {
      this.transformControls.enabled = false;
      this.transformControls.detach();
    }

    this.emit();
  }

  public updateBoxHelper() {
    if (this.boxHelper && this.selected) {
      this.boxHelper.setFromObject(this.selected);
      this.boxHelper.update();
    }
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos.set(e.clientX, e.clientY);
  };

  private handlePointerUp = (e: PointerEvent) => {
    // Ignore orbit drag releases
    if (this.pointerDownPos.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) > 5) return;
    if (this.transformControls.dragging) return;
    if (e.button !== 0) return;

    const rect = this.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.selectableRoots, true);
    const visibleHit = hits.find((h) => {
      if (!h.object.visible) return false;
      if (h.object.name.startsWith('__')) return false;
      return true;
    });

    if (visibleHit) {
      // Promote mesh click to meaningful parent component group when flagged
      let target: THREE.Object3D = visibleHit.object;
      if (target.userData.selectParent && target.parent) {
        target = target.parent;
      }
      this.select(target);
    } else {
      this.select(null);
    }
  };

  public dispose() {
    this.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.domElement.removeEventListener('pointerup', this.handlePointerUp);
    if (this.boxHelper) {
      this.scene.remove(this.boxHelper);
      this.boxHelper.dispose();
    }
    this.scene.remove(this.transformControls.getHelper());
    this.transformControls.dispose();
    this.listeners.clear();
  }
}
