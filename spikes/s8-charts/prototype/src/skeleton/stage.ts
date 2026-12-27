// One skeleton, two ways to look: the front and the back side by side to record on, and one body
// in a dark room that turns and goes near to what is being explained.
import * as THREE from 'three';
import { createLights } from '../jaw/lights.ts';
import { createMood } from '../jaw/looks.ts';
import { type Body, createBody, type Paint } from './body.ts';
import { type Badge, createLabels, type Picture } from './labels.ts';
import { frameOf, hidden, isJoint, placeAt, spotFor, wayBetween } from './solid.ts';
import type { Area, Drawn } from './types.ts';

export interface Place {
  id: string;
  side: Drawn;
}
export interface Way {
  from: Place;
  to: Place;
  hue: string;
}
export interface Shown {
  paint: readonly Paint[];
  ways: readonly Way[];
  badges: readonly Badge[];
}
export interface View {
  mode: 'record' | 'explain';
  area: Area;
  /** The chosen place, or the one that is explained; it says which hand is near. */
  at: Place | undefined;
  /** What a narrow sheet shows: there is no room for both faces. */
  face: 'front' | 'back';
  /** While explaining: how the body is turned. */
  yaw: number;
  /** Kept free at the bottom for what lies over the sheet. */
  foot: number;
}
export interface Hands {
  press: (id: string, side: Drawn) => void;
  hover: (at: Place | undefined) => void;
  turned: (yaw: number) => void;
}
interface Pose {
  x: number;
  y: number;
  z: number;
  fit: number;
  yaw: number;
  pitch: number;
  /** The second picture, and how much of the sheet it takes. */
  yaw2: number;
  pitch2: number;
  half: number;
  mood: number;
}
export type Stage = ReturnType<typeof createStage>;
const LENS = 14;
const FINE = new Set<string>(['half', 'mood']);
const { degToRad: rad } = THREE.MathUtils;
/** How each thing is seen in the two pictures. */
const SEEN: Readonly<Record<Area, readonly [number, number, number, number]>> = {
  body: [0, 0, 180, 0],
  hand: [0, 0, 180, 0],
  foot: [0, 62, 90, 6],
  spine: [180, 0, 90, 0],
};

