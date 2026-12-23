import * as THREE from 'three';
import type { CarAnimationControls, WheelRig } from '../types';

export interface ExplodeTarget {
  object: THREE.Object3D;
  offset: THREE.Vector3;
}

/**
 * Functional animation controller for Ferrari SF-24:
 * - Independent wheel rolling rotation around local X axles
 * - Front wheel steering around local Y steer pivots (+ = left)
 * - Independent DRS flap hinge opening/closing (0 = closed, 1 = wide open)
 * - Smooth reversible exploded-view inspection & reassembly
 */
export function createSF24Animations(params: {
  wheels: WheelRig[];
  drsFlapPivot: THREE.Group;
  steeringWheel: THREE.Group;
  explodeTargets: ExplodeTarget[];
  defaultTransforms: Map<THREE.Object3D, { pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3 }>;
}): CarAnimationControls {
  const { wheels, drsFlapPivot, steeringWheel, explodeTargets, defaultTransforms } = params;

  // Store rest positions for exploded view offsets
  const explodeBases = explodeTargets.map((t) => ({
    object: t.object,
    basePos: t.object.position.clone(),
    offset: t.offset.clone(),
  }));

  let drsTarget = 0;
  let drsCurrent = 0;
  let steerTarget = 0;
  let steerCurrent = 0;
  let wheelSpinRate = 0;
  let wheelAngle = 0;
  let explodeTarget = 0;
  let explodeCurrent = 0;
  const maxDrsRad = -0.52; // Negative X rotation raises leading edge (+Z) UP -> opens DRS gap!

  const steeringBaseRotZ = steeringWheel.rotation.z;

  const controls: CarAnimationControls = {
    setDrsOpen(amount: number) {
      drsTarget = THREE.MathUtils.clamp(amount, 0, 1);
    },
    getDrsOpen() {
      return drsTarget;
    },
    setSteerAngle(radians: number) {
      steerTarget = THREE.MathUtils.clamp(radians, -0.45, 0.45);
    },
    getSteerAngle() {
      return steerTarget;
    },
    setWheelSpinRate(radPerSec: number) {
      wheelSpinRate = radPerSec;
    },
    getWheelSpinRate() {
      return wheelSpinRate;
    },
    setExplodeAmount(amount: number) {
      explodeTarget = THREE.MathUtils.clamp(amount, 0, 1);
    },
    getExplodeAmount() {
      return explodeTarget;
    },
    update(deltaSeconds: number) {
      const dt = Math.min(0.05, Math.max(0, deltaSeconds));
      const lerpAlpha = 1 - Math.exp(-8.5 * dt);

      // DRS flap smooth hinge
      drsCurrent = THREE.MathUtils.lerp(drsCurrent, drsTarget, lerpAlpha);
      drsFlapPivot.rotation.x = drsCurrent * maxDrsRad;

      // Front steering + subtle steering wheel rotation feedback
      steerCurrent = THREE.MathUtils.lerp(steerCurrent, steerTarget, lerpAlpha);
      for (const w of wheels) {
        if (w.isFront) {
          w.steerPivot.rotation.y = steerCurrent;
        }
      }
      steeringWheel.rotation.z = steeringBaseRotZ + steerCurrent * 1.4;

      // Wheel rolling spin around local X axle (+X spin rotates top forward toward +Z!)
      if (Math.abs(wheelSpinRate) > 1e-4) {
        wheelAngle += wheelSpinRate * dt;
        for (const w of wheels) {
          w.spinPivot.rotation.x = wheelAngle;
        }
      }

      // Reversible exploded view
      const prevExp = explodeCurrent;
      explodeCurrent = THREE.MathUtils.lerp(explodeCurrent, explodeTarget, lerpAlpha);
      if (Math.abs(explodeCurrent - prevExp) > 1e-5 || Math.abs(explodeTarget - explodeCurrent) > 1e-4) {
        const eased = explodeCurrent * explodeCurrent * (3 - 2 * explodeCurrent);
        for (const item of explodeBases) {
          item.object.position
            .copy(item.basePos)
            .addScaledVector(item.offset, eased);
        }
      }
    },
    resetTransforms() {
      drsTarget = 0;
      drsCurrent = 0;
      steerTarget = 0;
      steerCurrent = 0;
      wheelSpinRate = 0;
      wheelAngle = 0;
      explodeTarget = 0;
      explodeCurrent = 0;
      drsFlapPivot.rotation.set(0, 0, 0);
      for (const [obj, tr] of defaultTransforms.entries()) {
        obj.position.copy(tr.pos);
        obj.rotation.copy(tr.rot);
        obj.scale.copy(tr.scale);
      }
      for (const w of wheels) {
        w.steerPivot.rotation.y = 0;
        w.spinPivot.rotation.x = 0;
      }
    },
  };

  return controls;
}
