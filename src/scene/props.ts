/**
 * Blueprint props placed in each zone of the floor plan, plus floor labels
 * and the circuit route that connects the zones.
 *
 * Every prop exposes `setVisibility(0..1)` so a zone fades in only while the
 * camera is near it, and `update(t)` for its idle motion.
 */
import * as THREE from 'three';

export type Palette = {
  base: THREE.Color;
  line: THREE.Color;
  accent: THREE.Color;
  accentCss: string;
  /** accent used as text (darker on the light theme) */
  accentTextCss: string;
  labelCss: string;
  panel: THREE.Color;
  solid: THREE.Color;
  screenTextCss: string;
};

export interface Prop {
  group: THREE.Group;
  setVisibility(v: number): void;
  update(t: number): void;
}

/** Fade every material under a group; hides it entirely when invisible. */
function fader(group: THREE.Object3D) {
  const mats: { m: THREE.Material; base: number }[] = [];
  group.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!mat) return;
    for (const m of Array.isArray(mat) ? mat : [mat]) {
      m.transparent = true;
      mats.push({ m, base: m.opacity });
    }
  });
  let last = -1;
  return (v: number) => {
    const q = Math.round(v * 100) / 100;
    if (q === last) return;
    last = q;
    group.visible = q > 0.01;
    for (const { m, base } of mats) m.opacity = base * q;
  };
}

