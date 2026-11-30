// OEB · Visite 3D d'un appartement type des Résidences Salomon (aménagement indicatif)
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { makeRenderer, envMap, fit, tex, box, std, tree, rng, loadModel, tween, exposeExport, isMobile } from "./common.js";

const stage = document.getElementById("stage");
const canvas = document.getElementById("c");
const renderer = makeRenderer(canvas);
const scene = new THREE.Scene();
envMap(renderer, scene);
scene.environmentIntensity = 0.75;
scene.fog = new THREE.Fog(0xdfe9ef, 40, 140);

const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 400);
camera.rotation.order = "YXZ";
const H = 2.75;              // hauteur sous plafond
const EYE = 1.58;
const GROUND = -6.6;         // appartement au 2e étage

// ---------- ciel ----------
{
  const c = document.createElement("canvas"); c.width = 16; c.height = 256;
  const g = c.getContext("2d"); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#6fa6d6"); gr.addColorStop(0.45, "#b9d6ea"); gr.addColorStop(0.62, "#e8eef0"); gr.addColorStop(1, "#e8eef0");
  g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false }));
  scene.add(sky);
}

// ---------- lumière ----------
scene.add(new THREE.HemisphereLight(0xdfeeff, 0xb59a7a, 0.55));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.position.set(-7, 10, 16); sun.target.position.set(-1, 0, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

const root = new THREE.Group(); scene.add(root);         // ce qui part dans le .glb
const apt = new THREE.Group(); apt.name = "Appartement"; root.add(apt);

// ---------- matériaux ----------
const M = {
  wall: std("#f4f1ec", { map: tex.plaster("#f4f1ec"), roughness: 0.95 }),
  accent: std("#d9c6ad", { map: tex.plaster("#d9c6ad"), roughness: 0.95 }),
  sage: std("#bfc8b4", { map: tex.plaster("#bfc8b4"), roughness: 0.95 }),
  ceiling: std("#fbfaf7", { roughness: 1 }),
  tile: std("#ffffff", { map: tex.tiles("#ebe5dc", "#d3cbc0"), roughness: 0.35 }),
  tileBath: std("#ffffff", { map: tex.tiles("#d9d6d1", "#bdb8b1", 4), roughness: 0.3 }),
  parquet: std("#ffffff", { map: tex.plank("#b48a62"), roughness: 0.6 }),
  wood: std("#ffffff", { map: tex.wood("#9c6e45"), roughness: 0.55 }),
  woodLight: std("#ffffff", { map: tex.wood("#c9a27a"), roughness: 0.6 }),
  white: std("#f7f6f3", { roughness: 0.4 }),
  stone: std("#3b3936", { roughness: 0.25, metalness: 0.05 }),
  metal: std("#8b8d90", { roughness: 0.3, metalness: 0.9 }),
  black: std("#1b1b1d", { roughness: 0.35 }),
  frame: std("#2b2b2d", { roughness: 0.5, metalness: 0.4 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xdfeef5, roughness: 0.05, metalness: 0, transmission: 0.0, transparent: true, opacity: 0.18, depthWrite: false }),
  fabric: std("#ffffff", { map: tex.fabric("#c9bfae"), roughness: 1 }),
  fabricDark: std("#ffffff", { map: tex.fabric("#5b6470"), roughness: 1 }),
  linen: std("#ffffff", { map: tex.fabric("#f1ede6"), roughness: 1 }),
  terracotta: std("#ffffff", { map: tex.fabric("#c2714f"), roughness: 1 }),
  rug: std("#ffffff", { map: tex.rug(), roughness: 1 }),
  screen: std("#0d0e10", { roughness: 0.15, metalness: 0.2 }),
  balcony: std("#ffffff", { map: tex.tiles("#cdbfae", "#a99a88", 3), roughness: 0.7 }),
  rail: new THREE.MeshStandardMaterial({ map: tex.railing(26), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.6 }),
};

// ---------- murs avec ouvertures ----------
// axe "x" : mur le long de X à z = c ; axe "z" : mur le long de Z à x = c
function wall(axis, c, a, b, t, mat, openings = [], matIn = null) {
  const g = new THREE.Group();
  const ops = [...openings].sort((p, q) => p.a - q.a);
  const put = (s, e, y0, y1) => {
    if (e - s < 0.001 || y1 - y0 < 0.001) return;
    const L = e - s, m = (s + e) / 2, hy = (y0 + y1) / 2;
    const mesh = axis === "x" ? box(L, y1 - y0, t, mat, m, hy, c) : box(t, y1 - y0, L, mat, c, hy, m);
    if (matIn) mesh.material = matIn;
    g.add(mesh);
  };
  let cur = a;
  for (const o of ops) {
    put(cur, o.a, 0, H);
    put(o.a, o.b, o.y1, H);
    put(o.a, o.b, 0, o.y0);
    cur = o.b;
  }
  put(cur, b, 0, H);
  apt.add(g); return g;
}
// menuiserie : cadre alu + vitre
function window3(axis, c, a, b, y0, y1, { leaves = 2, open = false } = {}) {
  const g = new THREE.Group(); const L = b - a, m = (a + b) / 2, h = y1 - y0, f = 0.05;
  const add = (w, hh, d, x, y, z, mat) => g.add(axis === "x" ? box(w, hh, d, mat, x, y, z) : box(d, hh, w, mat, z, y, x));
  add(L, f, 0.08, m, y0 + f / 2, c, M.frame); add(L, f, 0.08, m, y1 - f / 2, c, M.frame);
  add(f, h, 0.08, a + f / 2, (y0 + y1) / 2, c, M.frame); add(f, h, 0.08, b - f / 2, (y0 + y1) / 2, c, M.frame);
  for (let i = 1; i < leaves; i++) add(f * .8, h, 0.06, a + (L * i) / leaves, (y0 + y1) / 2, c, M.frame);
  if (!open) { const gl = axis === "x" ? box(L, h, 0.012, M.glass, m, (y0 + y1) / 2, c, { cast: false }) : box(0.012, h, L, M.glass, c, (y0 + y1) / 2, m, { cast: false }); gl.receiveShadow = false; g.add(gl); }
  apt.add(g); return g;
}
function floor(x0, x1, z0, z1, mat, tile = 1.2, y = 0) {
  const w = x1 - x0, d = z1 - z0;
  const mt = mat.clone(); if (mt.map) { mt.map = mt.map.clone(); mt.map.needsUpdate = true; mt.map.repeat.set(w / tile, d / tile); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mt);
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y + 0.002, (z0 + z1) / 2); m.receiveShadow = true; apt.add(m); return m;
}

