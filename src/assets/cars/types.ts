import type * as THREE from 'three';

export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra';

export interface CarDimensions {
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  frontAxleZ: number;
  rearAxleZ: number;
  frontTrack: number;
  rearTrack: number;
  tireRadius: number;
  frontTireWidth: number;
  rearTireWidth: number;
  rimRadius: number;
  groundClearance: number;
}

export interface WheelRig {
  name: string;
  isFront: boolean;
  isLeft: boolean;
  steerPivot: THREE.Group;
  spinPivot: THREE.Group;
  assembly: THREE.Group;
  hubCenter: THREE.Vector3;
  radius: number;
  width: number;
}

export interface CarAttachmentPoints {
  centerOfMass: THREE.Vector3;
  frontAxle: THREE.Vector3;
  rearAxle: THREE.Vector3;
  wheels: {
    frontLeft: THREE.Vector3;
    frontRight: THREE.Vector3;
    rearLeft: THREE.Vector3;
    rearRight: THREE.Vector3;
  };
  cameras: {
    driver: { position: THREE.Vector3; target: THREE.Vector3 };
    chase: { position: THREE.Vector3; target: THREE.Vector3 };
    front: { position: THREE.Vector3; target: THREE.Vector3 };
    rear: { position: THREE.Vector3; target: THREE.Vector3 };
  };
}

export interface CollisionShapeDesc {
  name: string;
  type: 'box' | 'cylinder';
  position: [number, number, number];
  size: [number, number, number];
  rotation?: [number, number, number];
}

export interface CarMaterialControls {
  setBodyColor(hex: string): void;
  setBodyRoughness(value: number): void;
  setBodyMetalness(value: number): void;
  setBodyClearcoat(value: number): void;
  setCarbonScale(value: number): void;
  setCarbonRoughness(value: number): void;
  setTireColor(hex: string): void;
  setTireCompoundColor(hex: string): void;
  setDecalsVisible(visible: boolean): void;
  setRacingNumber(num: string): void;
  setFinishPreset(preset: 'matte' | 'satin' | 'gloss'): void;
  getState(): {
    bodyColor: string;
    bodyRoughness: number;
    bodyMetalness: number;
    bodyClearcoat: number;
    carbonScale: number;
    carbonRoughness: number;
    tireColor: string;
    tireCompoundColor: string;
    decalsVisible: boolean;
    racingNumber: string;
  };
}

export interface CarAnimationControls {
  setDrsOpen(amount: number): void; // 0 = closed, 1 = open
  getDrsOpen(): number;
  setSteerAngle(radians: number): void; // + = steer left
  getSteerAngle(): number;
  setWheelSpinRate(radPerSec: number): void;
  getWheelSpinRate(): number;
  setExplodeAmount(amount: number): void; // 0 = assembled, 1 = exploded
  getExplodeAmount(): number;
  update(deltaSeconds: number): void;
  resetTransforms(): void;
}

export interface CarPartMetadata {
  name: string;
  category: string;
  description: string;
  materialKey?: string;
}

export interface CarBuildResult {
  id: string;
  displayName: string;
  year: number;
  series: string;
  root: THREE.Group;
  collisionGroup: THREE.Group;
  attachmentPoints: CarAttachmentPoints;
  dimensions: CarDimensions;
  wheels: WheelRig[];
  materials: Record<string, THREE.Material>;
  materialControls: CarMaterialControls;
  animationControls: CarAnimationControls;
  partIndex: Map<string, THREE.Object3D>;
  selectableMeshes: THREE.Object3D[];
  applyQuality(level: QualityLevel): void;
  getStats(): { triangles: number; meshes: number; drawCallsEstimate: number };
  dispose(): void;
}

export interface CarAssetDescriptor {
  id: string;
  displayName: string;
  year: number;
  series: string;
  collectionIndex: number;
  description: string;
  coordinateConvention: string;
  build(options?: {
    quality?: QualityLevel;
    racingNumber?: string;
    includeCollisions?: boolean;
  }): CarBuildResult;
}
