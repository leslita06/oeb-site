// OEB · Plan 3D interactif d'un lotissement (Élibou, Toumodi Gogahi). Plan, statuts et prix : démonstration.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { makeRenderer, envMap, fit, tex, std, box, tree, rng, loadModel, tween, exposeExport, FCFA, SITE, isMobile } from "./common.js";

const PROGS = {
  "elibou": {
    nom: "Terrains d'Élibou", ville: "Élibou", w: 20, d: 25, prix: 6000000, seed: 7,
    blocs: [[6, 2], [6, 2], [6, 2], [5, 2]], cols: 2, vert: true,
    desc: "Lotissement approuvé, lots de 500 m². Touchez un lot disponible pour voir son prix et simuler un paiement échelonné."
  },
  "toumodi-gogahi": {
    nom: "Toumodi Gogahi", ville: "Toumodi", w: 20, d: 30, prix: 5000000, seed: 11,
    blocs: [[5, 2], [5, 2], [5, 2], [4, 2]], cols: 2, vert: true,
    desc: "Lotissement approuvé, lots de 600 m². Touchez un lot disponible pour voir son prix et simuler un paiement échelonné."
  }
};
const key = new URLSearchParams(location.search).get("p") in PROGS ? new URLSearchParams(location.search).get("p") : "elibou";
const P = PROGS[key];
document.title = `${P.nom} · plan 3D · OEB`;
document.getElementById("pname").textContent = P.nom;
document.getElementById("psub").textContent = `Plan 3D · lots de ${P.w * P.d} m²`;
document.getElementById("pdesc").textContent = P.desc;
document.getElementById("pback").href = `${SITE}programme-${key}.html`;

const COL = { dispo: "#2E9E5B", reserve: "#F0A838", vendu: "#A7A2AA" };
const LAB = { dispo: "Disponible", reserve: "Réservé", vendu: "Vendu" };

// ---------- scène ----------
const stage = document.getElementById("stage"), canvas = document.getElementById("c");
const renderer = makeRenderer(canvas);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#cfe2ee");
envMap(renderer, scene);
const camera = new THREE.PerspectiveCamera(42, 1, 1, 1500);
const root = new THREE.Group(); scene.add(root);

scene.add(new THREE.HemisphereLight("#f4f7ff", "#7d6a4e", 0.9));
const sun = new THREE.DirectionalLight("#fff3df", 2.6);
sun.position.set(-90, 160, 70); sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 10, far: 450 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.6;
scene.add(sun);

// ---------- plan ----------
const R = 12, RM = 16;                      // voies secondaires, voie principale
const rand = rng(P.seed);
const lots = [];
const blocW = b => b[0] * P.w, blocD = b => b[1] * P.d;
const colW = Math.max(...P.blocs.map(blocW));
const rows = Math.ceil(P.blocs.length / P.cols);
const totalW = P.cols * colW + (P.cols - 1) * RM;
const totalD = rows * blocD(P.blocs[0]) + (rows - 1) * R;
const x0 = -totalW / 2, z0 = -totalD / 2;