export function createStage(host: HTMLElement, layer: HTMLElement, first: View, on: Hands) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(LENS, 1, 20, 3000);
  const rig = new THREE.Group();
  scene.add(rig);
  const mood = createMood();
  const lights = createLights(scene, renderer, mood);
  const body: Body = createBody(mood);
  rig.add(body.group);
  const ways = new THREE.Group();
  body.group.add(ways);
  const labels = createLabels(layer, (id, side) => {
    on.press(id, side);
  });
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let view = first;
  let shown: Shown = { paint: [], ways: [], badges: [] };
  let sheet = { w: 1, h: 1 };
  let queued = 0;
  let last = 0;
  let pose: Pose | undefined;
  const flow = { value: 0 };
  const dark = { value: 0 };

  const explaining = () => view.mode === 'explain';
  const narrow = () => sheet.w <= 640;
  const sideNow = (): Drawn => view.at?.side ?? 'midline';
  const goal = (): Pose => {
    const { area, at, foot } = view;
    const story = explaining() && at !== undefined;
    const f = frameOf(area, at?.id ?? 'lumbar', sideNow());
    const two = !explaining() && !narrow();
    const w = two ? sheet.w / 2 : sheet.w;
    const free = sheet.h - foot;
    let { at: middle, tall, wide } = f;
    if (story && area === 'body') {
      middle = spotFor(at.id, at.side).at;
      [tall, wide] = isJoint(at.id) ? [38, 26] : [62, 40];
      const way = shown.ways[0];
      if (way) {
        const box = new THREE.Box3().setFromPoints(wayBetween(way.from, way.to));
        middle = box.getCenter(new THREE.Vector3());
        tall = Math.max(tall, (box.max.y - box.min.y) * 1.35);
      }
    }
    const whole = area === 'body' && !story;
    const room = whole ? 1.16 : 1.14;
    const fit = Math.max(tall * room, (wide * room * free) / w) * (sheet.h / free);
    const [yaw, pitch, yaw2, pitch2] = SEEN[area];
    const out = area === 'foot' && sideNow() === 'right' ? -1 : 1;
    const turnedOver = area === 'body' && !two && !explaining() && view.face === 'back';
    return {
      x: middle.x,
      // The name of the picture stands above the head.
      y: middle.y + (whole && !explaining() ? tall * 0.045 : 0),
      z: middle.z,
      fit,
      yaw: explaining() ? view.yaw : turnedOver ? 180 : yaw,
      pitch: explaining() && area !== 'foot' ? 0 : pitch,
      yaw2: area === 'foot' ? 90 * -out : yaw2,
      pitch2,
      half: two ? 0.5 : 0,
      mood: explaining() ? 1 : 0,
    };
  };
  const draw = () => {
    queued ||= requestAnimationFrame(frame);
  };
  const stand = (p: Pose, second: boolean) => {
    rig.rotation.set(rad(second ? p.pitch2 : p.pitch), rad(second ? p.yaw2 : p.yaw), 0);
    rig.position.copy(new THREE.Vector3(-p.x, -p.y, -p.z).applyEuler(rig.rotation));
    rig.updateMatrixWorld(true);
  };
  const look = (p: Pose, w: number) => {
    const dist = p.fit / 2 / Math.tan(rad(LENS / 2));
    const down = (-view.foot / 2 / sheet.h) * p.fit;
    cam.aspect = w / sheet.h;
    cam.near = Math.max(5, dist - 130);
    cam.far = dist + 200;
    cam.position.set(0, down, dist);
    cam.lookAt(0, down, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  };
  /** The two pictures: from where to where on the sheet, front at the right as the page is read. */
  const halves = (p: Pose) => {
    const w2 = Math.round(sheet.w * p.half);
    return [
      { x: w2, w: sheet.w - w2, second: false },
      { x: 0, w: w2, second: true },
    ];
  };
  function frame(time: number) {
    queued = 0;
    if (sheet.w < 3) return;
    const to = goal();
    const p = (pose ??= { ...to });
    const step = 1 - Math.exp(-Math.min(120, last > 0 ? time - last : 16) / 130);
    let moving = false;
    for (const k of Object.keys(p) as (keyof Pose)[]) {
      const d = to[k] - p[k];
      if (Math.abs(d) > (FINE.has(k) ? 0.002 : 0.04) && !calm) {
        p[k] += d * step;
        moving = true;
      } else p[k] = to[k];
    }
    mood.set(p.mood);
    lights.set(p.fit * 1.05);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    const pictures: Picture[] = halves(p).map(({ x, w, second }) => {
      if (w < 4) return { project: () => ({ x: 0, y: 0 }), facing: 'back', shown: false };
      stand(p, second);
      look(p, w);
      body.hide((bone) => hidden(bone, view.area, sideNow(), second));
      renderer.setViewport(x, 0, w, sheet.h);
      renderer.setScissor(x, 0, w, sheet.h);
      renderer.clearDepth();
      renderer.render(scene, cam);
      const matrix = cam.projectionMatrix
        .clone()
        .multiply(cam.matrixWorldInverse)
        .multiply(body.group.matrixWorld);
      return {
        project: (v) => {
          const q = v.applyMatrix4(matrix);
          return { x: x + ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * sheet.h };
        },
        facing: Math.abs(((second ? p.yaw2 : p.yaw) % 360) + 360) % 360 > 90 ? 'back' : 'front',
        shown: !moving || calm,
      };
    });
    labels.place(pictures, {
      area: view.area,
      side: sideNow(),
      part: view.area === 'spine' ? partOf(view.at?.id) : undefined,
      chosen: view.at && `${view.at.id}/${view.at.side}`,
      quiet: explaining(),
    });
    last = moving ? time : 0;
    if (ways.children.length > 0 && explaining() && !calm) {
      flow.value = (time / 1400) % 1;
      last = time;
      moving = true;
    }
    if (moving) draw();
  }

  const rays = new THREE.Raycaster();
  const under = (e: PointerEvent): Place | undefined => {
    if (!pose) return undefined;
    const p = pose;
    const r = canvas.getBoundingClientRect();
    const [x, y] = [e.clientX - r.left, e.clientY - r.top];
    const half = halves(p).find((h) => h.w > 3 && x >= h.x && x < h.x + h.w);
    if (!half) return undefined;
    stand(p, half.second);
    look(p, half.w);
    const there = body.solids.filter(
      (x) => !hidden(x.userData['bone'] as string, view.area, sideNow(), half.second),
    );
    // A finger is wider than a finger bone: look around the press too.
    const around = e.pointerType === 'mouse' ? [0, 4] : [0, 7, 13];
    for (const far of around) {
      for (let i = 0; i < (far === 0 ? 1 : 8); i++) {
        const [dx, dy] = [Math.cos((i * Math.PI) / 4) * far, Math.sin((i * Math.PI) / 4) * far];
        rays.setFromCamera(
          new THREE.Vector2(((x + dx - half.x) / half.w) * 2 - 1, 1 - ((y + dy) / sheet.h) * 2),
          cam,
        );
        const [hit] = rays.intersectObjects(there, false);
        if (hit) {
          const bone = hit.object.userData['bone'] as string;
          return placeAt(bone, body.group.worldToLocal(hit.point.clone()), view.area);
        }
      }
    }
    return undefined;
  };
  const stop = new AbortController();
  const { signal } = stop;
  let grab: { x: number; y: number; yaw: number; moved: boolean } | undefined;
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      grab = { x: e.clientX, y: e.clientY, yaw: view.yaw, moved: false };
      if (explaining()) canvas.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!grab) {
        if (e.pointerType !== 'mouse' || explaining()) return;
        const at = under(e);
        canvas.style.cursor = at ? 'pointer' : 'default';
        on.hover(at);
        return;
      }
      if (!explaining()) return;
      if (Math.abs(e.clientX - grab.x) > 6 && !grab.moved) {
        grab.moved = true;
      }
      if (!grab.moved) return;
      view = { ...view, yaw: grab.yaw + (e.clientX - grab.x) * 0.5 };
      if (pose) pose.yaw = view.yaw;
      on.turned(view.yaw);
      draw();
    },
    { signal },
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      const still = grab && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 8;
      if (still && !grab?.moved && !explaining()) {
        const at = under(e);
        if (at) on.press(at.id, at.side);
      }
      grab = undefined;
    },
    { signal },
  );
  canvas.addEventListener(
    'pointercancel',
    () => {
      grab = undefined;
    },
    { signal },
  );

  const clearWays = () => {
    for (const x of ways.children) {
      const m = x as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      m.geometry.dispose();
      m.material.dispose();
    }
    ways.clear();
  };
  const size = new ResizeObserver(() => {
    sheet = { w: host.clientWidth, h: host.clientHeight };
    if (sheet.w < 3) return;
    renderer.setSize(sheet.w, sheet.h, false);
    host.dataset['ready'] = 'true';
    pose = undefined;
    cancelAnimationFrame(queued);
    frame(performance.now());
  });
  size.observe(host);

  return {
    show(next: Shown) {
      shown = next;
      body.paint(next.paint);
      labels.badges(next.badges);
      clearWays();
      for (const w of next.ways) {
        const points = wayBetween(w.from, w.to);
        if (points.length < 2) continue;
        const line = new THREE.CatmullRomCurve3(points, false, 'centripetal');
        const mesh = new THREE.Mesh(
          new THREE.TubeGeometry(line, 90, 0.75, 10),
          wayCoat(w.hue, flow, dark),
        );
        mesh.renderOrder = 4;
        ways.add(mesh);
      }
      draw();
    },
    look(next: View) {
      const turned = next.yaw !== view.yaw || next.mode !== view.mode;
      view = turned ? next : { ...next, yaw: view.yaw };
      ways.visible = view.area === 'body';
      dark.value = explaining() ? 1 : 0;
      const at = view.at;
      const reach = view.area === 'body' ? 11 : 2.4;
      body.dim(
        explaining() && at ? 0.5 : 0,
        at && { at: spotFor(at.id, at.side).at, reach: explaining() ? reach : 0 },
      );
      canvas.style.touchAction = explaining() ? 'pan-y' : 'manipulation';
      canvas.style.cursor = explaining() ? 'grab' : 'default';
      draw();
    },
    end() {
      stop.abort();
      size.disconnect();
      cancelAnimationFrame(queued);
      labels.end();
      clearWays();
      body.end();
      lights.end();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
const partOf = (id: string | undefined): string | undefined => {
  if (id === undefined) return undefined;
  const letter = /^(?:level-)?([CTL])\d/.exec(id)?.[1];
  return letter ? { C: 'neck', T: 'thoracic', L: 'lumbar' }[letter] : id;
};
/** The way a pain takes: seen through the bones, with light running along it while it is explained. */
function wayCoat(hue: string, flow: { value: number }, dark: { value: number }): THREE.Material {
  return new THREE.ShaderMaterial({
    uniforms: { hue: { value: new THREE.Color(hue) }, flow, dark },
    transparent: true,
    depthTest: false,
    vertexShader:
      'varying float vAlong; void main() { vAlong = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 hue; uniform float flow, dark; varying float vAlong;
      void main() { float run = fract(vAlong * 5. - flow * 2.); float a = smoothstep(0., .5, run) * (1. - smoothstep(.8, 1., run));
      gl_FragColor = vec4(mix(hue, vec3(1.), dark * .25 + a * .35), .5 + dark * .3 + a * .2);
      #include <colorspace_fragment>
      }`,
  });
}