/** Soft radial gradient texture (white centre → transparent). */
function radialTexture(stops: [number, string][]) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Text printed on a transparent plane lying on the floor. */
export function makeLabel(lines: string[], width: number, colors: Palette): THREE.Mesh {
  const pxPerUnit = 128;
  const lineH = 0.42;
  const h = lines.length * lineH + 0.2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * pxPerUnit);
  canvas.height = Math.round(h * pxPerUnit);
  const ctx = canvas.getContext('2d')!;
  ctx.font = `500 ${Math.round(0.26 * pxPerUnit)}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => {
    ctx.fillStyle = colors.labelCss;
    ctx.globalAlpha = i === 0 ? 1 : 0.7;
    ctx.fillText(l, 4, (0.1 + i * lineH) * pxPerUnit);
  });
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, h), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/** Four L-shaped corner brackets around a w×h rectangle (z = 0 plane). */
function brackets(w: number, h: number, len: number, color: THREE.Color) {
  const x = w / 2, y = h / 2;
  const p = [
    -x, y - len, 0, -x, y, 0, -x, y, 0, -x + len, y, 0,
    x - len, y, 0, x, y, 0, x, y, 0, x, y - len, 0,
    x, -y + len, 0, x, -y, 0, x, -y, 0, x - len, -y, 0,
    -x + len, -y, 0, -x, -y, 0, -x, -y, 0, -x, -y + len, 0,
  ];
  return new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)),
    new THREE.LineBasicMaterial({ color }),
  );
}

export type TerminalProp = Prop & { setScreen(cmd: string, lines: string[]): void };

/**
 * Zone "sobre": a floating glass screen with tactical corner brackets. Its
 * screen mirrors the page terminal (last command + first lines of output).
 */
export function makeTerminal(colors: Palette): TerminalProp {
  const g = new THREE.Group();
  const W = 3.6, H = 2.2;
  const panel = new THREE.Group();
  panel.position.y = 2.3;
  g.add(panel);

  // glass slab
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshBasicMaterial({ color: colors.panel, transparent: true, opacity: 0.88 }),
  );
  panel.add(glass);
  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(W, H)),
    new THREE.LineBasicMaterial({ color: colors.line, transparent: true, opacity: 0.7 }),
  );
  panel.add(frame);
  const br = brackets(W + 0.24, H + 0.24, 0.32, colors.line); // neutral: the cursor is this zone's accent
  panel.add(br);

  // screen content
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 620;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.2, H - 0.2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  screen.position.z = 0.01;
  panel.add(screen);

  const draw = (cmd: string, lines: string[]) => {
    ctx.clearRect(0, 0, 1024, 620);
    ctx.font = '500 34px "JetBrains Mono", monospace';
    ctx.textBaseline = 'top';
    ctx.fillStyle = colors.labelCss;
    ctx.fillText('aitor', 36, 40);
    const hostW = ctx.measureText('aitor').width;
    ctx.fillStyle = colors.labelCss;
    ctx.fillText(`:~$ ${cmd}`, 36 + hostW, 40);
    ctx.font = '400 30px "JetBrains Mono", monospace';
    ctx.fillStyle = colors.screenTextCss;
    lines.slice(0, 7).forEach((l, i) => {
      const s = l.length > 46 ? `${l.slice(0, 45)}…` : l;
      ctx.fillText(s, 36, 120 + i * 54);
    });
    ctx.fillStyle = colors.accentCss;
    ctx.fillRect(36, 120 + Math.min(lines.length, 7) * 54 + 6, 18, 32);
    // scanlines
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < 620; y += 6) ctx.fillRect(0, y, 1024, 2);
    tex.needsUpdate = true;
  };
  draw('sobre-mi', ['Hola, soy Aitor Funes.', 'Webs, apps y sistemas', 'a medida para negocios.']);

  // light pool on the floor under the screen
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 4),
    new THREE.MeshBasicMaterial({
      map: radialTexture([[0, 'rgba(128,128,132,0.16)'], [1, 'rgba(128,128,132,0)']]),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.03, 0.4);
  g.add(pool);

  // thin projection lines from the screen corners to the floor
  const proj = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-W / 2, 2.3 - H / 2, 0, -W / 2 - 0.6, 0, 0.8, W / 2, 2.3 - H / 2, 0, W / 2 + 0.6, 0, 0.8], 3),
    ),
    new THREE.LineBasicMaterial({ color: colors.line, transparent: true, opacity: 0.35 }),
  );
  g.add(proj);

  const setVisibility = fader(g);
  return {
    group: g,
    setVisibility,
    setScreen: draw,
    update(t: number) {
      panel.position.y = 2.3 + Math.sin(t * 0.8) * 0.06;
      panel.rotation.x = Math.sin(t * 0.5) * 0.015;
    },
  };
}

/** Zone "trabajo": project modules as blocks on the grid, code printed on top. */
export function makeModules(colors: Palette, codes: string[]): Prop {
  const g = new THREE.Group();
  const spec: [number, number, number][] = [
    [-1.5, -1.5, 2.6],
    [1.1, -1.7, 1.8],
    [-1.3, 1.2, 3.2],
    [1.4, 1.1, 1.2],
  ];
  spec.forEach(([x, z, hgt], i) => {
    const geo = new THREE.BoxGeometry(1.7, hgt, 1.7);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: colors.solid, roughness: 0.6, metalness: 0.3 }));
    m.position.set(x, hgt / 2, z);
    const e = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: colors.line, transparent: true, opacity: 0.8 }),
    );
    e.position.copy(m.position);
    g.add(m, e);
    if (codes[i]) {
      const label = makeLabel([codes[i]], 1.6, colors);
      label.scale.setScalar(0.9);
      label.position.set(x, hgt + 0.01, z);
      g.add(label);
    }
  });
  const setVisibility = fader(g);
  return { group: g, setVisibility, update() {} };
}

/** Zone "contacto": slim lattice mast with a beacon and contained signal rings. */
export type AntennaProp = Prop & {
  /** aim the dish: x in −1…1 (pointer), or null to go back to the idle scan */
  aim(x: number | null): void;
  /** the contact form talks to the dish: a pulse while typing, a burst when sent */
  pulse(kind: 'type' | 'sent'): void;
};

/**
 * Uplink station for the contact zone: chamfered plinth (brand 45° chamfer), yoke and a
 * solid parabolic dish whose concentric rings echo the emblem's platter. The feed tip turns
 * accent only while transmitting (the form's submit button is the accent of this view). The dish scans slowly, turns toward the pointer and sends pulses along its
 * axis when the visitor types in the form (a burst when the message is sent).
 */
export function makeAntenna(colors: Palette): AntennaProp {
  const g = new THREE.Group();
  const solidMat = new THREE.MeshStandardMaterial({ color: colors.solid, roughness: 0.65, metalness: 0.25 });
  const panelMat = new THREE.MeshStandardMaterial({ color: colors.panel, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
  const lineMat = new THREE.LineBasicMaterial({ color: colors.line, transparent: true, opacity: 0.9 });
  const detailMat = new THREE.LineBasicMaterial({ color: new THREE.Color(colors.labelCss), transparent: true, opacity: 0.75 });
  const edges = (geo: THREE.BufferGeometry, angle = 20) => new THREE.LineSegments(new THREE.EdgesGeometry(geo, angle), lineMat);

  // plinth: square with 45° chamfered corners, extruded
  const W = 1.9, C = 0.28, PH = 0.55;
  const sh = new THREE.Shape();
  const w = W / 2;
  sh.moveTo(-w + C, -w).lineTo(w - C, -w).lineTo(w, -w + C).lineTo(w, w - C).lineTo(w - C, w).lineTo(-w + C, w).lineTo(-w, w - C).lineTo(-w, -w + C).closePath();
  const plinthGeo = new THREE.ExtrudeGeometry(sh, { depth: PH, bevelEnabled: false });
  plinthGeo.rotateX(-Math.PI / 2);
  const plinth = new THREE.Mesh(plinthGeo, solidMat);
  plinth.add(edges(plinthGeo));
  g.add(plinth);

  // mast + rotating head (azimuth)
  const mastGeo = new THREE.CylinderGeometry(0.16, 0.2, 1.3, 16);
  const mast = new THREE.Mesh(mastGeo, solidMat);
  mast.position.y = PH + 0.65;
  g.add(mast);
  const head = new THREE.Group();
  head.position.y = PH + 1.3;
  g.add(head);
  // yoke: two side plates
  for (const sx of [-1, 1]) {
    const plateGeo = new THREE.BoxGeometry(0.08, 0.7, 0.42);
    const plate = new THREE.Mesh(plateGeo, solidMat);
    plate.position.set(sx * 0.62, 0.3, 0);
    plate.add(edges(plateGeo));
    head.add(plate);
  }
  const axleGeo = new THREE.BoxGeometry(1.32, 0.1, 0.1);
  head.add(new THREE.Mesh(axleGeo, solidMat));

  // dish pivot (elevation); the dish opens toward local +Y
  const pivot = new THREE.Group();
  pivot.position.y = 0.45;
  head.add(pivot);
  const R = 1.25, F = 0.62; // radius, focal length: y = r² / 4F
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const r = 0.06 + (R - 0.06) * (i / 24);
    prof.push(new THREE.Vector2(r, (r * r) / (4 * F)));
  }
  const dishGeo = new THREE.LatheGeometry(prof, 64);
  const dish = new THREE.Mesh(dishGeo, panelMat);
  pivot.add(dish);
  // concentric rings on the dish face (the emblem's platter motif) + rim
  for (const r of [0.42, 0.72, 0.98, R]) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 72; k++) {
      const a = (k / 72) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, (r * r) / (4 * F) + 0.004, Math.sin(a) * r));
    }
    pivot.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), detailMat));
  }
  // feed: three struts from the rim to the focus, horn, accent tip (the only accent, no halo)
  const focus = new THREE.Vector3(0, F, 0);
  const strutPts: number[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    const rr = R * 0.92;
    strutPts.push(Math.cos(a) * rr, (rr * rr) / (4 * F), Math.sin(a) * rr, 0, F - 0.12, 0);
  }
  pivot.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(strutPts, 3)), lineMat));
  const hornGeo = new THREE.CylinderGeometry(0.07, 0.11, 0.2, 12);
  const horn = new THREE.Mesh(hornGeo, solidMat);
  horn.position.copy(focus).add(new THREE.Vector3(0, -0.02, 0));
  pivot.add(horn);
  const tipBase = new THREE.Color(colors.labelCss);
  const tipMat = new THREE.MeshBasicMaterial({ color: tipBase.clone() }); // turns accent only while transmitting
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), tipMat);
  tip.position.copy(focus).add(new THREE.Vector3(0, 0.1, 0));
  pivot.add(tip);

  const fade = fader(g);

  // pulses travel along the dish axis (created after the fader: their opacity is driven here)
  const pulseMat = () => new THREE.LineBasicMaterial({ color: new THREE.Color(colors.labelCss), transparent: true, opacity: 0, depthWrite: false });
  const ringPts = (r: number) => {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  };
  const pulses = Array.from({ length: 6 }, () => {
    const l = new THREE.Line(ringPts(0.5), pulseMat());
    l.visible = false;
    pivot.add(l);
    return { l, born: -1, strength: 1 };
  });
  let next = 0;
  let clock = 0;
  const emit = (delay: number, strength: number) => {
    const p = pulses[next];
    next = (next + 1) % pulses.length;
    p.born = clock + delay;
    p.strength = strength;
  };
  let lastType = -10;
  let flash = 0;
  let pulseGlow = 0;

  // aiming: idle scan, or toward the pointer
  let target: number | null = null;
  let yaw = 0;
  let vis = 1;
  const ELEV = THREE.MathUtils.degToRad(40); // tilt the dish face toward the viewer

  return {
    group: g,
    setVisibility(v: number) { vis = v; fade(v); },
    aim(x: number | null) { target = x; },
    pulse(kind) {
      if (kind === 'sent') { emit(0, 1.6); emit(0.18, 1.3); emit(0.36, 1); flash = 1; return; }
      if (clock - lastType < 0.35) return; // one pulse per burst of typing
      lastType = clock;
      pulseGlow = 1;
      emit(0, 0.8);
    },
    update(t: number) {
      const dt = clock ? Math.min(t - clock, 0.1) : 0;
      clock = t;
      const goal = target === null ? Math.sin(t * 0.25) * 0.45 : target * 0.7;
      yaw += (goal - yaw) * Math.min(1, dt * 2.5);
      head.rotation.y = yaw + 0.75;
      pivot.rotation.x = ELEV + Math.sin(t * 0.4) * 0.03;
      for (const p of pulses) {
        if (p.born < 0 || t < p.born) { p.l.visible = false; continue; }
        const k = (t - p.born) / 1.4;
        if (k >= 1) { p.l.visible = false; p.born = -1; continue; }
        p.l.visible = vis > 0.01;
        p.l.position.y = F + 0.15 + k * 2.6;
        const s = 0.55 + k * 1.4 * p.strength;
        p.l.scale.set(s, 1, s);
        (p.l.material as THREE.LineBasicMaterial).opacity = (1 - k) * 0.85 * vis;
      }
      flash = Math.max(0, flash - dt * 1.2);
      const blink = Math.max(0, Math.sin(t * 2.2)) ** 12;
      tip.scale.setScalar(1 + blink * 0.35 + flash * 0.8);
      tipMat.color.copy(tipBase).lerp(colors.accent, Math.min(1, flash * 1.5 + pulseGlow));
      pulseGlow = Math.max(0, pulseGlow - dt * 2);
    },
  };
}

export type Route = { line: THREE.Line; head: THREE.Sprite; set(progress: number): void };

/**
 * Circuit trace connecting the zones. `stages` are polylines (floor x,z);
 * progress 0..stages.length is drawn up to that stage + fraction.
 */
export function makeRoute(stages: [number, number][][], colors: Palette): Route {
  const PER = 160;
  const points: THREE.Vector3[] = [];
  const stageStart: number[] = [];
  for (const poly of stages) {
    stageStart.push(points.length);
    const segs = poly.slice(1).map((p, i) => [poly[i], p] as const);
    const lens = segs.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
    const total = lens.reduce((s, l) => s + l, 0) || 1;
    for (let k = 0; k <= PER; k++) {
      let d = (k / PER) * total;
      let i = 0;
      while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
      const [a, b] = segs[i];
      const f = lens[i] ? d / lens[i] : 0;
      points.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * f, 0.04, a[1] + (b[1] - a[1]) * f));
    }
  }
  stageStart.push(points.length);
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(colors.labelCss), transparent: true, opacity: 0.45 }));

  // small pulse travelling on the floor at the head of the trace
  const head = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: radialTexture([[0, colors.labelCss], [0.25, colors.labelCss], [1, 'rgba(128,128,132,0)']]),
      depthWrite: false,
      opacity: 0.85,
    }),
  );
  head.scale.set(0.42, 0.42, 0.42);

  return {
    line,
    head,
    set(progress: number) {
      const s = Math.max(0, Math.min(progress, stages.length));
      const i = Math.min(Math.floor(s), stages.length - 1);
      const f = s - i;
      const from = stageStart[i];
      const to = stageStart[i + 1] - 1;
      const n = Math.max(1, Math.round(from + (to - from) * f) + 1);
      geo.setDrawRange(0, n);
      head.position.copy(points[n - 1]).setY(0.08);
      head.visible = s > 0.01 && s < stages.length - 0.01;
    },
  };
}