// ---------- plan de l'appartement type (indicatif) ----------
// séjour + cuisine ouverte x[-5,1] z[-4,4] ; salle d'eau x[-1.5,1] z[-4,-1] ; dégagement x[1,5] z[-0.5,0.5]
// chambre 1 x[1,5] z[0.5,4] ; chambre 2 x[1,5] z[-4,-0.5] ; balcon x[-4.6,0.6] z[4,5.6]
const TE = 0.22, TI = 0.11;
floor(-5, 1, -1, 4, M.tile); floor(-5, -1.5, -4, -1, M.tile); floor(1, 5, -0.5, 0.5, M.tile);
floor(-1.5, 1, -4, -1, M.tileBath, 0.6);
floor(1, 5, 0.5, 4, M.parquet, 2.4); floor(1, 5, -4, -0.5, M.parquet, 2.4);
// dalle sous l'appartement (épaisseur)
apt.add(box(10.4, 0.3, 8.4, M.white, 0, -0.152, 0));

// murs extérieurs
wall("x", 4, -5.11, 5.11, TE, M.wall, [{ a: -4.3, b: 0.3, y0: 0, y1: 2.4 }, { a: 2.2, b: 3.8, y0: 0.9, y1: 2.3 }]);   // nord (balcon)
wall("x", -4, -5.11, 5.11, TE, M.wall, [{ a: -4.2, b: -2.6, y0: 1.15, y1: 2.2 }, { a: -0.6, b: 0.2, y0: 1.6, y1: 2.2 }]); // sud
wall("z", 5, -4, 4, TE, M.wall, [{ a: 1.5, b: 3.2, y0: 0.9, y1: 2.3 }, { a: -3.2, b: -1.5, y0: 0.9, y1: 2.3 }]);       // est
wall("z", -5, -4, 4, TE, M.wall, [{ a: -0.9, b: 0.1, y0: 0, y1: 2.15 }]);                                                // ouest (entrée)
// accents : mur derrière le canapé, tête de lit
apt.add(box(0.01, H - 0.02, 4.3, M.accent, -4.885, H / 2, 1.85, { cast: false }));
apt.add(box(3.9, H - 0.02, 0.01, M.sage, 3.0, H / 2, 0.56, { cast: false }));
// cloisons
wall("z", 1, -4, 4, TI, M.wall, [{ a: -0.45, b: 0.45, y0: 0, y1: 2.15 }]);
wall("x", 0.5, 1, 5, TI, M.wall, [{ a: 1.35, b: 2.2, y0: 0, y1: 2.1 }]);
wall("x", -0.5, 1, 5, TI, M.wall, [{ a: 1.35, b: 2.2, y0: 0, y1: 2.1 }]);
wall("z", -1.5, -4, -1, TI, M.wall);
wall("x", -1, -1.5, 1, TI, M.wall, [{ a: 0.05, b: 0.8, y0: 0, y1: 2.1 }]);
// menuiseries
window3("x", 4, -4.3, -2.0, 0, 2.4, { leaves: 2 });            // baie fixe
window3("x", 4, -2.0, 0.3, 0, 2.4, { leaves: 1, open: true });  // baie ouverte (accès balcon)
window3("x", 4, 2.2, 3.8, 0.9, 2.3);
window3("x", -4, -4.2, -2.6, 1.15, 2.2);
window3("x", -4, -0.6, 0.2, 1.6, 2.2, { leaves: 1 });
window3("z", 5, 1.5, 3.2, 0.9, 2.3);
window3("z", 5, -3.2, -1.5, 0.9, 2.3);
// vantail de baie coulissé
apt.add(box(2.25, 2.35, 0.04, M.glass, -3.1, 1.2, 4.06, { cast: false }));
// portes
const doorLeaf = (x, z, rot) => { const g = new THREE.Group(); g.add(box(0.82, 2.06, 0.04, M.woodLight, 0.41, 1.03, 0)); g.add(box(0.03, 0.03, 0.14, M.metal, 0.74, 1.0, 0)); g.position.set(x, 0, z); g.rotation.y = rot; apt.add(g); };
doorLeaf(1.37, 0.5, -1.9); doorLeaf(1.37, -0.5, 1.9); doorLeaf(0.07, -1, 1.7);
apt.add(box(0.05, 2.12, 0.98, M.wood, -4.87, 1.06, -0.4)); apt.add(box(0.05, 0.04, 0.14, M.metal, -4.83, 1.0, -0.05));
// plinthes (bas de mur) pour la finition
// plafond
const ceiling = new THREE.Group(); ceiling.name = "Plafond";
ceiling.add(box(10.4, 0.12, 8.4, M.ceiling, 0, H + 0.06, 0));
ceiling.add(box(5.4, 0.2, 1.7, M.white, -2.0, H + 0.1, 4.85));
apt.add(ceiling);

