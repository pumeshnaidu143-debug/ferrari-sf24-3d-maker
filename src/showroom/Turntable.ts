import type * as THREE from 'three';

export class Turntable {
  public playing = false;
  public speed = 0.35; // radians per second
  private angle = 0;

  constructor(private target: THREE.Object3D, private onRotate?: (angle: number) => void) {}

  public setTarget(target: THREE.Object3D) {
    this.target = target;
    this.angle = target.rotation.y;
  }

  public play() {
    this.playing = true;
  }

  public pause() {
    this.playing = false;
  }

  public toggle(): boolean {
    this.playing = !this.playing;
    return this.playing;
  }

  public reset() {
    this.angle = 0;
    this.target.rotation.y = 0;
    this.onRotate?.(0);
  }

  public update(dt: number) {
    if (!this.playing) return;
    this.angle += this.speed * dt;
    this.target.rotation.y = this.angle;
    this.onRotate?.(this.angle);
  }
}
