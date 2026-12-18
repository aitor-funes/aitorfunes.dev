/**
 * AF scene: one continuous blueprint floor the page travels across.
 *
 * Each page section has a zone on the floor (hero emblem AF-01, terminal,
 * project modules, transmitting antenna). Scrolling moves the camera from
 * zone to zone while a circuit trace with a light pulse draws the route.
 * The pointer tilts the camera and lights the grid under it.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeEmblem } from './emblem';
import { makeAntenna, makeLabel, makeModules, makeRoute, makeTerminal, type Palette } from './props';

/** Colours come from the brand tokens in src/styles/global.css. */
const token = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const readColors = (): Palette => ({
  base: new THREE.Color(token('--af-scene-base', '#0c0c0e')),
  line: new THREE.Color(token('--af-scene-line', '#4a4a50')),
  accent: new THREE.Color(token('--af-accent', '#f5b800')),
  accentCss: token('--af-accent', '#f5b800'),
  accentTextCss: token('--af-accent-text', '#f5b800'),
  labelCss: token('--af-scene-label', '#c9c9cc'),
  panel: new THREE.Color(token('--af-scene-panel', '#0b0b0d')),
  solid: new THREE.Color(token('--af-scene-solid', '#131315')),
  screenTextCss: token('--af-scene-screen-text', 'rgba(201,201,204,0.78)'),
});

/**
 * Camera stops, one per page section (matched by element id).
 * center: point on the floor plan · az/el: camera angles (deg) · zoom
 * shift: where the zone sits on screen (-0.5 left … 0.5 right), so text keeps its space
 * route: how much of the circuit trace is drawn at this stop
 * lift: on phones (text takes the full width) push the zone down the screen (0…0.5)
 */
type Zone = { id: string; center: [number, number, number]; az: number; el: number; zoom: number; shift: number; route: number; lift?: number };
const ZONES: Zone[] = [
  { id: 'inicio', center: [0, 2.0, 0], az: 45, el: 33, zoom: 1, shift: 0, route: 0, lift: -0.14 },
  { id: 'sobre', center: [-10, 1.3, 9], az: 28, el: 27, zoom: 1.2, shift: 0.35, route: 1, lift: 0.42 },
  { id: 'trabajo', center: [11, 1.2, -4], az: 58, el: 40, zoom: 0.95, shift: 0, route: 2 },
  { id: 'servicios', center: [11, 1.2, -4], az: 82, el: 50, zoom: 0.85, shift: -0.22, route: 2 },
  { id: 'contacto', center: [-5, 1.8, -14], az: 18, el: 24, zoom: 1.0, shift: -0.34, route: 3, lift: 0.25 },
];
const ROUTE: [number, number][][] = [
  [[0, 1.6], [0, 9], [-7.4, 9]], // emblem → terminal
  [[-10, 7], [-10, -4], [8.6, -4]], // terminal → modules
  [[11, -6.6], [11, -14], [-3, -14]], // modules → antenna
];


/** 1 while the camera focus is within `near` of a zone, fading to 0 at `far`. */
const presence = (fx: number, fz: number, x: number, z: number, near = 5, far = 11) => {
  const d = Math.hypot(fx - x, fz - z);
  const t = Math.min(Math.max((far - d) / (far - near), 0), 1);
  return t * t * (3 - 2 * t);
};

export interface SceneHandle {
  destroy(): void;
}