// terrain environnant
const gT = tex.grass(); gT.repeat.set(60, 60);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), std("#ffffff", { map: gT, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; ground.receiveShadow = true; root.add(ground);

// voirie (latérite compactée + voie principale bitumée)
const sT = tex.soil(); sT.repeat.set(30, 30);
const voirie = new THREE.Mesh(new THREE.PlaneGeometry(totalW + 2 * R, totalD + 2 * R), std("#ffffff", { map: sT, color: "#d9b38c", roughness: 1 }));
voirie.rotation.x = -Math.PI / 2; voirie.position.y = 0.0; voirie.receiveShadow = true; root.add(voirie);
const aT = tex.asphalt(); aT.repeat.set(2, 60);
const main = new THREE.Mesh(new THREE.PlaneGeometry(RM - 4, totalD + 2 * R + 160), std("#ffffff", { map: aT, roughness: 0.9 }));
main.rotation.x = -Math.PI / 2; main.position.set(x0 + colW + RM / 2, 0.03, 40); main.receiveShadow = true; root.add(main);
// marquage central
for (let z = -totalD / 2 - R; z < totalD / 2 + 110; z += 9) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 4.5), std("#f3efe6", { roughness: 0.6 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x0 + colW + RM / 2, 0.05, z); root.add(m);
}

// lots
const lotMat = std("#ffffff", { map: (() => { const t = tex.soil(); t.repeat.set(2, 2); return t; })(), color: "#e6c9a6", roughness: 1 });
const herbe = std("#ffffff", { map: (() => { const t = tex.grass(); t.repeat.set(3, 3); return t; })(), roughness: 1 });
const borneMat = std("#f2efe8", { roughness: 0.7 }), borneTop = std("#E01020", { roughness: 0.5 });
const lotGroup = new THREE.Group(); root.add(lotGroup);
let num = 1;
const statusFor = () => { const r = rand(); return r < 0.52 ? "dispo" : r < 0.72 ? "reserve" : "vendu"; };

function labelTex(n) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 128; const g = c.getContext("2d");
  g.fillStyle = "rgba(255,255,255,.92)"; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#16141A"; g.font = "700 50px Sora, Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(n, 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const houseWall = std("#f1ece3", { roughness: 0.85 }), houseRoof = std("#9b4b33", { roughness: 0.8 }), houseRoof2 = std("#5d6670", { roughness: 0.6, metalness: 0.2 });
function maison(w, d) {
  const g = new THREE.Group();
  const H = 3.2;
  g.add(box(w, H, d, houseWall, 0, H / 2, 0));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 * 1.05, 2.4, 4, 1), rand() < .5 ? houseRoof : houseRoof2);
  roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.hypot(w, d) * 1.45, 1, d / Math.hypot(w, d) * 1.45);
  roof.position.y = H + 1.2; roof.castShadow = true; g.add(roof);
  // ouvertures
  const verre = std("#3b4652", { roughness: 0.2, metalness: 0.3 });
  for (const sx of [-w / 4, w / 4]) g.add(box(1.4, 1.3, 0.08, verre, sx, 1.7, d / 2 + 0.03, { cast: false }));
  g.add(box(1.1, 2.2, 0.08, std("#6b4a32"), 0, 1.1, d / 2 + 0.03, { cast: false }));
  // clôture basse
  return g;
}
const murMat = std("#e7e1d6", { roughness: 0.9 });

