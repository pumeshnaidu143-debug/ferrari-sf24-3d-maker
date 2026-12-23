import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type CameraPresetId =
  | 'hero'
  | 'front'
  | 'rear'
  | 'left'
  | 'right'
  | 'top'
  | 'rear34'
  | 'cockpit'
  | 'underfloor'
  | 'wheel';

export interface CameraPresetSpec {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
}

export const CAMERA_PRESETS: CameraPresetSpec[] = [
  {
    id: 'hero',
    label: 'Front 3/4',
    position: [4.25, 1.48, 4.75],
    target: [0, 0.38, 0.08],
    fov: 35,
  },
  {
    id: 'front',
    label: 'Front',
    position: [0, 0.72, 5.45],
    target: [0, 0.4, 0.3],
    fov: 34,
  },
  {
    id: 'rear',
    label: 'Rear',
    position: [0, 0.88, -5.25],
    target: [0, 0.48, -0.35],
    fov: 34,
  },
  {
    id: 'left',
    label: 'Left',
    position: [7.6, 0.82, 0.08],
    target: [0, 0.42, 0.08],
    fov: 34,
  },
  {
    id: 'right',
    label: 'Right',
    position: [-7.6, 0.82, 0.08],
    target: [0, 0.42, 0.08],
    fov: 34,
  },
  {
    id: 'top',
    label: 'Top',
    position: [0, 10.6, 0.08],
    target: [0, 0.25, 0.06],
    fov: 38,
  },
  {
    id: 'rear34',
    label: 'Rear 3/4',
    position: [-3.9, 1.52, -4.15],
    target: [0, 0.42, -0.25],
    fov: 36,
  },
  {
    id: 'cockpit',
    label: 'Cockpit',
    position: [0.68, 1.24, -0.28],
    target: [0, 0.58, 0.65],
    fov: 42,
  },
  {
    id: 'underfloor',
    label: 'Underfloor',
    position: [2.65, 0.16, -2.55],
    target: [0, 0.14, -0.6],
    fov: 42,
  },
  {
    id: 'wheel',
    label: 'Wheel',
    position: [2.05, 0.52, 2.38],
    target: [0.76, 0.36, 1.8],
    fov: 36,
  },
];

export class ShowroomCamera {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private transActive = false;
  private transElapsed = 0;
  private transDuration = 0.75;
  private startPos = new THREE.Vector3();
  private endPos = new THREE.Vector3();
  private startTarget = new THREE.Vector3();
  private endTarget = new THREE.Vector3();
  private startFov = 36;
  private endFov = 36;

  constructor(domElement: HTMLElement, width: number, height: number) {
    this.camera = new THREE.PerspectiveCamera(36, Math.max(1, width) / Math.max(1, height), 0.04, 120);
    const hero = CAMERA_PRESETS[0];
    this.camera.position.set(...hero.position);

    this.controls = new OrbitControls(this.camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = true;
    this.controls.panSpeed = 0.85;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.9;
    this.controls.minDistance = 0.65;
    this.controls.maxDistance = 16.0;
    // Allow low inspection angles down to near-floor (0.02 rad above floor plane) for underfloor view
    this.controls.maxPolarAngle = Math.PI * 0.496;
    this.controls.minPolarAngle = 0.04;
    this.controls.target.set(...hero.target);
    this.controls.update();

    // Cancel camera tween if user manually interacts
    this.controls.addEventListener('start', () => {
      this.transActive = false;
    });
  }

  public setPreset(id: CameraPresetId, instant = false) {
    const spec = CAMERA_PRESETS.find((p) => p.id === id) ?? CAMERA_PRESETS[0];
    this.moveTo(
      new THREE.Vector3(...spec.position),
      new THREE.Vector3(...spec.target),
      spec.fov ?? 36,
      instant,
    );
  }

  public moveTo(pos: THREE.Vector3, target: THREE.Vector3, fov = 36, instant = false) {
    if (instant) {
      this.transActive = false;
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      return;
    }
    this.startPos.copy(this.camera.position);
    this.endPos.copy(pos);
    this.startTarget.copy(this.controls.target);
    this.endTarget.copy(target);
    this.startFov = this.camera.fov;
    this.endFov = fov;
    this.transElapsed = 0;
    this.transDuration = 0.72;
    this.transActive = true;
  }

  public focusObject(object: THREE.Object3D, instant = false) {
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return;
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const radius = Math.max(0.28, size.length() * 0.55);
    const dir = new THREE.Vector3()
      .subVectors(this.camera.position, this.controls.target)
      .normalize();
    if (dir.lengthSq() < 0.01) dir.set(0.7, 0.35, 0.7).normalize();
    const dist = radius / Math.sin(THREE.MathUtils.degToRad(this.camera.fov * 0.45));
    const newPos = center.clone().addScaledVector(dir, THREE.MathUtils.clamp(dist, 0.85, 11));
    newPos.y = Math.max(0.14, newPos.y);
    this.moveTo(newPos, center, 36, instant);
  }

  public resize(width: number, height: number) {
    this.camera.aspect = Math.max(1, width) / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  public update(dt: number) {
    if (this.transActive) {
      this.transElapsed += dt;
      const t = Math.min(1, this.transElapsed / this.transDuration);
      // Smooth easeInOutCubic
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(this.startPos, this.endPos, e);
      this.controls.target.lerpVectors(this.startTarget, this.endTarget, e);
      this.camera.fov = THREE.MathUtils.lerp(this.startFov, this.endFov, e);
      this.camera.updateProjectionMatrix();
      if (t >= 1) this.transActive = false;
    }
    this.controls.update();
  }

  public dispose() {
    this.controls.dispose();
  }
}
