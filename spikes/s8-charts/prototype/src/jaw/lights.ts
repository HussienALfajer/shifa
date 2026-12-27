import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Mood } from './looks.ts';

export function createLights(scene: THREE.Scene, renderer: THREE.WebGLRenderer, mood: Mood) {
  const maker = new THREE.PMREMGenerator(renderer);
  const room = maker.fromScene(new RoomEnvironment(), 0.04);
  maker.dispose();
  scene.environment = room.texture;
  const lamp = (color: THREE.Color, x: number, y: number, z: number) => {
    const l = new THREE.DirectionalLight();
    l.color = color;
    l.position.set(x, y, z);
    scene.add(l, l.target);
    return l;
  };
  const key = lamp(mood.hue.key.value, -70, 85, 140);
  const side = lamp(mood.hue.side.value, 110, -10, 110);
  const rim = lamp(mood.hue.rim.value, 60, 70, -120);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.7;
  key.shadow.radius = 5;
  key.shadow.intensity = 0.5;
  return {
    /** Turns the lights as the mood asks; the shadow covers what is seen and not more. */
    set(seen: number) {
      renderer.toneMappingExposure = mood.power('exposure');
      scene.environmentIntensity = mood.power('env');
      key.intensity = mood.power('keyPower');
      side.intensity = mood.power('sidePower');
      rim.intensity = mood.power('rimPower');
      const reach = Math.min(110, Math.max(30, seen / 2 + 6));
      Object.assign(key.shadow.camera, {
        left: -reach,
        right: reach,
        top: reach,
        bottom: -reach,
        near: 1,
        far: 420,
      });
      key.shadow.camera.updateProjectionMatrix();
    },
    end: () => {
      room.dispose();
      key.dispose();
    },
  };
}
