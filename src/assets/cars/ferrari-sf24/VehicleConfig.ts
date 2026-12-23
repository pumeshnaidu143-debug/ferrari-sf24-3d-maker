import * as THREE from 'three';
import type { CarAttachmentPoints, CarDimensions, CollisionShapeDesc } from '../types';

/**
 * Ferrari SF-24 (2024, Project 676) real-world coordinate & dimensional config.
 *
 * COORDINATE CONVENTION (documented for racing circuit integration):
 * - Right-handed coordinate system
 * - +Y = Up (ground plane sits at y = 0.000 m)
 * - +Z = Forward (front wing leading edge points toward +Z)
 * - +X = Driver's Left (port side); -X = Driver's Right (starboard side)
 * - Units = Meters (1 Three.js unit = 1 meter)
 *
 * REFERENCE STATUS:
 * - Verified from ferrari.com/en-EN/formula1/sf-24 & FIA 2024 Technical Regulations:
 *   - Overall width: 2.000 m (FIA max)
 *   - Wheel diameter: 18 in rim (0.457 m), outer tire diameter ~0.720 m (radius 0.360 m)
 *   - Tire widths: 0.305 m front, 0.405 m rear
 *   - Suspension layout: Push-rod front, Pull-rod rear
 *   - Matte racing red finish with white + yellow longitudinal stripes, red wheel covers w/ double white+yellow stripe
 *   - Weight w/ driver: 798 kg
 * - Approximated within 2024 FIA bounds where exact Maranello CAD is unpublished:
 *   - Wheelbase: 3.58 m (published SF-24/2024 cars fall in 3.50-3.60 m range)
 *   - Overall length: ~5.54 m (front wing LE +2.84 m to rear wing TE / crash structure -2.70 m)
 *   - Roll hoop height: 0.96 m (T-cam pod peak ~1.03 m)
 *   - Floor max width: 1.60 m (FIA 2022-2025 ground-effect regulation)
 *   - Diffuser width: 1.00 m
 */

export const SF24_DIMENSIONS: CarDimensions = {
  length: 5.54,
  width: 2.0,
  height: 0.96,
  wheelbase: 3.58,
  frontAxleZ: 1.84,
  rearAxleZ: -1.74,
  frontTrack: 1.695, // ±0.8475 m centers + 0.1525 half-width = ±1.000 m outer wall
  rearTrack: 1.595, // ±0.7975 m centers + 0.2025 half-width = ±1.000 m outer wall
  tireRadius: 0.36,
  frontTireWidth: 0.305,
  rearTireWidth: 0.405,
  rimRadius: 0.2286, // 18-inch rim / 2
  groundClearance: 0.042, // 42 mm static showroom ride height
};

export const SF24_STATIONS = {
  frontWingTipZ: 2.84,
  noseTipZ: 2.74,
  frontAxleZ: SF24_DIMENSIONS.frontAxleZ,
  frontBulkheadZ: 1.38,
  floorFrontZ: 1.06,
  cockpitFrontZ: 0.64,
  sidepodInletZ: 0.72,
  cockpitRearZ: -0.14,
  airboxZ: -0.22,
  sidepodRearZ: -1.32,
  floorRearZ: -1.42,
  rearAxleZ: SF24_DIMENSIONS.rearAxleZ,
  gearboxRearZ: -2.26,
  diffuserExitZ: -2.42,
  rearWingMountZ: -2.30,
  rearWingLEZ: -2.14,
  rearWingTEZ: -2.62,
  crashStructureTipZ: -2.70,

  // Key vertical heights
  plankY: 0.042,
  floorEdgeY: 0.062,
  wheelCenterY: SF24_DIMENSIONS.tireRadius, // 0.360 m -> bottom flush with y=0
  cockpitRimY: 0.59,
  haloTopY: 0.74,
  airboxPeakY: 0.96,
  tcamPeakY: 1.03,
  rearWingBaseY: 0.67,
  rearWingTopY: 0.90,
  beamWingY: 0.34,

  // Half-widths
  frontWheelX: SF24_DIMENSIONS.frontTrack * 0.5, // 0.8475 m
  rearWheelX: SF24_DIMENSIONS.rearTrack * 0.5, // 0.7975 m
  floorHalfWidth: 0.8,
  diffuserHalfWidth: 0.5,
  frontWingHalfSpan: 1.0,
  rearWingHalfSpan: 0.5,
};