// ---------- balcon ----------
apt.add(box(5.4, 0.22, 1.7, M.white, -2.0, -0.11, 4.85));
floor(-4.7, 0.7, 4.11, 5.68, M.balcony, 0.9);
{
  const mk = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.0), M.rail); m.position.set(x, 0.55, z); m.rotation.y = ry; m.castShadow = true; apt.add(m); };
  mk(5.3, -2.0, 5.66, 0); mk(1.6, -4.66, 4.86, Math.PI / 2); mk(1.6, 0.66, 4.86, Math.PI / 2);
  apt.add(box(5.4, 0.05, 0.08, M.frame, -2.0, 1.06, 5.66));
  apt.add(box(0.08, 0.05, 1.6, M.frame, -4.66, 1.06, 4.86)); apt.add(box(0.08, 0.05, 1.6, M.frame, 0.66, 1.06, 4.86));
}

// ---------- mobilier procédural ----------
function sofa(x, z, ry) {
  const g = new THREE.Group();
  g.add(box(2.3, 0.18, 0.92, M.black, 0, 0.12, 0));
  g.add(box(2.3, 0.26, 0.92, M.fabric, 0, 0.33, 0, { r: 0.05 }));
  for (const s of [-0.57, 0.57]) g.add(box(1.1, 0.16, 0.74, M.fabric, s, 0.53, 0.06, { r: 0.06 }));
  g.add(box(2.3, 0.5, 0.2, M.fabric, 0, 0.7, -0.36, { r: 0.07 }));
  for (const s of [-1.08, 1.08]) g.add(box(0.18, 0.36, 0.92, M.fabric, s, 0.58, 0, { r: 0.07 }));
  for (const s of [-0.6, 0.6]) { const c = box(0.44, 0.42, 0.14, s < 0 ? M.terracotta : M.linen, s, 0.78, -0.2, { r: 0.06 }); c.rotation.x = -0.25; g.add(c); }
  g.position.set(x, 0, z); g.rotation.y = ry; apt.add(g); return g;
}
function bed(x, z, ry, w = 1.6) {
  const g = new THREE.Group();
  g.add(box(w + 0.12, 0.28, 2.1, M.wood, 0, 0.2, 0));
  g.add(box(w + 0.2, 1.05, 0.08, M.fabricDark, 0, 0.62, -1.06, { r: 0.03 }));
  g.add(box(w, 0.24, 1.98, M.white, 0, 0.46, 0.02, { r: 0.05 }));
  g.add(box(w + 0.04, 0.12, 1.4, M.linen, 0, 0.62, 0.33, { r: 0.05 }));
  g.add(box(w + 0.06, 0.05, 0.5, M.terracotta, 0, 0.7, 0.62, { r: 0.02 }));
  const n = w > 1.3 ? [-w / 4, w / 4] : [0];
  for (const s of n) { const p = box(w > 1.3 ? 0.62 : 0.9, 0.16, 0.42, M.linen, s, 0.68, -0.72, { r: 0.07 }); p.rotation.x = -0.35; g.add(p); }
  g.position.set(x, 0, z); g.rotation.y = ry; apt.add(g); return g;
}
function table(x, z, w, d, h = 0.75, mat = M.wood) {
  const g = new THREE.Group();
  g.add(box(w, 0.04, d, mat, 0, h - 0.02, 0, { r: 0.01 }));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(box(0.045, h - 0.04, 0.045, M.black, sx * (w / 2 - 0.08), (h - 0.04) / 2, sz * (d / 2 - 0.08)));
  g.position.set(x, 0, z); apt.add(g); return g;
}
function chair(x, z, ry) {
  const g = new THREE.Group();
  g.add(box(0.44, 0.05, 0.44, M.woodLight, 0, 0.46, 0, { r: 0.01 }));
  g.add(box(0.42, 0.3, 0.03, M.woodLight, 0, 0.78, -0.2, { r: 0.01 }));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(box(0.03, 0.46, 0.03, M.black, sx * 0.19, 0.23, sz * 0.19));
  g.add(box(0.03, 0.35, 0.03, M.black, 0.19, 0.63, -0.2)); g.add(box(0.03, 0.35, 0.03, M.black, -0.19, 0.63, -0.2));
  g.position.set(x, 0, z); g.rotation.y = ry; apt.add(g);
}
function stool(x, z) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 20), M.woodLight)); g.children[0].position.y = 0.76;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 8), M.black); leg.position.y = 0.37; g.add(leg);
  const ft = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20), M.black); ft.position.y = 0.01; g.add(ft);
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  g.position.set(x, 0, z); apt.add(g);
}
function art(x, y, z, ry, w, h, seed) {
  const g = new THREE.Group();
  g.add(box(w + 0.06, h + 0.06, 0.03, M.black, 0, 0, 0));
  const mt = new THREE.MeshStandardMaterial({ map: tex.art(seed), roughness: 0.9 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt); p.position.z = 0.017; g.add(p);
  g.position.set(x, y, z); g.rotation.y = ry; apt.add(g);
}
function rug(x, z, w, d) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.rug); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.008, z); m.receiveShadow = true; apt.add(m); }
function lampFloor(x, z) {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 8), M.black); s.position.y = 0.75; g.add(s);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20), M.black); b.position.y = 0.01; g.add(b);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.3, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xf3ead9, side: THREE.DoubleSide, emissive: 0xffd9a0, emissiveIntensity: 0.35, roughness: 1 }));
  sh.position.y = 1.55; g.add(sh);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.position.set(x, 0, z); apt.add(g);
}