const floorVertex = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const floorFragment = /* glsl */ `
  uniform vec3 uBase; uniform vec3 uLine; uniform vec3 uGlowColor;
  uniform vec2 uPointer; uniform vec2 uFocus; uniform float uGlow;
  varying vec3 vW;
  float grid(vec2 p, float s, float w) {
    vec2 q = p / s;
    vec2 g = abs(fract(q - 0.5) - 0.5) / (fwidth(q) * w);
    return 1.0 - min(min(g.x, g.y), 1.0);
  }
  void main() {
    float minor = grid(vW.xz, 1.0, 1.0);
    float major = grid(vW.xz, 5.0, 1.4);
    float fade = smoothstep(24.0, 4.0, length(vW.xz - uFocus));
    float glow = smoothstep(4.5, 0.0, length(vW.xz - uPointer)) * uGlow;
    vec3 c = uBase;
    c += uLine * (minor * 0.16 + major * 0.3) * fade;
    c += uGlowColor * glow * (minor * 0.32 + major * 0.45 + 0.02);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function mountScene(canvas: HTMLCanvasElement, opts: { reducedMotion: boolean }): SceneHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const lowPower = coarse || (navigator.hardwareConcurrency ?? 8) <= 4;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.25 : lowPower ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const COLORS = readColors();
  const scene = new THREE.Scene();
  scene.background = COLORS.base.clone();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);

  // floor
  const floorUniforms = {
    uBase: { value: COLORS.base.clone() },
    uLine: { value: COLORS.line.clone() },
    uGlowColor: { value: new THREE.Color(token('--af-scene-glow', '#f2f2f0')) },
    uPointer: { value: new THREE.Vector2(999, 999) },
    uFocus: { value: new THREE.Vector2(0, 0) },
    uGlow: { value: 0 },
  };
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.ShaderMaterial({ uniforms: floorUniforms, vertexShader: floorVertex, fragmentShader: floorFragment }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // zone: hero — the master emblem AF-01 in 3D (accent only on its chip)
  const emblem = makeEmblem({ height: 5.2, lowPower, bone: token('--af-emblem-bone', '#f2f2f0'), mass: token('--af-emblem-mass', '#17171a'), label: token('--af-scene-label', '#c9c9cc'), shadow: Number(token('--af-scene-shadow', '0.55')), annotations: false });
  const monogram = emblem.group;
  const EMBLEM_Y = 3.1; // floats over the floor; its shadow stays below
  monogram.position.set(0, EMBLEM_Y, 0);
  scene.add(monogram, emblem.shadow);
  // At rest the emblem faces the camera and reads as the flat logo. Dragging turns it like an
  // object in the hand: the more it turns, the more its plates separate, so the 3D shows.
  // On release it swings back to the front.
  const tilt = new THREE.Quaternion();
  const tiltEuler = new THREE.Euler();
  const EXPLODE_REST = 0.04;
  let explode = opts.reducedMotion ? EXPLODE_REST : 1.2;
  const spin = { x: 0, y: 0, vx: 0, vy: 0, dragging: false, px: 0, py: 0, id: -1 };
  const born = performance.now();
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  // Touch: the hero is mostly where the thumb scrolls, so no dragging there (it fought the
  // page scroll). A tap on the emblem gives it a turn instead.
  const tap = { x: 0, y: 0, t: 0, id: -1 };
  let burst = 0;
  const onDown = (e: PointerEvent) => {
    if ((e.target as Element).closest('a, button, input, textarea')) return;
    if (e.pointerType === 'touch') {
      tap.x = e.clientX; tap.y = e.clientY; tap.t = performance.now(); tap.id = e.pointerId;
      return;
    }
    if (e.button !== 0) return;
    spin.dragging = true;
    spin.id = e.pointerId;
    spin.px = e.clientX;
    spin.py = e.clientY;
    spin.vx = spin.vy = 0;
    document.documentElement.classList.add('dragging', 'dragged');
  };
  const onDrag = (e: PointerEvent) => {
    if (!spin.dragging || e.pointerId !== spin.id) return;
    const dx = e.clientX - spin.px, dy = e.clientY - spin.py;
    spin.px = e.clientX;
    spin.py = e.clientY;
    const k = 3 / Math.max(window.innerWidth, 600);
    spin.vy = dx * k * 1.9;
    spin.vx = dy * k * 1.4;
    spin.y += spin.vy;
    spin.x += spin.vx;
  };
  // soft limits: it turns enough to show its layers, never edge-on or from behind
  const YAW_MAX = 0.85, PITCH_MAX = 0.45;
  const soft = (v: number, m: number) => m * Math.tanh(v / m);
  const onUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch' && e.pointerId === tap.id) {
      tap.id = -1;
      const still = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12 && performance.now() - tap.t < 400;
      if (e.type === 'pointerup' && still && window.scrollY < window.innerHeight * 0.5) {
        const dir = e.clientX < window.innerWidth / 2 ? -1 : 1;
        spin.vy = 0.11 * dir;
        spin.vx = -0.04;
        burst = 1;
        document.documentElement.classList.add('dragged');
      }
      return;
    }
    if (e.pointerId !== spin.id) return;
    spin.dragging = false;
    document.documentElement.classList.remove('dragging');
  };
  hero?.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onDrag, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  // zone: terminal (its screen mirrors the page terminal)
  const terminal = makeTerminal(COLORS);
  terminal.group.position.set(-10, 0, 9);
  terminal.group.rotation.y = THREE.MathUtils.degToRad(28);
  scene.add(terminal.group);
  let dirty = false;
  let antennaRef: ReturnType<typeof makeAntenna> | null = null;
  const onTerminal = (e: Event) => {
    const d = (e as CustomEvent<{ cmd: string; lines: string[] }>).detail;
    terminal.setScreen(d.cmd, d.lines);
    dirty = true;
  };
  window.addEventListener('af:terminal', onTerminal);
  // the contact form talks to the uplink dish
  const onContact = (e: Event) => {
    const kind = (e as CustomEvent<'type' | 'sent'>).detail;
    antennaRef?.pulse(kind);
    dirty = true;
  };
  window.addEventListener('af:contact', onContact);

  // zone: project modules (codes from the page's project list)
  let codes: string[] = [];
  try {
    codes = (JSON.parse(document.querySelector<HTMLElement>('[data-projects]')?.dataset.projects ?? '[]') as { code: string }[]).map((p) => p.code);
  } catch { /* no codes */ }
  const modules = makeModules(COLORS, codes);
  modules.group.position.set(11, 0, -4);
  scene.add(modules.group);

  // zone: antenna
  const antenna = makeAntenna(COLORS);
  antennaRef = antenna;
  antenna.group.position.set(-5, 0, -14);
  scene.add(antenna.group);
  const en = document.documentElement.lang === 'en';
  const txLabel = makeLabel(en ? ['CONTACT', 'REPLY IN 48 H'] : ['CONTACTO', 'RESPUESTA EN 48 H'], 4, COLORS);
  txLabel.position.set(-4.4, 0.02, 2.4);
  antenna.group.add(txLabel);

  // circuit trace between zones
  const route = makeRoute(ROUTE, COLORS);
  scene.add(route.line, route.head);


  // lights
  const key = new THREE.DirectionalLight('#ffffff', 0.9);
  key.position.set(6, 10, 4);
  scene.add(key);
  const rim = new THREE.PointLight('#ffffff', 14, 14, 1.6); // neutral: no accent halo
  rim.position.set(-2.5, 2.5, -2.5);
  scene.add(rim);
  scene.add(new THREE.AmbientLight(token('--af-scene-ambient', '#a8a8ad'), 0.35));

  // ---------- zones ↔ page sections ----------
  let tops: number[] = [];
  const measure = () => {
    tops = ZONES.map((z) => {
      const el = document.getElementById(z.id);
      return el ? el.getBoundingClientRect().top + window.scrollY : Number.POSITIVE_INFINITY;
    });
    tops[0] = 0;
  };

  /** Where the camera should be for the current scroll position. */
  const cam = { cx: 0, cy: 1.2, cz: 0, az: 45, el: 33, zoom: 1, shift: 0, route: 0, lift: 0 };
  const goal = { ...cam };
  let zoneIndex = 0;
  const computeGoal = () => {
    const y = window.scrollY + window.innerHeight * 0.5;
    let i = 0;
    for (let k = 0; k < ZONES.length; k++) if (tops[k] <= y) i = k;
    const j = Math.min(i + 1, ZONES.length - 1);
    const span = tops[j] - tops[i];
    // hold in a section, travel during its last stretch
    const t = j === i || !isFinite(span) || span <= 0 ? 0 : smooth(0.55, 1, (y - tops[i]) / span);
    const a = ZONES[i];
    const b = ZONES[j];
    goal.cx = lerp(a.center[0], b.center[0], t);
    goal.cy = lerp(a.center[1], b.center[1], t);
    goal.cz = lerp(a.center[2], b.center[2], t);
    goal.az = lerp(a.az, b.az, t);
    goal.el = lerp(a.el, b.el, t);
    goal.zoom = lerp(a.zoom, b.zoom, t);
    const narrow = coarse || window.innerWidth / Math.max(window.innerHeight, 1) < 0.9;
    goal.shift = narrow ? 0 : lerp(a.shift, b.shift, t);
    goal.route = lerp(a.route, b.route, t);
    goal.lift = narrow ? lerp(a.lift ?? 0, b.lift ?? 0, t) : 0;
    zoneIndex = t > 0.5 ? j : i;
  };

  // ---------- input ----------
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, inside: false };
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const glowTarget = new THREE.Vector2(999, 999);
  let glow = 0;
  let w = 0, h = 0;
  let raf = 0;
  let running = true;
  const timer = new THREE.Timer();

  const resize = () => {
    const nw = canvas.clientWidth, nh = canvas.clientHeight;
    if (nw === w && nh === h) { measure(); return; } // e.g. the phone toolbar moved: nothing to redraw
    w = nw;
    h = nh;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    const size = aspect < 0.8 ? 13 : aspect < 1.3 ? 11.5 : 10; // world units visible vertically
    camera.left = (-size * aspect) / 2;
    camera.right = (size * aspect) / 2;
    camera.top = size / 2;
    camera.bottom = -size / 2;
    camera.updateProjectionMatrix();
    emblem.setTags(aspect >= 1);
    measure();
  };

  const onPointer = (cx: number, cy: number) => {
    pointer.tx = (cx / window.innerWidth) * 2 - 1;
    pointer.ty = (cy / window.innerHeight) * 2 - 1;
    pointer.inside = true;
    ray.setFromCamera(new THREE.Vector2(pointer.tx, -pointer.ty), camera);
    if (ray.ray.intersectPlane(plane, hit)) glowTarget.set(hit.x, hit.z);
  };
  // The finger is scrolling, not aiming: following it tilted the whole scene up and down
  // while scrolling on phones. Only a mouse or pen steers the parallax.
  const onMove = (e: PointerEvent) => { if (e.pointerType !== 'touch') onPointer(e.clientX, e.clientY); };
  const onLeave = () => { pointer.inside = false; pointer.tx = 0; pointer.ty = 0; };
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', onLeave);

  // ---------- render loop ----------
  const target = new THREE.Vector3();
  const right = new THREE.Vector3();
  let lastDraw = 0;
  const behindOpacity = coarse ? 0.34 : 0.55;

  const frame = (now = performance.now()) => {
    if (running && !opts.reducedMotion) raf = requestAnimationFrame(frame);
    computeGoal();

    const ease = opts.reducedMotion ? 1 : 0.07;
    const camMoving = (Object.keys(goal) as (keyof typeof goal)[]).some((k) => Math.abs(goal[k] - cam[k]) > 0.002);
    const pointerMoving = Math.abs(pointer.tx - pointer.x) > 0.002 || Math.abs(pointer.ty - pointer.y) > 0.002 || spin.dragging || Math.abs(spin.y) > 0.002 || Math.abs(spin.x) > 0.002 || burst > 0.01;
    const inHero = window.scrollY < window.innerHeight * 0.95;
    const zoneId = ZONES[zoneIndex].id;
    const animatedZone = zoneId === 'contacto' || zoneId === 'sobre';

    // Rest: away from the hero, draw only while something moves; idle props animate at ~20 fps
    if (!opts.reducedMotion && !inHero && !camMoving && !pointerMoving && !dirty) {
      if (!animatedZone || now - lastDraw < 50) return;
    }
    dirty = false;
    lastDraw = now;

    for (const k of Object.keys(goal) as (keyof typeof goal)[]) cam[k] += (goal[k] - cam[k]) * ease;
    pointer.x += (pointer.tx - pointer.x) * (opts.reducedMotion ? 1 : 0.06);
    pointer.y += (pointer.ty - pointer.y) * (opts.reducedMotion ? 1 : 0.06);
    timer.update();
    const t = timer.getElapsed();
    const f60 = Math.min(timer.getDelta(), 0.1) * 60; // frames at 60 fps since the last draw

    // the glass (transmission) pass is the costliest part: use it only in the hero

    // camera
    const az = THREE.MathUtils.degToRad(cam.az + pointer.x * 7);
    const el = THREE.MathUtils.degToRad(cam.el - pointer.y * 4);
    right.set(Math.cos(az), 0, -Math.sin(az));
    const viewW = (camera.right - camera.left) / cam.zoom;
    target.set(cam.cx, cam.cy, cam.cz).addScaledVector(right, -cam.shift * viewW);
    const r = 34;
    camera.position.set(
      target.x + r * Math.cos(el) * Math.sin(az),
      target.y + r * Math.sin(el),
      target.z + r * Math.cos(el) * Math.cos(az),
    );
    camera.zoom = cam.zoom;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    if (cam.lift) {
      // slide the view up so the zone sits lower on screen, under the text
      camera.updateMatrixWorld();
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      camera.position.addScaledVector(up, cam.lift * ((camera.top - camera.bottom) / cam.zoom));
    }
    floorUniforms.uFocus.value.set(cam.cx, cam.cz);

    // zones: each prop shows only while the camera is near it
    // the hero lives on the first screen only (the camera path between other zones crosses the origin)
    const heroP = window.scrollY / Math.max(window.innerHeight, 1);
    const intro = opts.reducedMotion ? 1 : smooth(0, 1, (now - born) / 900);
    const heroV = (1 - smooth(0.2, 0.6, heroP)) * intro;
    emblem.setOpacity(heroV);
    terminal.setVisibility(presence(cam.cx, cam.cz, -10, 9));
    modules.setVisibility(presence(cam.cx, cam.cz, 11, -4));
    antenna.setVisibility(presence(cam.cx, cam.cz, -5, -14));
    terminal.update(opts.reducedMotion ? 0 : t);

    // props
    // the emblem: faces the camera; drag turns it, release swings it back to the front
    if (heroV > 0.01) {
      if (!spin.dragging) {
        // inertia, then a spring back to the nearest front face (whole turns allowed)
        const step = (k: number) => (opts.reducedMotion ? 1 : 1 - Math.pow(1 - k, f60));
        spin.y += spin.vy * f60;
        spin.x += spin.vx * f60;
        spin.vy *= Math.pow(0.9, f60);
        spin.vx *= Math.pow(0.9, f60);
        spin.y -= spin.y * step(0.07);
        spin.x -= spin.x * step(0.08);
      } else {
        // keep the raw drag from running far past the soft limit
        spin.y = THREE.MathUtils.clamp(spin.y, -YAW_MAX * 2.5, YAW_MAX * 2.5);
        spin.x = THREE.MathUtils.clamp(spin.x, -PITCH_MAX * 2.5, PITCH_MAX * 2.5);
      }
      const yaw = soft(spin.y, YAW_MAX), pitch = soft(spin.x, PITCH_MAX);
      const hover = spin.dragging || opts.reducedMotion ? 0 : 1;
      const sway = opts.reducedMotion ? 0 : Math.sin(t * 0.5) * 0.04;
      tiltEuler.set(pitch + pointer.y * 0.1 * hover, yaw + (pointer.x * 0.16 + sway) * hover, 0, 'YXZ');
      monogram.quaternion.copy(camera.quaternion).multiply(tilt.setFromEuler(tiltEuler));
      monogram.position.y = EMBLEM_Y + (opts.reducedMotion ? 0 : Math.sin(t * 0.9) * 0.05);
      if (!opts.reducedMotion) {
        // how far it is from facing the camera (0 front … 1 edge-on)
        const off = Math.min(1, Math.abs(yaw) / YAW_MAX + Math.abs(pitch) / PITCH_MAX * 0.6);
        burst *= Math.pow(0.95, f60);
        const goalE = EXPLODE_REST + off * 0.85 + burst * 0.5 + (spin.dragging ? 0.12 : 0) + smooth(0.02, 0.3, heroP) * 1.1;
        explode += (goalE - explode) * (now - born < 2200 ? 0.04 : 0.1);
      }
      emblem.setExplode(explode);
    }
    antenna.aim(pointer.inside ? pointer.x : null);
    antenna.update(opts.reducedMotion ? 0.2 : t);
    route.set(cam.route);

    // accent glow under the pointer
    glow += ((pointer.inside ? 1 : 0) - glow) * 0.05;
    floorUniforms.uPointer.value.lerp(glowTarget, 0.12);
    floorUniforms.uGlow.value = glow;
    rim.position.set(target.x - 2.5 + pointer.x * 3, 2.5, target.z - 2.5 + pointer.y * 3);

    // dim behind content so text stays readable
    const fade = Math.min(window.scrollY / Math.max(window.innerHeight, 1), 1);
    const opacity = (1 - fade * (1 - behindOpacity)).toFixed(3);
    if (canvas.style.opacity !== opacity) canvas.style.opacity = opacity;

    renderer.render(scene, camera);
  };

  const start = () => {
    if (!raf && running) raf = requestAnimationFrame(frame);
  };
  const onScroll = () => { if (opts.reducedMotion) requestAnimationFrame(() => frame()); };
  const onVisibility = () => {
    running = !document.hidden;
    if (running) start();
    else { cancelAnimationFrame(raf); raf = 0; }
  };
  const onResize = () => { resize(); if (opts.reducedMotion) frame(); };

  window.addEventListener('resize', onResize);
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  // sections can change height after fonts load or the terminal prints
  const ro = new ResizeObserver(() => measure());
  ro.observe(document.body);
  resize();
  if (opts.reducedMotion) frame();
  else start();

  return {
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('af:terminal', onTerminal);
      window.removeEventListener('af:contact', onContact);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointermove', onDrag);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      hero?.removeEventListener('pointerdown', onDown);
            document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.dispose();
      pmrem.dispose();
    },
  };
}
