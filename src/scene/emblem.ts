/**
 * The master emblem AF-01 as an exploded view, built from the brand SVG
 * (src/brand/af-01-emblem.svg = AF_BRAND/01_emblema/AF_emblema_v1.0_oscuro-acento.svg).
 *
 * The emblem is a 2D mark, so it is never "sculpted": each SVG layer stays a thin flat
 * plate, drawn exactly as in the source, and the depth comes from pulling the plates apart
 * along one axis, like a technical exploded drawing.
 *
 *   L0 silueta (bone)            back plate, shows through the cut-outs of the chassis
 *   L1 masa (carbon) + outline   the chassis
 *   L2 lente (bone) + núcleo     eye lens and the chip (the ONLY accent element, brand rule 4.4)
 *   L3 af (ink)                  AF letters over the chip
 *
 * setExplode(0) = assembled (reads as the flat mark) · 1 = fully exploded.
 */
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import emblemSvg from '../brand/af-01-emblem.svg?raw';

const VIEW = { x: 179, y: 46, w: 948, h: 1147 }; // viewBox of the source SVG
const LENS = { cx: 344, cy: 503, r: 29, stroke: 6, center: 9 };
const CHIP = { x0: 521, y0: 523, x1: 592, y1: 596 };

/** Assembled depth of each plate's back face, and how far it travels when exploded (in gaps). */
const PLATES = [
  { id: 'L0', z: 0, travel: 0 },
  { id: 'L1', z: 10, travel: 1 },
  { id: 'L2', z: 22, travel: 2 },
  { id: 'L3', z: 30, travel: 2.7 },
] as const;

/** Tag text per plate: name and the colour it is printed in (follows the theme and the page language). */
const plateTags = (bone: string, mass: string) => {
  const en = document.documentElement.lang === 'en';
  const hex = (c: string) => {
    const h = c.trim().replace('#', '');
    return `#${(h.length === 3 ? h.split('').map((x) => x + x).join('') : h).toUpperCase()}`;
  };
  const massIsInk = hex(mass) === '#0A0A0B';
  return en
    ? [['SILHOUETTE', `bone · ${hex(bone)}`], ['CHASSIS', `${massIsInk ? 'ink' : 'carbon'} · ${hex(mass)}`], ['OPTICS · CORE', 'accent · #F5B800'], ['AF', 'ink · #0A0A0B']]
    : [['SILUETA', `hueso · ${hex(bone)}`], ['CHASIS', `${massIsInk ? 'tinta' : 'carbón'} · ${hex(mass)}`], ['ÓPTICA · NÚCLEO', 'acento · #F5B800'], ['AF', 'tinta · #0A0A0B']];
};

export interface Emblem {
  /** pivot at the emblem's centre: orient it in the scene */
  group: THREE.Group;
  /** contact shadow, lives on the floor (not inside the rotating pivot) */
  shadow: THREE.Mesh;
  setOpacity(v: number): void;
  setExplode(v: number): void;
  /** plate tags need room on the right: off on narrow screens */
  setTags(on: boolean): void;
}

const ringShape = (cx: number, cy: number, rOut: number, rIn: number) => {
  const s = new THREE.Shape().absarc(cx, cy, rOut, 0, Math.PI * 2, false);
  s.holes.push(new THREE.Path().absarc(cx, cy, rIn, 0, Math.PI * 2, true));
  return [s];
};
const discShape = (cx: number, cy: number, r: number) => [new THREE.Shape().absarc(cx, cy, r, 0, Math.PI * 2, false)];

function tag(text: string, sub: string, color: string) {
  const px = 128, w = 2.4, h = 0.5;
  const c = document.createElement('canvas');
  c.width = w * px;
  c.height = h * px;
  const ctx = c.getContext('2d')!;
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.font = `500 ${0.2 * px}px "JetBrains Mono", monospace`;
  ctx.fillText(text, 2, 0.04 * px);
  ctx.globalAlpha = 0.6;
  ctx.font = `400 ${0.16 * px}px "JetBrains Mono", monospace`;
  ctx.fillText(sub, 2, 0.28 * px);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }),
  );
  m.renderOrder = 10;
  m.geometry.translate(w / 2, -h / 2, 0); // anchor top-left
  return m;
}