// Séjour
sofa(-4.4, 1.9, Math.PI / 2);
rug(-3.0, 1.9, 2.6, 2.0);
table(-3.05, 1.9, 1.1, 0.6, 0.4, M.woodLight);
art(-4.86, 1.62, 1.9, Math.PI / 2, 1.2, 0.85, 7);
lampFloor(-4.55, 3.45);
// meuble TV + écran
apt.add(box(1.9, 0.45, 0.42, M.wood, 0.72, 0.28, 1.9, { r: 0.01 })); apt.children.at(-1).rotation.y = Math.PI / 2;
apt.add(box(0.04, 0.72, 1.28, M.screen, 0.9, 1.3, 1.9));
apt.add(box(0.012, 0.66, 1.2, std("#1f2a36", { roughness: 0.1, emissive: 0x0b1420, emissiveIntensity: 0.4 }), 0.875, 1.3, 1.9, { cast: false }));
// coin repas
table(-0.9, 0.0, 1.4, 0.85);
chair(-1.25, -0.6, 0); chair(-0.55, -0.6, 0); chair(-1.25, 0.6, Math.PI); chair(-0.55, 0.6, Math.PI);
// suspension
const pendant = (x, z, y = H - 0.75) => {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, H - y, 6), M.black); cord.position.y = (H - y) / 2 + y - 0.02; g.add(cord);
  const sh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8a46a, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }));
  sh.position.y = y; g.add(sh);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffe2a8, emissiveIntensity: 2 })); bulb.position.y = y - 0.04; g.add(bulb);
  g.position.set(x, 0, z); apt.add(g);
};
pendant(-0.9, 0.0); pendant(-3.0, 1.9, H - 0.45);
// cuisine ouverte (mur sud)
{
  const g = new THREE.Group();
  g.add(box(3.25, 0.86, 0.6, M.white, -3.27, 0.43, -3.6, { r: 0.01 }));
  g.add(box(3.3, 0.04, 0.63, M.stone, -3.27, 0.88, -3.59));
  for (let i = 0; i < 5; i++) g.add(box(0.012, 0.8, 0.005, M.frame, -4.85 + i * 0.65, 0.43, -3.297, { cast: false }));
  g.add(box(3.25, 0.012, 0.005, M.metal, -3.27, 0.78, -3.296, { cast: false }));
  // plaque + évier
  g.add(box(0.58, 0.01, 0.5, M.black, -2.1, 0.905, -3.6, { cast: false }));
  g.add(box(0.5, 0.012, 0.4, M.metal, -3.4, 0.902, -3.6, { cast: false }));
  const tap = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 16, Math.PI), M.metal); tap.position.set(-3.4, 1.02, -3.82); g.add(tap);
  // hotte et meubles hauts (hors fenêtre)
  g.add(box(0.6, 0.12, 0.48, M.metal, -2.1, 1.62, -3.64));
  g.add(box(0.26, H - 1.68, 0.24, M.metal, -2.1, (H + 1.68) / 2, -3.76));
  // frigo
  g.add(box(0.7, 2.0, 0.66, std("#d9dadc", { roughness: 0.3, metalness: 0.5 }), -4.6, 1.0, -2.85, { r: 0.02 }));
  // îlot / bar
  g.add(box(2.0, 0.9, 0.55, M.wood, -3.2, 0.45, -1.4, { r: 0.01 }));
  g.add(box(2.2, 0.04, 0.75, M.stone, -3.2, 0.92, -1.32));
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  apt.add(g);
  stool(-3.8, -0.75); stool(-2.6, -0.75);
}
// salle d'eau
{
  const g = new THREE.Group();
  g.add(box(0.9, 0.5, 0.45, M.wood, -0.95, 0.6, -3.75)); g.add(box(0.9, 0.03, 0.47, M.white, -0.95, 0.86, -3.75));
  const bas = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.12, 24), M.white); bas.position.set(-0.95, 0.93, -3.72); g.add(bas);
  g.add(box(0.7, 0.8, 0.02, std("#cfd8dc", { roughness: 0.02, metalness: 1 }), -0.95, 1.55, -3.88));
  g.add(box(0.4, 0.42, 0.6, M.white, -1.2, 0.21, -1.6, { r: 0.08 })); g.add(box(0.4, 0.38, 0.16, M.white, -1.2, 0.6, -1.86, { r: 0.04 }));
  g.add(box(0.95, 0.04, 0.95, M.white, 0.45, 0.02, -3.45));
  g.add(box(0.012, 2.0, 0.95, M.glass, -0.03, 1.02, -3.45, { cast: false }));
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20), M.metal); sh.position.set(0.45, 2.1, -3.7); g.add(sh);
  g.traverse(o => { if (o.isMesh && o.material !== M.glass) { o.castShadow = o.receiveShadow = true; } });
  apt.add(g);
}
// chambre 1 (lit 160)
bed(3.3, 1.66, 0, 1.6);
art(3.3, 1.75, 0.58, 0, 1.0, 0.6, 3);
rug(3.3, 2.2, 2.4, 1.6);
apt.add(box(0.6, 2.3, 2.0, M.woodLight, 1.36, 1.15, 2.85, { r: 0.01 }));
apt.add(box(0.005, 2.2, 0.01, M.frame, 1.665, 1.15, 2.85, { cast: false }));
// chambre 2 (lit 140 + bureau)
bed(3.0, -2.75, 0, 1.4);
art(3.0, 1.7, -3.88, 0, 0.7, 0.5, 11);
table(4.55, -2.3, 0.6, 1.2, 0.75, M.woodLight);
chair(4.05, -2.3, Math.PI / 2);
apt.add(box(0.5, 2.2, 1.6, M.woodLight, 1.32, 1.1, -2.2, { r: 0.01 }));