P.blocs.forEach((b, bi) => {
  const ci = bi % P.cols, ri = Math.floor(bi / P.cols);
  const bx = x0 + ci * (colW + RM) + (ci === 0 ? colW - blocW(b) : 0);   // calé contre la voie principale
  const bz = z0 + ri * (blocD(P.blocs[0]) + R);
  for (let j = 0; j < b[1]; j++) for (let i = 0; i < b[0]; i++) {
    const cx = bx + i * P.w + P.w / 2, cz = bz + j * P.d + P.d / 2;
    const corner = (i === 0 || i === b[0] - 1);
    const onMain = (ci === 0 && i === b[0] - 1) || (ci === 1 && i === 0);
    const st = statusFor();
    const g = new THREE.Group(); g.position.set(cx, 0, cz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(P.w - 0.6, 0.3, P.d - 0.6), st === "vendu" ? herbe : lotMat);
    base.position.y = 0.15; base.receiveShadow = true; g.add(base);
    // voile de statut + liseré
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(P.w - 1.4, P.d - 1.4), new THREE.MeshBasicMaterial({ color: COL[st], transparent: true, opacity: st === "vendu" ? 0.18 : 0.34, depthWrite: false }));
    veil.rotation.x = -Math.PI / 2; veil.position.y = 0.32; g.add(veil);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(P.w - 1.0, P.d - 1.0)), new THREE.LineBasicMaterial({ color: COL[st] }));
    edge.rotation.x = -Math.PI / 2; edge.position.y = 0.34; g.add(edge);
    // bornes aux 4 coins
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const bo = box(0.35, 0.7, 0.35, borneMat, sx * (P.w / 2 - 0.5), 0.5, sz * (P.d / 2 - 0.5), { cast: true });
      const tp = box(0.36, 0.08, 0.36, borneTop, sx * (P.w / 2 - 0.5), 0.86, sz * (P.d / 2 - 0.5), { cast: false });
      g.add(bo, tp);
    }
    // quelques maisons sur les lots vendus, clôture sur les réservés
    if (st === "vendu" && rand() < 0.6) {
      const h = maison(9 + rand() * 3, 8 + rand() * 2); h.position.set((rand() - .5) * 3, 0.3, (j === 0 ? -1 : 1) * -2); h.rotation.y = j === 0 ? Math.PI : 0; g.add(h);
      const wall = new THREE.Group();
      for (const [w, d, x, z] of [[P.w - 1, .2, 0, -(P.d / 2 - .6)], [P.w - 1, .2, 0, P.d / 2 - .6], [.2, P.d - 1, -(P.w / 2 - .6), 0], [.2, P.d - 1, P.w / 2 - .6, 0]]) wall.add(box(w, 1.6, d, murMat, x, 1.1, z));
      g.add(wall);
    } else if (rand() < 0.35) {
      const t = tree(rand, 0.9 + rand() * 0.4); t.position.set((rand() - .5) * (P.w - 6), 0.3, (rand() - .5) * (P.d - 8)); g.add(t);
    }
    // numéro
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: labelTex(num), transparent: true, depthWrite: false }));
    lab.rotation.x = -Math.PI / 2; lab.position.y = 0.4; lab.renderOrder = 3; g.add(lab);
    const prix = Math.round(P.prix * (corner ? 1.1 : 1) * (onMain ? 1.05 : 1) / 50000) * 50000;
    const pos = onMain && corner ? "Angle, voie principale" : onMain ? "Voie principale" : corner ? "Angle de rue" : "Voie de desserte";
    const L = { n: num, st, prix, pos, g, base, veil, edge };
    g.userData.lot = L; lots.push(L); lotGroup.add(g); num++;
  }
});

// espace vert + entrée
const vertX = x0 - 30, vert = new THREE.Group();
for (let k = 0; k < 26; k++) { const t = tree(rand, 1 + rand() * .6, rand() < .25 ? "palmier" : "rond"); t.position.set(x0 - 18 - rand() * 60, 0, z0 + rand() * totalD); vert.add(t); }
for (let k = 0; k < 30; k++) { const t = tree(rand, 1 + rand() * .6, rand() < .3 ? "palmier" : "rond"); const a = rand() * Math.PI * 2, r = Math.max(totalW, totalD) / 2 + 40 + rand() * 80; t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - 20); if (Math.abs(t.position.x - (x0 + colW + RM / 2)) > 14) vert.add(t); }
root.add(vert);
// panneau d'entrée
const entree = new THREE.Group();
const pc = document.createElement("canvas"); pc.width = 512; pc.height = 256; const pg = pc.getContext("2d");
pg.fillStyle = "#ffffff"; pg.fillRect(0, 0, 512, 256); pg.fillStyle = "#E01020"; pg.fillRect(0, 0, 512, 18); pg.fillStyle = "#F0A838"; pg.fillRect(0, 238, 512, 18);
pg.fillStyle = "#E01020"; pg.font = "800 92px Sora, Inter, sans-serif"; pg.textAlign = "center"; pg.fillText("OEB", 256, 120);
pg.fillStyle = "#16141A"; pg.font = "600 34px Inter, sans-serif"; pg.fillText(P.nom, 256, 182);
const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
const panneau = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 0.25), [std("#ddd"), std("#ddd"), std("#ddd"), std("#ddd"), std("#fff", { map: pt, roughness: 0.6 }), std("#ddd")]);
panneau.position.y = 4.4; panneau.castShadow = true; entree.add(panneau);
entree.add(box(0.3, 2.6, 0.3, std("#55585c", { metalness: .5, roughness: .4 }), -3.2, 1.3, 0), box(0.3, 2.6, 0.3, std("#55585c", { metalness: .5, roughness: .4 }), 3.2, 1.3, 0));
entree.position.set(x0 + colW + RM + 8, 0, z0 + totalD + R + 6); entree.rotation.y = 0; root.add(entree);

