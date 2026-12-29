import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LIGHT } from './looks.ts';

/** The light of the clinic; `reach` turns its shadow to what is seen and not more. */
export function createLights(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const maker = new THREE.PMREMGenerator(renderer);
  const room = maker.fromScene(new RoomEnvironment(), 0.04);
  maker.dispose();
  scene.environment = room.texture;
  scene.environmentIntensity = LIGHT.room;
  renderer.toneMappingExposure = LIGHT.exposure;
  const key = new THREE.DirectionalLight(LIGHT.key.color, LIGHT.key.power);
  key.position.set(-70, 85, 140);
  const side = new THREE.DirectionalLight(LIGHT.side.color, LIGHT.side.power);
  side.position.set(110, -10, 110);
  scene.add(key, side);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.7;
  key.shadow.radius = 5;
  key.shadow.intensity = 0.5;
  return {
    reach(seen: number) {
      const r = Math.min(110, Math.max(30, seen / 2 + 6));
      const sides = { left: -r, right: r, top: r, bottom: -r, near: 1, far: 420 };
      Object.assign(key.shadow.camera, sides);
      key.shadow.camera.updateProjectionMatrix();
    },
    end() {
      room.dispose();
      key.dispose();
    },
  };
}