// ---------- extérieur (résidence, jardin, immeuble voisin) ----------
const ext = new THREE.Group(); ext.name = "Exterieur"; scene.add(ext);
{
  const facade = (() => {
    const c = document.createElement("canvas"); c.width = 512; c.height = 512; const g = c.getContext("2d");
    g.fillStyle = "#efe7da"; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#d9cdbb"; g.fillRect(0, 0, 512, 10);
    for (let i = 0; i < 4; i++) { g.fillStyle = "#3a4a57"; g.fillRect(40 + i * 120, 120, 70, 230); g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(44 + i * 120, 124, 30, 222);
      g.fillStyle = "#2a2a2a"; g.fillRect(28 + i * 120, 330, 94, 6); for (let k = 0; k < 9; k++) g.fillRect(30 + i * 120 + k * 11, 290, 3, 42); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const fm = (rx, ry) => { const m = std("#ffffff", { map: facade.clone(), roughness: 0.9 }); m.map.needsUpdate = true; m.map.repeat.set(rx, ry); return m; };
  // notre immeuble, étages inférieurs
  ext.add(box(10.4, -GROUND - 0.3, 8.4, fm(3, 2), 0, (GROUND - 0.3) / 2, 0));
  // immeuble voisin (R+3)
  ext.add(box(30, 13.4, 12, fm(9, 4), -4, GROUND + 6.7, 34));
  ext.add(box(30.6, 0.4, 12.6, M.white, -4, GROUND + 13.6, 34));
  // sol, allées, parking
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), std("#ffffff", { map: tex.grass(), roughness: 1 }));
  gr.rotation.x = -Math.PI / 2; gr.position.y = GROUND; gr.receiveShadow = true; ext.add(gr);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 7), std("#ffffff", { map: tex.asphalt(), roughness: 0.95 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, GROUND + 0.02, 18); road.receiveShadow = true; ext.add(road);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 10), std("#ffffff", { map: tex.tiles("#d8cdbf", "#b9ad9f", 2), roughness: 0.9 }));
  path.rotation.x = -Math.PI / 2; path.position.set(-2, GROUND + 0.03, 9.6); ext.add(path);
  const R = rng(4);
  const spots = [[13, 12], [-20, 7], [17, 6], [3, 25], [-12, 25], [12, 26], [-24, 22], [22, 20], [-30, 14], [28, 13]];
  for (const [x, z] of spots) { const t = tree(R, 0.9 + R() * 0.7, R() < 0.3 ? "palmier" : "rond"); t.position.set(x, GROUND, z); ext.add(t); }
  // arbres réalistes au premier plan (modèle CC0 Poly Haven)
  window.__arbres = loadModel("models/arbre.glb").then(base => {
    const bb = new THREE.Box3().setFromObject(base); const h = bb.max.y - bb.min.y;
    for (const [x, z, hh, ry] of [[-9, 10, 9, 0.3], [6, 10.5, 8, 2.1], [-15, 12, 10, 4.2], [9.5, 7.5, 7, 1.0]]) {
      const t = base.clone(true); const k = hh / h; t.scale.setScalar(k); t.position.set(x, GROUND - bb.min.y * k, z); t.rotation.y = ry;
      t.traverse(o => { if (o.isMesh && o.material.transparent) { o.material = o.material.clone(); o.material.transparent = false; o.material.alphaTest = 0.5; o.material.depthWrite = true; } });
      ext.add(t);
    }
  });
  for (let i = 0; i < 26; i++) { const t = tree(R, 1 + R() * 1.2, R() < 0.4 ? "palmier" : "rond"); const a = R() * Math.PI - Math.PI * 0.1; const r = 55 + R() * 40; t.position.set(Math.cos(a) * r, GROUND, Math.sin(a) * r + 10); ext.add(t); }
}