export function makeEmblem(opts: { height: number; lowPower: boolean; gap?: number; bone?: string; mass?: string; label?: string; shadow?: number; annotations?: boolean }): Emblem {
  const data = new SVGLoader().parse(emblemSvg);
  const byId = (id: string) =>
    data.paths.find((p) => {
      const n = p.userData?.node as Element | undefined;
      return n?.id === id || n?.parentElement?.id === id;
    });
  const shapesOf = (id: string) => byId(id)?.toShapes() ?? [];

  const bone = new THREE.MeshStandardMaterial({ color: opts.bone ?? '#f2f2f0', roughness: 0.55, metalness: 0.05 });
  const carbon = new THREE.MeshStandardMaterial({ color: opts.mass ?? '#17171a', roughness: 0.85, metalness: 0, envMapIntensity: 0.12 });
  const accent = new THREE.MeshStandardMaterial({ color: '#f5b800', roughness: 0.38, metalness: 0.1 });
  const ink = new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.5, metalness: 0.2 });
  const labelColor = opts.label ?? '#c9c9cc';
  const guideMat = new THREE.LineBasicMaterial({ color: labelColor, transparent: true, opacity: 0 });
  const leaderMat = new THREE.LineBasicMaterial({ color: labelColor, transparent: true, opacity: 0, depthTest: false });
  const solids = [bone, carbon, accent, ink];

  const curve = opts.lowPower ? 6 : 12;
  const extrude = (shapes: THREE.Shape[], depth: number, mat: THREE.Material, bevel = 0) =>
    new THREE.Mesh(
      new THREE.ExtrudeGeometry(shapes, {
        depth,
        curveSegments: curve,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel * 0.5,
        bevelSegments: 2,
      }),
      mat,
    );

  // SVG units → world: centred on the pivot, y up (negative y scale flips the SVG's y-down)
  const s = opts.height / VIEW.h;
  const d = s * 0.7; // depth scale: thin plates
  const toWorld = (g: THREE.Group) => {
    g.scale.set(s, -s, d);
    g.position.set(-(VIEW.x + VIEW.w / 2) * s, (VIEW.y + VIEW.h / 2) * s, 0);
    return g;
  };
  const wx = (x: number) => (x - (VIEW.x + VIEW.w / 2)) * s;
  const wy = (y: number) => -(y - (VIEW.y + VIEW.h / 2)) * s;

  // plate contents (SVG space, z from the plate's back face)
  const svg = PLATES.map(() => new THREE.Group());
  svg[0].add(extrude(shapesOf('silueta'), 10, bone, 1.2));
  svg[1].add(extrude(shapesOf('masa'), 12, carbon, 1.5));
  const sil = byId('silueta');
  if (sil) {
    // the SVG's bone outline (width 7) on the chassis front
    const style = SVGLoader.getStrokeStyle(7, '#f2f2f0', 'round', 'round', 4);
    for (const sub of sil.subPaths) {
      const geo = SVGLoader.pointsToStroke(sub.getPoints(), style);
      if (!geo) continue;
      const outline = new THREE.Mesh(geo, bone);
      outline.position.z = 12.4;
      svg[1].add(outline);
    }
  }
  svg[2].add(extrude(ringShape(LENS.cx, LENS.cy, LENS.r + LENS.stroke / 2, LENS.r - LENS.stroke / 2), 6, bone));
  svg[2].add(extrude(discShape(LENS.cx, LENS.cy, LENS.center), 8, bone));
  const chip = new THREE.Shape();
  chip.moveTo(CHIP.x0, CHIP.y0).lineTo(CHIP.x1, CHIP.y0).lineTo(CHIP.x1, CHIP.y1).lineTo(CHIP.x0, CHIP.y1).closePath();
  svg[2].add(extrude([chip], 8, accent, 1.2));
  svg[3].add(extrude(shapesOf('af'), 4, ink));

  const gap = opts.gap ?? 0.55;
  const plates = PLATES.map((_, i) => {
    const g = new THREE.Group();
    g.add(toWorld(svg[i]));
    return g;
  });
  const stack = new THREE.Group();
  plates.forEach((g) => stack.add(g));

  // exploded-view annotations: two assembly axes (lens, chip) and a tag per plate
  const axisPts = [
    [wx(LENS.cx), wy(LENS.cy)],
    [wx((CHIP.x0 + CHIP.x1) / 2), wy((CHIP.y0 + CHIP.y1) / 2)],
  ];
  const axisGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Array(axisPts.length * 6).fill(0), 3));
  const axes = new THREE.LineSegments(axisGeo, guideMat);
  stack.add(axes);

  const edge = wx(VIEW.x + VIEW.w);
  const right = edge + 0.75;
  const top = wy(VIEW.y) - 0.1;
  const names = plateTags(opts.bone ?? '#f2f2f0', opts.mass ?? '#17171a');
  const tags = PLATES.map((p, i) => {
    const t = tag(`${p.id} · ${names[i][0]}`, names[i][1], labelColor);
    t.position.set(right, top, 0);
    stack.add(t);
    return t;
  });
  // leader from each tag to its plate edge
  const leaderGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Array(PLATES.length * 6).fill(0), 3));
  const leaders = new THREE.LineSegments(leaderGeo, leaderMat);
  leaders.renderOrder = 10;
  stack.add(leaders);

  const group = new THREE.Group();
  group.add(stack);

  // soft contact shadow (neutral, not accent)
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(0,0,0,${opts.shadow ?? 0.55})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(opts.height * 0.95, opts.height * 0.95),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;

  let opacity = 1;
  let explode = -1;
  let tagsOn = true;
  const annotations = () => {
    const show = opts.annotations === false ? 0 : Math.min(Math.max((explode - 0.25) / 0.35, 0), 1) * opacity;
    guideMat.opacity = show * 0.45;
    const tagShow = tagsOn ? show : 0;
    leaderMat.opacity = tagShow * 0.45;
    tags.forEach((t, i) => {
      const m = t.material as THREE.MeshBasicMaterial;
      m.opacity = tagShow * (i === 0 ? 0.9 : 0.75);
      t.visible = m.opacity > 0.01;
    });
    axes.visible = show > 0.01;
    leaders.visible = tagShow > 0.01;
  };

  const api: Emblem = {
    group,
    shadow,
    setOpacity(v: number) {
      const q = Math.round(v * 100) / 100;
      if (q === opacity) return;
      opacity = q;
      group.visible = q > 0.01;
      for (const m of solids) {
        m.transparent = q < 1;
        m.opacity = q;
      }
      (shadow.material as THREE.MeshBasicMaterial).opacity = q;
      annotations();
    },
    setTags(on: boolean) {
      tagsOn = on;
      annotations();
    },
    setExplode(v: number) {
      const e = Math.round(v * 1000) / 1000;
      if (e === explode) return;
      explode = e;
      // assembled depth + travel; centre the stack on the pivot
      const zs = PLATES.map((p) => p.z * d + p.travel * gap * e);
      const mid = (zs[0] + zs[zs.length - 1] + 4 * d) / 2;
      plates.forEach((g, i) => (g.position.z = zs[i] - mid));

      // axes run from the back plate to the AF plate
      const z0 = zs[0] - mid, z1 = zs[3] - mid + 6 * d;
      const a = axisGeo.attributes.position as THREE.BufferAttribute;
      axisPts.forEach(([x, y], k) => {
        a.setXYZ(k * 2, x, y, z0);
        a.setXYZ(k * 2 + 1, x, y, z1);
      });
      a.needsUpdate = true;

      // tags fan out with their plates: stacked down the right edge, each tied to its plate
      const l = leaderGeo.attributes.position as THREE.BufferAttribute;
      tags.forEach((t, i) => {
        const z = zs[i] - mid + 6 * d;
        const y = top - i * 0.72;
        t.position.set(right, y, z);
        l.setXYZ(i * 2, right - 0.06, y - 0.13, z);
        l.setXYZ(i * 2 + 1, edge - 0.15, y - 0.13, z);
      });
      l.needsUpdate = true;
      annotations();
    },
  };
  api.setExplode(0);
  return api;
}