// arbres réalistes (modèle) le long de la voie principale
const arbres = loadModel("models/arbre.glb").then(base => {
  const bb = new THREE.Box3().setFromObject(base), h = bb.max.y - bb.min.y; const s = 9 / h;
  for (let z = z0 - 4; z < z0 + totalD + 60; z += 26) for (const side of [-1, 1]) {
    if (z > z0 + totalD + R - 2 && side === 1) continue;
    const t = base.clone(true); t.scale.setScalar(s * (0.85 + rand() * .3)); t.rotation.y = rand() * 6.28;
    t.position.set(x0 + colW + RM / 2 + side * (RM / 2 - 0.6), 0, z + (side === 1 ? 13 : 0));
    if (z > z0 + totalD + R) t.position.x += side * 3;
    root.add(t);
  }
}).catch(() => {});

// ---------- compteurs ----------
const count = s => lots.filter(l => l.st === s).length;
for (const s of ["dispo", "reserve", "vendu"]) document.getElementById("n-" + s).textContent = count(s);

// ---------- caméra ----------
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.screenSpacePanning = false;
controls.maxPolarAngle = Math.PI * 0.42; controls.minDistance = 30; controls.maxDistance = 420;
const span = Math.max(totalW, totalD);
scene.fog = new THREE.Fog("#cfe2ee", span * 2.6, span * 6);
controls.maxDistance = span * 2.4;
const vue = () => {
  const portrait = camera.aspect < 0.9;
  const d = span * (portrait ? 1.55 : 0.95);
  return { p: new THREE.Vector3(span * 0.32, d * 0.78, d * 0.72), t: new THREE.Vector3(0, 0, portrait ? 4 : 0) };
};
fit(renderer, camera, stage);
{ const v = vue(); camera.position.copy(v.p); controls.target.copy(v.t); controls.update(); }
function fly(p, t, dur = 900) {
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  tween(dur, e => { camera.position.lerpVectors(p0, p, e); controls.target.lerpVectors(t0, t, e); });
}

// ---------- sélection ----------
let sel = null, filtre = new Set(["dispo", "reserve", "vendu"]);
const fiche = document.getElementById("lot"), empty = document.getElementById("empty");
const ring = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(P.w - 0.2, 1.2, P.d - 0.2)), new THREE.LineBasicMaterial({ color: "#E01020" }));
ring.visible = false; root.add(ring);
const ringFill = new THREE.Mesh(new THREE.PlaneGeometry(P.w - 0.8, P.d - 0.8), new THREE.MeshBasicMaterial({ color: "#E01020", transparent: true, opacity: 0.22, depthWrite: false }));
ringFill.rotation.x = -Math.PI / 2; ringFill.visible = false; root.add(ringFill);