// ---------- meubles réels (modèles 3D CC0, Poly Haven) ----------
const placements = [
  ["modern_arm_chair_01", -2.2, 3.35, Math.PI * 0.85],
  ["potted_plant_02", -4.55, 0.25, 0],
  ["potted_plant_04", 0.55, 3.55, 0],
  ["ceramic_vase_02", 0.72, 1.25, 0, 0.51],
  ["side_table_01", 4.45, 1.0, 0],
  ["side_table_01", 2.15, 1.0, 0],
  ["throw_pillows_01", 3.3, 1.0, 0, 0.56],
  ["wicker_basket_01", 4.5, 3.6, 0],
  ["outdoor_table_chair_set_01", -1.9, 4.95, 0],
  ["potted_plant_02", 0.25, 5.3, 0],
  ["mid_century_lounge_chair", -3.9, 4.95, Math.PI * 0.9],
  ["modern_wooden_cabinet", 1.75, -1.0, -Math.PI / 2],
  ["potted_plant_04", 4.6, -0.9, 0],
];
const loads = placements.map(([n, x, z, ry, y = 0]) => loadModel(`models/meubles/${n}.glb`).then(o => {
  o.position.set(x, y, z); o.rotation.y = ry; o.name = n; apt.add(o); return o;
}).catch(e => console.warn("modèle", n, e)));

