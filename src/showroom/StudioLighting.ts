import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { QualityLevel } from '../assets/cars/types';

export type LightingPreset = 'studio' | 'dramatic' | 'daylight' | 'crimson';

/**
 * Custom automotive light-box environment scene for PMREM reflections.
 * Creates crisp long studio softbox strip reflections along curved red bodywork!
 */
class AutomotiveStudioEnv extends THREE.Scene {
  private disposables: Array<{ dispose(): void }> = [];

  constructor(variant: LightingPreset) {
    super();

    const bgColors: Record<LightingPreset, number> = {
      studio: 0x0b0c10,
      dramatic: 0x050507,
      daylight: 0x5c6675,
      crimson: 0x0e0608,
    };
    const roomGeo = new THREE.BoxGeometry(28, 12, 28);
    const roomMat = new THREE.MeshBasicMaterial({
      color: bgColors[variant],
      side: THREE.BackSide,
    });
    const room = new THREE.Mesh(roomGeo, roomMat);
    room.position.y = 5;
    this.add(room);
    this.disposables.push(roomGeo, roomMat);

    const addStrip = (
      pos: [number, number, number],
      rot: [number, number, number],
      scale: [number, number, number],
      colorHex: number,
      intensity: number,
    ) => {
      const geo = new THREE.PlaneGeometry(1, 1);
      const col = new THREE.Color(colorHex).multiplyScalar(intensity);
      const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      mesh.rotation.set(...rot);
      mesh.scale.set(...scale);
      this.add(mesh);
      this.disposables.push(geo, mat);
    };

    if (variant === 'studio') {
      // Main long overhead automotive softbox (creates continuous highlight down nose & spine without blowing out floor)
      addStrip([0, 6.4, 0.2], [Math.PI / 2, 0, 0], [1.6, 10.8, 1], 0xffffff, 4.2);
      // Two flanking overhead strips for sidepod shoulder curvature
      addStrip([3.4, 5.2, 0], [Math.PI / 2, -0.35, 0], [0.85, 9.2, 1], 0xf0f4ff, 3.0);
      addStrip([-3.4, 5.2, 0], [Math.PI / 2, 0.35, 0], [0.85, 9.2, 1], 0xfff5ec, 2.6);
      // Low horizon side bounce strips for wheel covers & lower undercut sculpting
      addStrip([7.4, 1.5, 0], [0, -Math.PI / 2, 0], [9.5, 1.1, 1], 0xe8edf7, 2.0);
      addStrip([-7.4, 1.5, 0], [0, Math.PI / 2, 0], [9.5, 1.1, 1], 0xffe8e4, 1.6);
      // Front rim fill & subtle rear accent
      addStrip([0, 2.2, 9.5], [0, Math.PI, 0], [5.5, 1.3, 1], 0xffffff, 2.4);
      addStrip([0, 2.0, -9.5], [0, 0, 0], [5.0, 1.1, 1], 0xff4a42, 1.8);
    } else if (variant === 'dramatic') {
      addStrip([0, 6.0, 0.5], [Math.PI / 2, 0, 0], [1.1, 10.5, 1], 0xffffff, 10.0);
      addStrip([4.8, 3.5, 2.5], [Math.PI / 2, -0.7, 0], [0.55, 8.0, 1], 0xdde8ff, 5.5);
      addStrip([-6.5, 1.2, -1.5], [0, Math.PI / 2, 0], [7.0, 0.6, 1], 0xff2929, 3.8);
      addStrip([0, 1.8, -8.5], [0, 0, 0], [4.5, 0.6, 1], 0xff3b30, 3.2);
    } else if (variant === 'daylight') {
      addStrip([0, 7.0, 0], [Math.PI / 2, 0, 0], [16, 16, 1], 0xdbe8ff, 2.2);
      addStrip([5, 6, 6], [Math.PI / 3, -0.4, 0], [3, 3, 1], 0xfff3d8, 8.5);
      addStrip([-8, 2.5, 0], [0, Math.PI / 2, 0], [14, 3.5, 1], 0xb8c8dd, 1.8);
      addStrip([8, 2.5, 0], [0, -Math.PI / 2, 0], [14, 3.5, 1], 0xc9d4e4, 1.8);
    } else {
      // crimson dark studio
      addStrip([0, 6.0, 0], [Math.PI / 2, 0, 0], [1.6, 11.0, 1], 0xfff2ee, 7.0);
      addStrip([5.5, 2.8, 0], [0, -Math.PI / 2, 0], [9.5, 1.4, 1], 0xff2a2a, 3.8);
      addStrip([-5.5, 2.8, 0], [0, Math.PI / 2, 0], [9.5, 1.4, 1], 0xff4b38, 3.0);
      addStrip([0, 1.8, 9.0], [0, Math.PI, 0], [5.0, 1.3, 1], 0xfff5f0, 3.4);
    }
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}

export class StudioLighting {
  public readonly group = new THREE.Group();
  public readonly floorMesh: THREE.Mesh;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private redAccentLight: THREE.PointLight;
  private hemiLight: THREE.HemisphereLight;
  private contactShadow: THREE.Mesh;
  private stageRing: THREE.Mesh;
  private overheadFixture: THREE.Mesh;
  private gridHelper: THREE.GridHelper;
  private currentPreset: LightingPreset = 'studio';
  private floorMat: THREE.MeshPhysicalMaterial;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene) {
    this.group.name = 'Showroom_Environment';
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();

    // Hemisphere bounce light
    this.hemiLight = new THREE.HemisphereLight(0xdce6f5, 0x1b1c22, 0.55);
    this.group.add(this.hemiLight);

    // Primary overhead-front-left key light casting crisp soft shadow
    this.keyLight = new THREE.DirectionalLight(0xfffaf2, 2.2);
    this.keyLight.position.set(4.8, 8.2, 5.4);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 22;
    this.keyLight.shadow.camera.left = -4.2;
    this.keyLight.shadow.camera.right = 4.2;
    this.keyLight.shadow.camera.top = 4.2;
    this.keyLight.shadow.camera.bottom = -4.2;
    this.keyLight.shadow.bias = -0.00035;
    this.keyLight.shadow.normalBias = 0.015;
    this.keyLight.shadow.radius = 3;
    this.group.add(this.keyLight);

    // Cool fill light from opposite flank
    this.fillLight = new THREE.DirectionalLight(0xc2d4ef, 0.85);
    this.fillLight.position.set(-5.8, 3.8, 2.2);
    this.group.add(this.fillLight);

    // Rear rim light carving rear wing and engine cover silhouette
    this.rimLight = new THREE.DirectionalLight(0xffffff, 1.35);
    this.rimLight.position.set(-2.5, 4.4, -6.2);
    this.group.add(this.rimLight);

    // Subtle red accent light gently kissing rear studio floor / diffuser
    this.redAccentLight = new THREE.PointLight(0xd91420, 1.8, 5.2, 2.0);
    this.redAccentLight.position.set(0.0, 0.72, -3.55);
    this.group.add(this.redAccentLight);

    // Premium satin dark slate studio floor (controlled reflection, zero white blowout)
    const floorTex = this.createFloorTexture();
    this.floorMat = new THREE.MeshPhysicalMaterial({
      name: 'Showroom_Floor_Mat',
      color: new THREE.Color('#0c0e13'),
      roughness: 0.62,
      metalness: 0.08,
      clearcoat: 0.14,
      clearcoatRoughness: 0.48,
      roughnessMap: floorTex.rough,
      map: floorTex.map,
      envMapIntensity: 0.16,
    });
    const floorGeo = new THREE.CircleGeometry(30, 72);
    floorGeo.rotateX(-Math.PI / 2);
    this.floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    this.floorMesh.name = 'Showroom_Floor';
    this.floorMesh.receiveShadow = true;
    this.floorMesh.position.y = -0.001;
    this.group.add(this.floorMesh);

    // Subtle turntable plinth ring outline
    const ringGeo = new THREE.RingGeometry(3.38, 3.42, 96);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xc8101c,
      transparent: true,
      opacity: 0.34,
    });
    this.stageRing = new THREE.Mesh(ringGeo, ringMat);
    this.stageRing.position.y = 0.002;
    this.group.add(this.stageRing);

    // Outer architectural CAD grid (subtle, toggleable)
    this.gridHelper = new THREE.GridHelper(24, 24, 0x2e323c, 0x1b1e25);
    this.gridHelper.position.y = 0.001;
    const gMats = Array.isArray(this.gridHelper.material)
      ? this.gridHelper.material
      : [this.gridHelper.material];
    gMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.28;
    });
    this.gridHelper.visible = false;
    this.group.add(this.gridHelper);

    // Overhead studio fixture placed high above top camera so top plan view is unobstructed
    const fixGeo = new THREE.PlaneGeometry(1.5, 6.8);
    fixGeo.rotateX(Math.PI / 2);
    const fixMat = new THREE.MeshBasicMaterial({
      color: 0xf4f6fa,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.overheadFixture = new THREE.Mesh(fixGeo, fixMat);
    this.overheadFixture.position.set(0, 9.6, 0.1);
    this.group.add(this.overheadFixture);

    // Soft baked ground contact shadow quad right under the SF-24 chassis & 4 tires
    this.contactShadow = this.createContactShadowMesh();
    this.group.add(this.contactShadow);

    this.scene.add(this.group);
    this.setPreset('studio');
  }

  private createFloorTexture() {
    const size = 512;
    const cMap = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    cMap.width = cRough.width = size;
    cMap.height = cRough.height = size;
    const ctxM = cMap.getContext('2d')!;
    const ctxR = cRough.getContext('2d')!;

    ctxM.fillStyle = '#181a20';
    ctxM.fillRect(0, 0, size, size);
    ctxR.fillStyle = '#484848';
    ctxR.fillRect(0, 0, size, size);

    // Subtle terrazzo/micro-concrete variation
    let s = 9182;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < 4500; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const r = 0.6 + rnd() * 2.2;
      const v = Math.floor(18 + rnd() * 14);
      ctxM.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctxM.fillRect(x, y, r, r);
      const rv = Math.floor(55 + rnd() * 55);
      ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
      ctxR.fillRect(x, y, r, r);
    }

    const map = new THREE.CanvasTexture(cMap);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(6, 6);
    map.colorSpace = THREE.SRGBColorSpace;

    const rough = new THREE.CanvasTexture(cRough);
    rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
    rough.repeat.set(6, 6);
    rough.colorSpace = THREE.NoColorSpace;

    return { map, rough };
  }

  private createContactShadowMesh(): THREE.Mesh {
    const w = 512;
    const h = 1024;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);

    // Soft underbody ambient occlusion ellipse
    const bodyGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, h * 0.44);
    bodyGrad.addColorStop(0, 'rgba(0,0,0,0.82)');
    bodyGrad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
    bodyGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(0.68, 1.0);
    ctx.translate(-w * 0.5, -h * 0.5);
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // 4 focused tire contact shadows mapped to world (x in [-1.4..1.4], z in [-3.2..3.2])
    const tireCoords: Array<[number, number, number, number]> = [
      [0.8475, 1.84, 0.34, 0.42],
      [-0.8475, 1.84, 0.34, 0.42],
      [0.7975, -1.74, 0.42, 0.46],
      [-0.7975, -1.74, 0.42, 0.46],
    ];
    for (const [wx, wz, rx, rz] of tireCoords) {
      const px = ((wx + 1.4) / 2.8) * w;
      const py = ((3.2 - wz) / 6.4) * h; // matches PlaneGeometry UV mapping after rotateX(-PI/2)
      const radX = (rx / 2.8) * w;
      const radY = (rz / 6.4) * h;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, radY / radX);
      const tg = ctx.createRadialGradient(0, 0, 2, 0, 0, radX);
      tg.addColorStop(0, 'rgba(0,0,0,0.92)');
      tg.addColorStop(0.6, 'rgba(0,0,0,0.52)');
      tg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(0, 0, radX, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(2.8, 6.4);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'Ground_Contact_Shadow';
    mesh.position.y = 0.003;
    return mesh;
  }

  public setPreset(preset: LightingPreset) {
    this.currentPreset = preset;

    if (this.envRT) {
      this.envRT.dispose();
      this.envRT = null;
    }

    try {
      const envScene = new AutomotiveStudioEnv(preset);
      this.envRT = this.pmrem.fromScene(envScene, 0.02);
      this.scene.environment = this.envRT.texture;
      envScene.dispose();
    } catch {
      // Procedural fallback using Three.js RoomEnvironment
      const fallback = new RoomEnvironment();
      this.envRT = this.pmrem.fromScene(fallback, 0.04);
      this.scene.environment = this.envRT.texture;
      fallback.dispose();
    }

    if (preset === 'studio') {
      this.scene.background = new THREE.Color('#0c0d12');
      this.scene.fog = new THREE.Fog('#0c0d12', 14, 34);
      this.floorMat.color.set('#101217');
      this.keyLight.color.set(0xfffaf2);
      this.keyLight.intensity = 2.15;
      this.fillLight.color.set(0xc2d4ef);
      this.fillLight.intensity = 0.85;
      this.rimLight.color.set(0xffffff);
      this.rimLight.intensity = 1.45;
      this.redAccentLight.intensity = 1.6;
      this.hemiLight.intensity = 0.5;
      this.overheadFixture.visible = false;
      (this.stageRing.material as THREE.MeshBasicMaterial).opacity = 0.36;
      this.renderer.toneMappingExposure = 1.04;
    } else if (preset === 'dramatic') {
      this.scene.background = new THREE.Color('#06070a');
      this.scene.fog = new THREE.Fog('#06070a', 11, 26);
      this.floorMat.color.set('#0e0f14');
      this.keyLight.color.set(0xffffff);
      this.keyLight.intensity = 2.6;
      this.fillLight.intensity = 0.32;
      this.rimLight.color.set(0xff6b63);
      this.rimLight.intensity = 1.8;
      this.redAccentLight.intensity = 4.6;
      this.hemiLight.intensity = 0.25;
      this.overheadFixture.visible = true;
      (this.stageRing.material as THREE.MeshBasicMaterial).opacity = 0.55;
      this.renderer.toneMappingExposure = 1.05;
    } else if (preset === 'daylight') {
      this.scene.background = new THREE.Color('#cfd7e3');
      this.scene.fog = new THREE.Fog('#cfd7e3', 16, 38);
      this.floorMat.color.set('#7a828f');
      this.keyLight.color.set(0xfff5e4);
      this.keyLight.intensity = 2.8;
      this.fillLight.color.set(0xd2e1f6);
      this.fillLight.intensity = 1.1;
      this.rimLight.color.set(0xffffff);
      this.rimLight.intensity = 0.9;
      this.redAccentLight.intensity = 0.0;
      this.hemiLight.intensity = 1.0;
      this.overheadFixture.visible = false;
      (this.stageRing.material as THREE.MeshBasicMaterial).opacity = 0.25;
      this.renderer.toneMappingExposure = 0.95;
    } else {
      // crimson
      this.scene.background = new THREE.Color('#130709');
      this.scene.fog = new THREE.Fog('#130709', 12, 30);
      this.floorMat.color.set('#1a0c0e');
      this.keyLight.color.set(0xfff2ee);
      this.keyLight.intensity = 2.1;
      this.fillLight.color.set(0xff6a5e);
      this.fillLight.intensity = 0.72;
      this.rimLight.color.set(0xffd2cc);
      this.rimLight.intensity = 1.65;
      this.redAccentLight.intensity = 6.2;
      this.hemiLight.intensity = 0.42;
      this.overheadFixture.visible = true;
      (this.stageRing.material as THREE.MeshBasicMaterial).opacity = 0.65;
      this.renderer.toneMappingExposure = 1.06;
    }
  }

  public setBackgroundHex(hex: string) {
    this.scene.background = new THREE.Color(hex);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(hex);
    }
  }

  public setGridVisible(visible: boolean) {
    this.gridHelper.visible = visible;
  }

  public setContactShadowRotation(radiansY: number) {
    this.contactShadow.rotation.y = radiansY;
  }

  public applyQuality(level: QualityLevel) {
    if (level === 'low') {
      this.keyLight.castShadow = false;
      this.floorMat.clearcoat = 0;
      this.floorMat.roughness = 0.52;
      this.renderer.shadowMap.enabled = false;
    } else if (level === 'medium') {
      this.renderer.shadowMap.enabled = true;
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.floorMat.clearcoat = 0.25;
      this.floorMat.roughness = 0.3;
    } else if (level === 'high') {
      this.renderer.shadowMap.enabled = true;
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.floorMat.clearcoat = 0.45;
      this.floorMat.roughness = 0.24;
    } else {
      this.renderer.shadowMap.enabled = true;
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(4096, 4096);
      this.floorMat.clearcoat = 0.6;
      this.floorMat.roughness = 0.2;
    }
    this.keyLight.shadow.map?.dispose();
    this.keyLight.shadow.map = null;
    this.floorMat.needsUpdate = true;
  }

  public getPreset(): LightingPreset {
    return this.currentPreset;
  }

  public dispose() {
    this.envRT?.dispose();
    this.pmrem.dispose();
  }
}