export const SF24_ATTACHMENTS: CarAttachmentPoints = {
  centerOfMass: new THREE.Vector3(0, 0.31, -0.28),
  frontAxle: new THREE.Vector3(0, SF24_STATIONS.wheelCenterY, SF24_STATIONS.frontAxleZ),
  rearAxle: new THREE.Vector3(0, SF24_STATIONS.wheelCenterY, SF24_STATIONS.rearAxleZ),
  wheels: {
    frontLeft: new THREE.Vector3(
      SF24_STATIONS.frontWheelX,
      SF24_STATIONS.wheelCenterY,
      SF24_STATIONS.frontAxleZ,
    ),
    frontRight: new THREE.Vector3(
      -SF24_STATIONS.frontWheelX,
      SF24_STATIONS.wheelCenterY,
      SF24_STATIONS.frontAxleZ,
    ),
    rearLeft: new THREE.Vector3(
      SF24_STATIONS.rearWheelX,
      SF24_STATIONS.wheelCenterY,
      SF24_STATIONS.rearAxleZ,
    ),
    rearRight: new THREE.Vector3(
      -SF24_STATIONS.rearWheelX,
      SF24_STATIONS.wheelCenterY,
      SF24_STATIONS.rearAxleZ,
    ),
  },
  cameras: {
    // Driver onboard eye-line inside cockpit looking over halo
    driver: {
      position: new THREE.Vector3(0, 0.68, 0.08),
      target: new THREE.Vector3(0, 0.54, 4.5),
    },
    chase: {
      position: new THREE.Vector3(0, 1.85, -5.8),
      target: new THREE.Vector3(0, 0.52, 0.5),
    },
    front: {
      position: new THREE.Vector3(0, 0.72, 5.2),
      target: new THREE.Vector3(0, 0.4, 0.2),
    },
    rear: {
      position: new THREE.Vector3(0, 0.92, -5.0),
      target: new THREE.Vector3(0, 0.48, 0.0),
    },
  },
};

/**
 * Simplified collision shapes kept strictly separate from visual render geometry.
 * Suitable for cannon-es / rapier / Ammo.js integration.
 */
export const SF24_COLLISION_SHAPES: CollisionShapeDesc[] = [
  {
    name: 'Col_Floor_Main',
    type: 'box',
    position: [0, 0.14, -0.18],
    size: [1.56, 0.19, 3.05],
  },
  {
    name: 'Col_Monocoque_Nose',
    type: 'box',
    position: [0, 0.34, 1.25],
    size: [0.56, 0.34, 2.75],
  },
  {
    name: 'Col_Front_Wing',
    type: 'box',
    position: [0, 0.16, 2.48],
    size: [2.0, 0.22, 0.68],
  },
  {
    name: 'Col_Engine_Cover',
    type: 'box',
    position: [0, 0.62, -0.82],
    size: [0.52, 0.56, 1.68],
  },
  {
    name: 'Col_Sidepods',
    type: 'box',
    position: [0, 0.37, -0.25],
    size: [1.46, 0.34, 2.02],
  },
  {
    name: 'Col_Rear_Wing',
    type: 'box',
    position: [0, 0.78, -2.38],
    size: [1.04, 0.38, 0.5],
  },
  {
    name: 'Col_Wheel_FL',
    type: 'cylinder',
    position: [SF24_STATIONS.frontWheelX, SF24_STATIONS.wheelCenterY, SF24_STATIONS.frontAxleZ],
    size: [SF24_DIMENSIONS.tireRadius, SF24_DIMENSIONS.frontTireWidth, SF24_DIMENSIONS.tireRadius],
    rotation: [0, 0, Math.PI / 2],
  },
  {
    name: 'Col_Wheel_FR',
    type: 'cylinder',
    position: [-SF24_STATIONS.frontWheelX, SF24_STATIONS.wheelCenterY, SF24_STATIONS.frontAxleZ],
    size: [SF24_DIMENSIONS.tireRadius, SF24_DIMENSIONS.frontTireWidth, SF24_DIMENSIONS.tireRadius],
    rotation: [0, 0, Math.PI / 2],
  },
  {
    name: 'Col_Wheel_RL',
    type: 'cylinder',
    position: [SF24_STATIONS.rearWheelX, SF24_STATIONS.wheelCenterY, SF24_STATIONS.rearAxleZ],
    size: [SF24_DIMENSIONS.tireRadius, SF24_DIMENSIONS.rearTireWidth, SF24_DIMENSIONS.tireRadius],
    rotation: [0, 0, Math.PI / 2],
  },
  {
    name: 'Col_Wheel_RR',
    type: 'cylinder',
    position: [-SF24_STATIONS.rearWheelX, SF24_STATIONS.wheelCenterY, SF24_STATIONS.rearAxleZ],
    size: [SF24_DIMENSIONS.tireRadius, SF24_DIMENSIONS.rearTireWidth, SF24_DIMENSIONS.tireRadius],
    rotation: [0, 0, Math.PI / 2],
  },
];

export const SF24_COLORS = {
  // Authentic SF-24 Rosso Scuderia (shared shade with 499P, matte-satin finish)
  rossoScuderia: '#c8101c',
  rossoDeep: '#9e0b14',
  gialloModena: '#ffd500',
  racingWhite: '#f4f4f2',
  carbonDark: '#16171a',
  carbonMid: '#22242a',
  tireRubber: '#171719',
  titanium: '#8e9299',
  brakeCarbon: '#282625',
  cockpitAlcantara: '#111214',
  goldFoil: '#b8943e',
  italianGreen: '#009246',
  italianRed: '#ce2b37',
  pirelliSoftRed: '#e10600',
  pirelliMedYellow: '#ffd100',
  pirelliHardWhite: '#f0f0f0',
};