// ---------- points de vue ----------
const SPOTS = {
  sejour:   { p: [-4.0, EYE, -0.35], l: [-0.6, 1.0, 3.6], t: "Le séjour", s: "Pièce de vie ouverte sur la cuisine et le balcon" },
  sejour2:  { p: [-0.9, EYE, 3.2], l: [-4.2, 1.1, -2.2], t: "Le séjour, côté baie", s: "Coin repas et cuisine ouverte" },
  cuisine:  { p: [-1.6, EYE, 1.1], l: [-3.5, 0.8, -3.6], t: "La cuisine", s: "Cuisine équipée, îlot repas" },
  couloir:  { p: [2.6, EYE, 0.0], l: [4.8, 1.3, 0.0], t: "Le dégagement", s: "Accès aux deux chambres" },
  chambre:  { p: [1.75, EYE, 3.45], l: [4.0, 0.75, 1.0], t: "La chambre principale", s: "Lit double, placard, deux fenêtres" },
  chambre2: { p: [1.8, EYE, -0.95], l: [4.2, 0.8, -3.4], t: "La deuxième chambre", s: "Chambre avec bureau, idéale pour un enfant ou un bureau" },
  sdb:      { p: [0.5, EYE, -1.35], l: [-0.6, 1.1, -3.7], t: "La salle d'eau", s: "Douche à l'italienne, vasque et WC" },
  balcon:   { p: [0.15, EYE, 4.75], l: [-8, 0.2, 11.5], t: "Le balcon", s: "Balcon privatif côté jardin" },
};
const MAQ = { p: (innerWidth < innerHeight ? [10.5, 17, 15.5] : [8.5, 12.5, 12.5]), l: [-0.3, 0, 0.6], t: "Maquette de l'appartement", s: "Faites pivoter avec un doigt, zoomez en pinçant · touchez un rond pour entrer" };

// pastilles au sol
const hotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
const hotMat2 = new THREE.MeshBasicMaterial({ color: 0xE01020, transparent: true, opacity: 0.9, depthWrite: false });
const hots = new THREE.Group(); scene.add(hots);
for (const [k, v] of Object.entries(SPOTS)) {
  const g = new THREE.Group(); g.userData.spot = k;
  const r1 = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 40), hotMat); r1.rotation.x = -Math.PI / 2;
  const r2 = new THREE.Mesh(new THREE.CircleGeometry(0.11, 32), hotMat2); r2.rotation.x = -Math.PI / 2; r2.position.y = 0.001;
  const hit = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ visible: false })); hit.rotation.x = -Math.PI / 2;
  g.add(r1, r2, hit); g.position.set(v.p[0], 0.02, v.p[2]); g.renderOrder = 5; hots.add(g);
}

// ---------- navigation ----------
let mode = "pov", cur = "sejour", yaw = 0, pitch = 0, busy = false;
const controls = new OrbitControls(camera, canvas);
controls.enabled = false; controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 6; controls.maxDistance = 28; controls.maxPolarAngle = Math.PI * 0.44; controls.enablePan = false;

const qFrom = (p, l) => { const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...p), new THREE.Vector3(...l), new THREE.Vector3(0, 1, 0)); return new THREE.Quaternion().setFromRotationMatrix(m); };
function setYawPitch(p, l) { const d = new THREE.Vector3(l[0] - p[0], l[1] - p[1], l[2] - p[2]).normalize(); yaw = Math.atan2(-d.x, -d.z); pitch = Math.asin(d.y); }
function baseFov() { return camera.aspect < 0.8 ? 82 : 68; }

