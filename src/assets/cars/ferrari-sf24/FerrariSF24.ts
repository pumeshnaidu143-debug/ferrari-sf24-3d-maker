import * as THREE from 'three';
import type { CarAssetDescriptor, CarBuildResult, QualityLevel } from '../types';
import {
  SF24_ATTACHMENTS,
  SF24_COLLISION_SHAPES,
  SF24_DIMENSIONS,
} from './VehicleConfig';
import { createSF24Materials } from './Materials';
import { buildSF24Bodywork } from './Bodywork';
import { buildSF24FrontWing } from './FrontWing';
import { buildSF24RearWing } from './RearWing';
import { buildSF24Floor } from './Floor';
import { buildSF24Cockpit } from './Cockpit';
import { buildSF24Wheels } from './Wheels';
import { buildSF24Suspension } from './Suspension';
import { buildSF24Decals } from './Decals';
import { createSF24Animations, type ExplodeTarget } from './Animations';

/**
 * Car 01 — Ferrari SF-24 (2024 Formula 1 World Championship, Project 676).
 * Assembles the exact editable Three.js scene hierarchy with reusable materials,
 * decals, animations, attachment points, and separated physics collision shapes.
 */
export const FerrariSF24Asset: CarAssetDescriptor = {
  id: 'ferrari-sf24',
  displayName: 'Ferrari SF-24',
  year: 2024,
  series: 'Formula 1',
  collectionIndex: 1,
  description:
    '2024 Scuderia challenger (Project 676) featuring underbite sidepods, 4-element front wing, push-rod front / pull-rod rear suspension, red aero wheel covers with white+yellow stripes, and hinged DRS flap.',
  coordinateConvention: '+Y Up, +Z Forward, +X Driver Left (right-handed, meters)',

  build(options = {}): CarBuildResult {
    const quality: QualityLevel = options.quality ?? 'high';
    const racingNumber = options.racingNumber ?? '16';

    const root = new THREE.Group();
    root.name = 'Ferrari_SF24';

    const mats = createSF24Materials(quality);

    // 1. Body
    const bodywork = buildSF24Bodywork(mats, quality);
    root.add(bodywork.group);

    // 2. Aerodynamics
    const aeroGroup = new THREE.Group();
    aeroGroup.name = 'Aerodynamics';

    const frontWing = buildSF24FrontWing(mats, quality);
    const rearWing = buildSF24RearWing(mats, quality);
    const { floorGroup, diffuserGroup } = buildSF24Floor(mats, quality);

    aeroGroup.add(
      frontWing,
      rearWing.group,
      rearWing.drsFlapPivot,
      floorGroup,
      diffuserGroup,
    );
    root.add(aeroGroup);

    // 3. Cockpit (Halo, Seat, Steering_Wheel, Mirrors)
    const cockpit = buildSF24Cockpit(mats, quality);
    root.add(cockpit.group);

    // 4. Wheels (4 independent assemblies with steer & spin pivots)
    const wheels = buildSF24Wheels(mats, quality);
    root.add(wheels.group);

    // 5. Suspension (Push-rod front, Pull-rod rear)
    const suspension = buildSF24Suspension(mats, quality);
    root.add(suspension);

    // 6. Decals (original substitute markings + customizable racing number)
    const decals = buildSF24Decals(racingNumber);
    // Parent DRS flap wordmarks directly into DRS_Flap so they swing smoothly with the flap!
    rearWing.drsFlapPivot.add(decals.drsFrontDecal, decals.drsRearDecal);
    root.add(decals.group);

    // Wire material control hooks to decals, stripes & tire compound graphics
    mats.setDisplayNumberHook((num) => decals.setRacingNumber(num));
    mats.setDecalVisHook((vis) => {
      decals.setVisible(vis);
      bodywork.liveryStripes.forEach((s) => (s.visible = vis));
    });
    mats.setCompoundRingHook((hex) => wheels.updateCompoundColor(hex));

    // 7. Separate Collision Shapes Group (hidden by default, ready for physics integration)
    const collisionGroup = new THREE.Group();
    collisionGroup.name = 'Physics_Collision_Shapes';
    collisionGroup.visible = Boolean(options.includeCollisions);
    const colMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    for (const cs of SF24_COLLISION_SHAPES) {
      let geo: THREE.BufferGeometry;
      if (cs.type === 'box') {
        geo = new THREE.BoxGeometry(cs.size[0], cs.size[1], cs.size[2]);
      } else {
        geo = new THREE.CylinderGeometry(cs.size[0], cs.size[0], cs.size[1], 12);
      }
      const mesh = new THREE.Mesh(geo, colMat);
      mesh.name = cs.name;
      mesh.position.set(...cs.position);
      if (cs.rotation) mesh.rotation.set(...cs.rotation);
      collisionGroup.add(mesh);
    }

    // Build part index & default transforms map for Hierarchy / Reset / Inspector
    const partIndex = new Map<string, THREE.Object3D>();
    const defaultTransforms = new Map<
      THREE.Object3D,
      { pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3 }
    >();
    const selectableMeshes: THREE.Object3D[] = [];

    root.traverse((obj) => {
      if (obj.name) {
        partIndex.set(obj.name, obj);
      }
      defaultTransforms.set(obj, {
        pos: obj.position.clone(),
        rot: obj.rotation.clone(),
        scale: obj.scale.clone(),
      });
      if ((obj as THREE.Mesh).isMesh) {
        selectableMeshes.push(obj);
      }
    });

    // Exploded view offsets for technical inspection!
    const explodeTargets: ExplodeTarget[] = [
      { object: bodywork.nose, offset: new THREE.Vector3(0, 0.25, 0.82) },
      { object: frontWing, offset: new THREE.Vector3(0, -0.05, 1.35) },
      { object: bodywork.sidepodLeft, offset: new THREE.Vector3(0.85, 0.08, 0) },
      { object: bodywork.sidepodRight, offset: new THREE.Vector3(-0.85, 0.08, 0) },
      { object: bodywork.engineCover, offset: new THREE.Vector3(0, 0.72, -0.35) },
      { object: cockpit.halo, offset: new THREE.Vector3(0, 0.85, 0.15) },
      { object: cockpit.steeringWheel, offset: new THREE.Vector3(0, 0.45, 0.25) },
      { object: cockpit.seat, offset: new THREE.Vector3(0, 0.42, 0.0) },
      { object: cockpit.mirrors, offset: new THREE.Vector3(0, 0.55, 0.32) },
      { object: floorGroup, offset: new THREE.Vector3(0, -0.28, 0) },
      { object: diffuserGroup, offset: new THREE.Vector3(0, -0.18, -0.85) },
      { object: rearWing.group, offset: new THREE.Vector3(0, 0.45, -1.15) },
      { object: rearWing.drsFlapPivot, offset: new THREE.Vector3(0, 0.72, -1.28) },
      { object: decals.group, offset: new THREE.Vector3(0, 0.65, 0) },
      ...wheels.rigs.map((w) => ({
        object: w.assembly,
        offset: new THREE.Vector3(w.isLeft ? 0.78 : -0.78, 0, w.isFront ? 0.22 : -0.22),
      })),
    ];

    const animationControls = createSF24Animations({
      wheels: wheels.rigs,
      drsFlapPivot: rearWing.drsFlapPivot,
      steeringWheel: cockpit.steeringWheel,
      explodeTargets,
      defaultTransforms,
    });

    const materialsMap: Record<string, THREE.Material> = {
      bodyRed: mats.bodyRed,
      bodyRedGloss: mats.bodyRedGloss,
      stripeYellow: mats.stripeYellow,
      stripeWhite: mats.stripeWhite,
      carbonFiber: mats.carbonFiber,
      carbonAero: mats.carbonAero,
      carbonMatte: mats.carbonMatte,
      tireTread: mats.tireTread,
      wheelCoverRed: mats.wheelCoverRed,
      titaniumMetal: mats.titaniumMetal,
      brakeDisc: mats.brakeDisc,
      brakeCaliper: mats.brakeCaliper,
      mirrorGlass: mats.mirrorGlass,
      dashDisplay: mats.dashDisplay,
      rainLight: mats.rainLight,
    };

    const getStats = () => {
      let triangles = 0;
      let meshes = 0;
      const matSet = new Set<string>();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          meshes++;
          const m = obj as THREE.Mesh;
          if (m.geometry.index) {
            triangles += m.geometry.index.count / 3;
          } else if (m.geometry.attributes.position) {
            triangles += m.geometry.attributes.position.count / 3;
          }
          if (Array.isArray(m.material)) {
            m.material.forEach((mt) => matSet.add(mt.uuid));
          } else {
            matSet.add(m.material.uuid);
          }
        }
      });
      return {
        triangles: Math.round(triangles),
        meshes,
        drawCallsEstimate: meshes,
      };
    };

    const applyQuality = (level: QualityLevel) => {
      mats.applyQuality(level);
      const castShadow = level !== 'low';
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          if (!obj.name.startsWith('Decal_')) {
            obj.castShadow = castShadow;
          }
        }
      });
    };

    const dispose = () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      collisionGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      colMat.dispose();
      wheels.dispose();
      decals.dispose();
      mats.dispose();
    };

    return {
      id: this.id,
      displayName: this.displayName,
      year: this.year,
      series: this.series,
      root,
      collisionGroup,
      attachmentPoints: {
        centerOfMass: SF24_ATTACHMENTS.centerOfMass.clone(),
        frontAxle: SF24_ATTACHMENTS.frontAxle.clone(),
        rearAxle: SF24_ATTACHMENTS.rearAxle.clone(),
        wheels: {
          frontLeft: SF24_ATTACHMENTS.wheels.frontLeft.clone(),
          frontRight: SF24_ATTACHMENTS.wheels.frontRight.clone(),
          rearLeft: SF24_ATTACHMENTS.wheels.rearLeft.clone(),
          rearRight: SF24_ATTACHMENTS.wheels.rearRight.clone(),
        },
        cameras: {
          driver: {
            position: SF24_ATTACHMENTS.cameras.driver.position.clone(),
            target: SF24_ATTACHMENTS.cameras.driver.target.clone(),
          },
          chase: {
            position: SF24_ATTACHMENTS.cameras.chase.position.clone(),
            target: SF24_ATTACHMENTS.cameras.chase.target.clone(),
          },
          front: {
            position: SF24_ATTACHMENTS.cameras.front.position.clone(),
            target: SF24_ATTACHMENTS.cameras.front.target.clone(),
          },
          rear: {
            position: SF24_ATTACHMENTS.cameras.rear.position.clone(),
            target: SF24_ATTACHMENTS.cameras.rear.target.clone(),
          },
        },
      },
      dimensions: { ...SF24_DIMENSIONS },
      wheels: wheels.rigs,
      materials: materialsMap,
      materialControls: mats.controls,
      animationControls,
      partIndex,
      selectableMeshes,
      applyQuality,
      getStats,
      dispose,
    };
  },
};
