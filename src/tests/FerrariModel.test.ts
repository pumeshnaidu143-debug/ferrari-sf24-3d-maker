import * as THREE from 'three';
import { SF24_ATTACHMENTS, SF24_DIMENSIONS, SF24_COLLISION_SHAPES } from '../assets/cars/ferrari-sf24/VehicleConfig';

/**
 * Lightweight structural & dimensional assertions for Ferrari SF-24 configuration
 * and exported GLB verification rules.
 */
export function runSF24ConfigChecks(): { passed: number; failed: string[] } {
  const failed: string[] = [];
  let passed = 0;

  const check = (cond: boolean, label: string) => {
    if (cond) passed++;
    else failed.push(label);
  };

  check(SF24_DIMENSIONS.length >= 5.5 && SF24_DIMENSIONS.length <= 5.7, 'Length within 5.5-5.7 m');
  check(Math.abs(SF24_DIMENSIONS.width - 2.0) < 0.01, 'Width equals 2.00 m FIA limit');
  check(SF24_DIMENSIONS.height >= 0.94 && SF24_DIMENSIONS.height <= 1.0, 'Height around 0.96 m');
  check(SF24_DIMENSIONS.wheelbase >= 3.45 && SF24_DIMENSIONS.wheelbase <= 3.61, 'Wheelbase valid for 2024 F1');
  check(SF24_DIMENSIONS.rearTireWidth > SF24_DIMENSIONS.frontTireWidth, 'Rear tires wider than front');
  check(
    Math.abs(SF24_ATTACHMENTS.wheels.frontLeft.x + SF24_ATTACHMENTS.wheels.frontRight.x) < 1e-4,
    'Front wheels symmetric laterally',
  );
  check(
    Math.abs(SF24_ATTACHMENTS.wheels.rearLeft.x + SF24_ATTACHMENTS.wheels.rearRight.x) < 1e-4,
    'Rear wheels symmetric laterally',
  );
  check(
    Math.abs(SF24_ATTACHMENTS.wheels.frontLeft.y - SF24_DIMENSIONS.tireRadius) < 1e-4,
    'Wheel center height matches tire radius for flush grounding',
  );
  check(SF24_COLLISION_SHAPES.length >= 10, 'Separate collision shapes defined');

  // Verify coordinate convention: front axle ahead of rear axle (+Z forward)
  check(SF24_ATTACHMENTS.frontAxle.z > SF24_ATTACHMENTS.rearAxle.z, '+Z is forward');
  // Driver left is +X
  check(SF24_ATTACHMENTS.wheels.frontLeft.x > 0, '+X is driver left');

  const tmpBox = new THREE.Box3();
  check(tmpBox.isEmpty(), 'Three.js math runtime operational');

  return { passed, failed };
}
