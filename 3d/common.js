// OEB · 3D : briques communes (rendu, matériaux, arbres, export .glb)
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export const isMobile = matchMedia("(max-width: 860px)").matches || matchMedia("(pointer: coarse)").matches;

export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  r.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.75 : 2));
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}

export function envMap(renderer, scene) {
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
}

export function fit(renderer, camera, el) {
  const w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return;
  const c = renderer.domElement;
  if (c.width !== Math.floor(w * renderer.getPixelRatio()) || c.height !== Math.floor(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
}

// ---------- textures procédurales (canvas) ----------
function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function noise(g, w, h, a = 10, n = 9000) {
  for (let i = 0; i < n; i++) {
    const v = Math.random() * a - a / 2;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v / 100})` : `rgba(0,0,0,${-v / 100})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}
export const tex = {
  tiles(base = "#e9e3da", grout = "#cfc7bc", n = 2) { // carrelage 60x60 : une texture = n x n carreaux
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = grout; g.fillRect(0, 0, w, h);
      const s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const l = 0.97 + Math.random() * 0.05;
        g.fillStyle = shade(base, l); g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
        // veinage léger
        g.strokeStyle = "rgba(160,150,140,.10)"; g.lineWidth = 1;
        for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(i * s + Math.random() * s, j * s); g.bezierCurveTo(i * s + Math.random() * s, j * s + s * .3, i * s + Math.random() * s, j * s + s * .7, i * s + Math.random() * s, j * s + s); g.stroke(); }
      }
      noise(g, w, h, 6, 6000);
    });
  },
  wood(base = "#a87a52") {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(60,35,15,${Math.random() * .12})`; g.fillRect(0, y, w, 1 + Math.random() * 2); }
      for (let k = 0; k < 7; k++) { g.fillStyle = "rgba(50,30,12,.25)"; g.fillRect(0, (k + 1) * h / 8, w, 1.5); }
      noise(g, w, h, 8, 5000);
    });
  },
  plank(base = "#b48a62") { // parquet
    return canvasTex(512, 512, (g, w, h) => {
      const ph = h / 8;
      for (let r = 0; r < 8; r++) {
        let x = -Math.random() * 200;
        while (x < w) { const L = 180 + Math.random() * 160; g.fillStyle = shade(base, .9 + Math.random() * .18); g.fillRect(x, r * ph, L, ph - 2);
          for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(70,40,20,${Math.random() * .1})`; g.fillRect(x, r * ph + Math.random() * ph, L, 1); }
          x += L + 2; }
      }
      noise(g, w, h, 6, 4000);
    });
  },
  grass() {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = "#6f8f45"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26000; i++) { const v = Math.random(); g.fillStyle = v < .5 ? `rgba(60,90,30,.35)` : v < .85 ? `rgba(140,170,80,.30)` : `rgba(170,150,90,.25)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 2.5); }
    }, { repeat: [40, 40] });
  },
  soil() {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = "#b9875a"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 22000; i++) { const v = Math.random(); g.fillStyle = v < .5 ? "rgba(120,70,35,.25)" : v < .8 ? "rgba(220,180,130,.25)" : "rgba(90,120,50,.30)"; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    }, { repeat: [6, 6] });
  },
  asphalt() {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = "#4a4a4c"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 30000; i++) { const v = Math.random(); g.fillStyle = v < .5 ? "rgba(0,0,0,.25)" : "rgba(200,200,200,.12)"; g.fillRect(Math.random() * w, Math.random() * h, 1.2, 1.2); }
    }, { repeat: [10, 10] });
  },
  plaster(base = "#f3f0ea") {
    return canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); noise(g, w, h, 5, 5000); }, { repeat: [4, 4] });
  },
  fabric(base = "#cfc6b8") {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) { g.fillStyle = "rgba(0,0,0,.05)"; g.fillRect(0, y, w, 1); }
      for (let x = 0; x < w; x += 2) { g.fillStyle = "rgba(255,255,255,.04)"; g.fillRect(x, 0, 1, h); }
      noise(g, w, h, 8, 3000);
    }, { repeat: [3, 3] });
  },
  railing(bars = 22) { // garde-corps : barreaux verticaux (alpha)
    return canvasTex(512, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.fillStyle = "#151515";
      g.fillRect(0, 0, w, 14); g.fillRect(0, h - 10, w, 10);
      for (let i = 0; i <= bars; i++) g.fillRect(i * (w - 8) / bars, 0, 8, h);
    });
  },
  art(seed = 1) { // tableau abstrait aux couleurs chaudes
    return canvasTex(512, 640, (g, w, h) => {
      const r = rng(seed);
      g.fillStyle = "#efe8dc"; g.fillRect(0, 0, w, h);
      const cols = ["#c8693f", "#e2b36b", "#2f3b45", "#8b9a7a", "#d8c7ad", "#a8452e"];
      for (let i = 0; i < 7; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = .85;
        g.beginPath(); g.ellipse(r() * w, r() * h, 60 + r() * 160, 60 + r() * 160, r() * 3, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1; g.strokeStyle = "#2f3b45"; g.lineWidth = 6; g.beginPath(); g.moveTo(w * .1, h * .8); g.bezierCurveTo(w * .4, h * .2, w * .6, h * .9, w * .9, h * .3); g.stroke();
    }, { repeat: [1, 1] });
  },
  rug() {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = "#d9cfc0"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#a88f72"; g.lineWidth = 10; g.strokeRect(24, 24, w - 48, h - 48);
      g.lineWidth = 3; g.strokeRect(46, 46, w - 92, h - 92);
      noise(g, w, h, 14, 20000);
    });
  },
};
export function shade(hex, f) {
  const c = new THREE.Color(hex); c.multiplyScalar(f); return "#" + c.getHexString();
}
export function rng(seed = 1) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- géométrie ----------
export function box(w, h, d, mat, x = 0, y = 0, z = 0, { cast = true, receive = true, r = 0 } = {}) {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive; return m;
}
export function std(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o }); }

// arbre tropical procédural (tronc + houppier en volumes irréguliers)
const _leafMats = ["#4f7a2f", "#5d8a35", "#3f6a29", "#6b9440"].map(c => std(c, { roughness: 0.95, flatShading: true }));
const _trunkMat = std("#6b5040", { roughness: 1 });
export function tree(rand, scale = 1, kind = "rond") {
  const g = new THREE.Group();
  const h = (kind === "palmier" ? 6 : 3.2) * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.22 * scale, h, 7), _trunkMat);
  trunk.position.y = h / 2; trunk.castShadow = true; g.add(trunk);
  if (kind === "palmier") {
    trunk.rotation.z = (rand() - .5) * .15;
    for (let i = 0; i < 9; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.35 * scale, 3.2 * scale, 4, 1, true), _leafMats[i % 4]);
      leaf.geometry.translate(0, 1.6 * scale, 0);
      leaf.position.y = h; leaf.rotation.set(1.15 + rand() * .4, (i / 9) * Math.PI * 2, 0, "YXZ");
      leaf.scale.z = .25; leaf.castShadow = true; g.add(leaf);
    }
    return g;
  }
  const n = 5 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const geo = new THREE.IcosahedronGeometry((0.9 + rand() * 0.8) * scale, 1);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const f = 0.82 + rand() * 0.36; p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * .85, p.getZ(k) * f); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, _leafMats[Math.floor(rand() * 4)]);
    const a = rand() * Math.PI * 2, r = (i === 0 ? 0 : 0.6 + rand() * 0.9) * scale;
    m.position.set(Math.cos(a) * r, h + (rand() * 1.2 - 0.2) * scale, Math.sin(a) * r);
    m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  return g;
}

// ---------- chargement des meubles (.glb compactés) ----------
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const cache = {};
export function loadModel(url) {
  if (!cache[url]) cache[url] = loader.loadAsync(url).then(g => { g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g.scene; });
  return cache[url].then(s => s.clone(true));
}

// ---------- tween caméra ----------
export function tween(dur, fn, done) {
  const t0 = performance.now();
  function step(t) { const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; fn(e); if (k < 1) requestAnimationFrame(step); else done && done(); }
  requestAnimationFrame(step);
}

// ---------- export .glb (utilisé pour fournir le fichier) ----------
export function exposeExport(root) {
  window.__exportGLB = () => new Promise((res, rej) => {
    new GLTFExporter().parse(root, buf => {
      const b = new Uint8Array(buf); let s = ""; const CH = 0x8000;
      for (let i = 0; i < b.length; i += CH) s += String.fromCharCode.apply(null, b.subarray(i, i + CH));
      res(btoa(s));
    }, rej, { binary: true, onlyVisible: true, maxTextureSize: 1024 });
  });
}

export const FCFA = n => new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/\u202f|\u00a0/g, " ") + " FCFA";
export const SITE = "https://leslita06.github.io/oeb-site/";
