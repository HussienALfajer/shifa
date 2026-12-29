// A press on the gum finds what it found before its triangles were tried in parts.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { NO_MARKS } from '../src/marks.ts';
import { archWay, seatTeeth } from '../src/solid/arch.ts';
import { buildRidge } from '../src/solid/gum.ts';
import { formOf } from '../src/solid/jaw.ts';
import { pressInParts } from '../src/solid/ray-parts.ts';

it('the gum answers a ray as the whole of it does', () => {
  const list = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
  const way = archWay(true, 1);
  const { geometry } = buildRidge(true, seatTeeth(list, way), () => formOf(NO_MARKS), way);
  const whole = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  const parts = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  for (const mesh of [whole, parts]) {
    mesh.position.set(3, 5, -2);
    mesh.updateMatrixWorld();
  }
  pressInParts(parts);
  let hits = 0;
  for (let x = -35; x <= 35; x += 7) {
    for (let z = -60; z <= 10; z += 7) {
      const down = new THREE.Vector3(x * 0.002, -1, 0.03).normalize();
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 90, z), down);
      const seen = (mesh: THREE.Mesh) =>
        ray.intersectObject(mesh).map(({ faceIndex, distance }) => [faceIndex, distance]);
      const found = seen(parts);
      expect(found).toEqual(seen(whole));
      hits += found.length;
    }
  }
  expect(hits).toBeGreaterThan(20);
  expect(geometry.drawRange).toEqual({ start: 0, count: Number.POSITIVE_INFINITY });
});
