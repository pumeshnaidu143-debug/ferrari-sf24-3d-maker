import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';

export interface GLBExportResult {
  blob: Blob;
  arrayBuffer: ArrayBuffer;
  byteLength: number;
  filename: string;
}

/**
 * Exports a Three.js car hierarchy to binary glTF (.glb), preserving named nodes,
 * wheel/steering pivots, PBR materials, canvas textures, and optional animation clips.
 */
export async function exportCarToGLB(
  carRoot: THREE.Object3D,
  filename = 'ferrari_sf24.glb',
  options?: {
    animations?: THREE.AnimationClip[];
    onlyVisible?: boolean;
  },
): Promise<GLBExportResult> {
  const exporter = new GLTFExporter();
  const buffer = await exporter.parseAsync(carRoot, {
    binary: true,
    onlyVisible: options?.onlyVisible ?? true,
    animations: options?.animations ?? [],
    includeCustomExtensions: false,
  });

  if (!(buffer instanceof ArrayBuffer)) {
    throw new Error('Expected binary ArrayBuffer from GLTFExporter');
  }

  const blob = new Blob([buffer], { type: 'model/gltf-binary' });
  return {
    blob,
    arrayBuffer: buffer,
    byteLength: buffer.byteLength,
    filename,
  };
}

export function triggerDownload(result: GLBExportResult) {
  const url = URL.createObjectURL(result.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Creates standard keyframe AnimationClips for glTF export:
 * - DRS_Open_Close (flap rotation around hinge)
 * - Wheels_Spin_Demo (360° rolling of all 4 wheels)
 * - Front_Steer_Demo (left-right steering sweep)
 */
export function buildExportAnimations(carRoot: THREE.Object3D): THREE.AnimationClip[] {
  const clips: THREE.AnimationClip[] = [];

  const drsObj = carRoot.getObjectByName('DRS_Flap');
  if (drsObj) {
    const qClosed = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0));
    const qOpen = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.48, 0, 0));
    clips.push(
      new THREE.AnimationClip('DRS_Cycle', 2.0, [
        new THREE.QuaternionKeyframeTrack(
          `${drsObj.name}.quaternion`,
          [0, 0.8, 1.2, 2.0],
          [
            qClosed.x, qClosed.y, qClosed.z, qClosed.w,
            qOpen.x, qOpen.y, qOpen.z, qOpen.w,
            qOpen.x, qOpen.y, qOpen.z, qOpen.w,
            qClosed.x, qClosed.y, qClosed.z, qClosed.w,
          ],
        ),
      ]),
    );
  }

  const spinTracks: THREE.KeyframeTrack[] = [];
  for (const wheelName of [
    'Spin_Front_Left',
    'Spin_Front_Right',
    'Spin_Rear_Left',
    'Spin_Rear_Right',
  ]) {
    const wObj = carRoot.getObjectByName(wheelName);
    if (!wObj) continue;
    const qs: number[] = [];
    const times = [0, 0.5, 1.0, 1.5, 2.0];
    for (const t of times) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((t / 2.0) * Math.PI * 2, 0, 0));
      qs.push(q.x, q.y, q.z, q.w);
    }
    spinTracks.push(new THREE.QuaternionKeyframeTrack(`${wObj.name}.quaternion`, times, qs));
  }
  if (spinTracks.length > 0) {
    clips.push(new THREE.AnimationClip('Wheel_Roll', 2.0, spinTracks));
  }

  return clips;
}

/**
 * Re-imports an exported GLB ArrayBuffer into a fresh scene to verify hierarchy,
 * mesh count, material integrity, bounding box scale, and node names.
 */
export async function verifyGLBBuffer(arrayBuffer: ArrayBuffer): Promise<{
  ok: boolean;
  meshCount: number;
  namedNodes: string[];
  boundsSize: [number, number, number];
  boundsMinY: number;
  animations: string[];
  issues: string[];
}> {
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(arrayBuffer, '');
  let meshCount = 0;
  const namedNodes: string[] = [];
  const issues: string[] = [];

  gltf.scene.traverse((obj) => {
    if (obj.name) namedNodes.push(obj.name);
    if ((obj as THREE.Mesh).isMesh) {
      meshCount++;
      const mesh = obj as THREE.Mesh;
      if (!mesh.geometry.attributes.position) {
        issues.push(`Mesh ${mesh.name} missing position attribute`);
      }
      const mat = mesh.material as THREE.Material;
      if (!mat) {
        issues.push(`Mesh ${mesh.name} missing material`);
      }
    }
  });

  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = new THREE.Vector3();
  box.getSize(size);

  if (size.z < 4.5 || size.z > 6.5) {
    issues.push(`Unexpected vehicle length Z: ${size.z.toFixed(2)} m`);
  }
  if (size.x < 1.7 || size.x > 2.3) {
    issues.push(`Unexpected vehicle width X: ${size.x.toFixed(2)} m`);
  }

  const required = ['Ferrari_SF24', 'Body', 'Aerodynamics', 'Front_Wing', 'Rear_Wing', 'DRS_Flap', 'Wheels', 'Cockpit'];
  for (const req of required) {
    if (!namedNodes.includes(req)) {
      issues.push(`Missing expected hierarchy node: ${req}`);
    }
  }

  return {
    ok: issues.length === 0,
    meshCount,
    namedNodes,
    boundsSize: [
      Number(size.x.toFixed(3)),
      Number(size.y.toFixed(3)),
      Number(size.z.toFixed(3)),
    ],
    boundsMinY: Number(box.min.y.toFixed(3)),
    animations: gltf.animations.map((a) => a.name),
    issues,
  };
}