function goTo(key, instant = false) {
  if (busy) return;
  const S = key === "maquette" ? MAQ : SPOTS[key];
  const p0 = camera.position.clone(), q0 = camera.quaternion.clone(), f0 = camera.fov;
  const p1 = new THREE.Vector3(...S.p), q1 = qFrom(S.p, S.l), f1 = key === "maquette" ? 45 : baseFov();
  document.getElementById("rt").textContent = S.t; document.getElementById("rs").textContent = S.s;
  const vk = key.startsWith("sejour") || key === "cuisine" ? "sejour" : key.startsWith("chambre") ? "chambre" : key;
  document.querySelectorAll("#views button").forEach(b => b.classList.toggle("on", b.dataset.v === vk));
  controls.enabled = false;
  const toMaq = key === "maquette";
  if (toMaq) { ceiling.visible = false; }
  const done = () => {
    busy = false; mode = toMaq ? "maq" : "pov"; cur = key;
    if (toMaq) { controls.target.set(...S.l); controls.enabled = true; controls.update(); }
    else { ceiling.visible = true; setYawPitch(S.p, S.l); }
    hots.children.forEach(h => h.visible = h.userData.spot !== key);
  };
  if (instant) { camera.position.copy(p1); camera.quaternion.copy(q1); camera.fov = f1; camera.updateProjectionMatrix(); done(); return; }
  busy = true;
  const dur = (mode === "maq" || toMaq) ? 1500 : 1000;
  const mid = mode === "maq" && !toMaq ? null : null;
  tween(dur, e => {
    camera.position.lerpVectors(p0, p1, e);
    camera.quaternion.slerpQuaternions(q0, q1, e);
    camera.fov = f0 + (f1 - f0) * e; camera.updateProjectionMatrix();
    if (!toMaq && e > 0.6) ceiling.visible = true;
  }, done);
}
document.querySelectorAll("#views button").forEach(b => b.addEventListener("click", () => goTo(b.dataset.v)));

// regard au doigt / souris
const ptrs = new Map(); let pinch0 = 0, fov0 = 70, downAt = null, moved = 0;
const hint = document.getElementById("hint");
const hideHint = () => hint.classList.add("off");
canvas.addEventListener("pointerdown", e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0;
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); fov0 = camera.fov; }
});
canvas.addEventListener("pointermove", e => {
  if (!ptrs.has(e.pointerId)) return;
  const pr = ptrs.get(e.pointerId); const dx = e.clientX - pr.x, dy = e.clientY - pr.y;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved += Math.abs(dx) + Math.abs(dy);
  if (mode !== "pov" || busy) return;
  if (ptrs.size === 1) {
    const k = (camera.fov / baseFov()) * (isMobile ? 0.0062 : 0.0045);
    yaw += dx * k; pitch = THREE.MathUtils.clamp(pitch + dy * k, -1.1, 1.1);
    if (moved > 12) hideHint();
  } else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    camera.fov = THREE.MathUtils.clamp(fov0 * pinch0 / d, 40, 90); camera.updateProjectionMatrix();
  }
});
const up = e => {
  ptrs.delete(e.pointerId);
  if (downAt && moved < 8 && performance.now() - downAt.t < 450) tap(e);
  downAt = null;
};
canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", e => ptrs.delete(e.pointerId));
canvas.addEventListener("wheel", e => { if (mode !== "pov") return; e.preventDefault(); camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.03, 40, 90); camera.updateProjectionMatrix(); }, { passive: false });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function tap(e) {
  const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const vis = hots.children.filter(h => h.visible);
  const hit = ray.intersectObjects(vis, true)[0];
  if (hit) { let o = hit.object; while (o && !o.userData.spot) o = o.parent; if (o) { hideHint(); goTo(o.userData.spot); } }
}
// clavier (ordinateur)
addEventListener("keydown", e => { if (mode !== "pov") return; if (e.key === "ArrowLeft") yaw += 0.08; if (e.key === "ArrowRight") yaw -= 0.08; });

// ---------- boucle ----------
let t0 = performance.now();
function loop(t) {
  fit(renderer, camera, stage);
  if (mode === "pov" && !busy) camera.rotation.set(pitch, yaw, 0, "YXZ");
  if (controls.enabled) controls.update();
  const s = 1 + Math.sin(t / 380) * 0.06; hots.children.forEach(h => h.children[0].scale.set(s, s, s));
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
fit(renderer, camera, stage);
const startKey = new URLSearchParams(location.search).get("vue") || "sejour";
goTo(startKey in SPOTS || startKey === "maquette" ? startKey : "sejour", true);
requestAnimationFrame(loop);

Promise.all([...loads, window.__arbres]).then(() => {
  document.getElementById("load").classList.add("off");
  setTimeout(hideHint, 7000);
  exposeExport(root);
  window.__goto = k => goTo(k, true);
  window.__pret = true;
});