function select(L, move = true) {
  sel = L;
  if (!L) { fiche.classList.remove("on"); empty.style.display = ""; ring.visible = ringFill.visible = false; return; }
  ring.visible = ringFill.visible = true;
  ring.position.set(L.g.position.x, 0.75, L.g.position.z); ringFill.position.set(L.g.position.x, 0.42, L.g.position.z);
  document.getElementById("l-n").textContent = `Lot n° ${L.n}`;
  const stE = document.getElementById("l-st"); stE.textContent = LAB[L.st]; stE.style.background = COL[L.st]; stE.style.color = L.st === "reserve" ? "#16141A" : "#fff";
  document.getElementById("l-s").textContent = `${P.w * P.d} m²`;
  document.getElementById("l-p").textContent = L.st === "vendu" ? "—" : FCFA(L.prix);
  document.getElementById("l-pos").textContent = L.pos;
  const ech = document.getElementById("b-ech");
  ech.disabled = L.st !== "dispo"; ech.style.opacity = L.st === "dispo" ? 1 : .45;
  ech.title = L.st === "dispo" ? "" : "Ce lot n'est plus disponible";
  fiche.classList.add("on"); empty.style.display = "none";
  if (move) {
    const portrait = camera.aspect < 0.9, t = new THREE.Vector3(L.g.position.x, 0, L.g.position.z + (portrait ? 6 : 0));
    const dir = camera.position.clone().sub(controls.target).normalize();
    fly(t.clone().add(dir.multiplyScalar(portrait ? 120 : 95)), t);
  }
}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
canvas.addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener("pointerup", e => {
  if (!down) return; const m = Math.hypot(e.clientX - down.x, e.clientY - down.y); const dt = performance.now() - down.t; down = null;
  if (m > 8 || dt > 500) return;
  const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(lots.filter(l => l.g.visible).map(l => l.base))[0];
  document.getElementById("hint").classList.add("off");
  select(hit ? hit.object.parent.userData.lot : null);
});
// légende = filtres
document.querySelectorAll("#legend button").forEach(b => b.addEventListener("click", () => {
  const s = b.dataset.s; if (filtre.has(s) && filtre.size > 1) filtre.delete(s); else filtre.add(s);
  document.querySelectorAll("#legend button").forEach(x => x.classList.toggle("off", !filtre.has(x.dataset.s)));
  lots.forEach(l => { const on = filtre.has(l.st); l.veil.material.opacity = on ? (l.st === "vendu" ? 0.18 : 0.34) : 0; l.edge.visible = on; });
  if (sel && !filtre.has(sel.st)) select(null);
}));

// ---------- paiement échelonné ----------
const modal = document.getElementById("modal"); let mois = 12;
function calc() {
  if (!sel) return;
  const apport = Math.round(sel.prix * 0.3 / 5000) * 5000, reste = sel.prix - apport;
  document.getElementById("m-sub").textContent = `Lot n° ${sel.n} · ${P.w * P.d} m² · ${P.nom}`;
  document.getElementById("m-p").textContent = FCFA(sel.prix);
  document.getElementById("m-a").textContent = FCFA(apport);
  document.getElementById("m-m").textContent = `${FCFA(Math.ceil(reste / mois / 1000) * 1000)} × ${mois}`;
}
document.getElementById("b-ech").addEventListener("click", () => { if (!sel || sel.st !== "dispo") return; calc(); modal.classList.add("on"); });
document.querySelectorAll("#seg button").forEach(b => b.addEventListener("click", () => { mois = +b.dataset.m; document.querySelectorAll("#seg button").forEach(x => x.classList.toggle("on", x === b)); calc(); }));
const close = () => modal.classList.remove("on");
document.getElementById("m-x").addEventListener("click", close); document.getElementById("m-close").addEventListener("click", close);
modal.addEventListener("click", e => { if (e.target === modal) close(); });
addEventListener("keydown", e => { if (e.key === "Escape") close(); });

// ---------- boucle ----------
function loop() { fit(renderer, camera, stage); controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); }
requestAnimationFrame(loop);

// accès pour les captures et l'export
const premierDispo = () => lots.find(l => l.st === "dispo" && l.pos.includes("Voie principale")) || lots.find(l => l.st === "dispo");
window.__goto = v => {
  close();
  if (v === "vue") { select(null); const w = vue(); fly(w.p, w.t, 10); }
  else if (v === "lot") select(premierDispo());
  else if (v === "echeancier") { select(premierDispo()); calc(); modal.classList.add("on"); }
};
exposeExport(root);
Promise.race([arbres, new Promise(r => setTimeout(r, 8000))]).then(() => {
  document.getElementById("load").classList.add("off");
  window.__pret = true;
});
