// OEB · Les Résidences Salomon : deux immeubles R+3 en 3D (rotation, jour/nuit, étage > appartement > plan et statut).
// Statuts, surfaces et prix : démonstration. Plan : plan type publié par OEB.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { makeRenderer, envMap, fit, tex, std, box, tree, rng, loadModel, tween, exposeExport, FCFA, isMobile } from "./common.js";

const COL = { dispo: "#2E9E5B", reserve: "#F0A838", vendu: "#A7A2AA" };
const LAB = { dispo: "Disponible", reserve: "Réservé", vendu: "Vendu" };
const NIV = ["Rez-de-chaussée", "1er étage", "2e étage", "3e étage"];
const H = 3.1, W = 36, D = 13, NF = 4, PER = 8;        // hauteur d'étage, emprise d'un immeuble, niveaux, appartements par niveau
const BX = { A: -22, B: 22 };

// ---------- scène ----------
const stage = document.getElementById("stage"), canvas = document.getElementById("c");
const renderer = makeRenderer(canvas);
const scene = new THREE.Scene();
envMap(renderer, scene);
const envTex = scene.environment;
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 1200);
const root = new THREE.Group(); scene.add(root);
const hemi = new THREE.HemisphereLight("#f4f7ff", "#7d6a4e", 0.85); scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff3df", 2.7);
sun.position.set(-60, 90, 55); sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 260 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.4; scene.add(sun);

const rand = rng(23);

// ---------- textures de façade ----------
function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const bay = 1024 / PER * 2;                // une façade longue porte 4 appartements (PER/2)
function facade(lit) {
  return canvasTex(1024, 96, (g, w, h) => {
    g.fillStyle = lit ? "#000" : "#efe9df"; g.fillRect(0, 0, w, h);
    if (!lit) { g.fillStyle = "#d9d0c3"; g.fillRect(0, h - 9, w, 9); for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(120,100,80,${Math.random() * .05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }
    for (let a = 0; a < PER / 2; a++) {
      const x0 = a * bay;
      // porte-fenêtre du balcon + fenêtre de chambre
      const wins = [[x0 + bay * 0.12, bay * 0.30, 14, h - 24], [x0 + bay * 0.58, bay * 0.22, 26, 38], [x0 + bay * 0.84, bay * 0.08, 30, 22]];
      for (const [x, ww, y, hh] of wins) {
        if (lit) { const on = Math.random() < 0.62; g.fillStyle = on ? (Math.random() < .5 ? "#ffcf86" : "#ffe2ae") : "#0a0a12"; g.fillRect(x + 2, y + 2, ww - 4, hh - 4); }
        else { g.fillStyle = "#cfc6b8"; g.fillRect(x - 2, y - 2, ww + 4, hh + 4); g.fillStyle = "#33414c"; g.fillRect(x + 2, y + 2, ww - 4, hh - 4); g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(x + 4, y + 4, (ww - 8) * .45, hh - 8); g.fillStyle = "#cfc6b8"; g.fillRect(x + ww / 2 - 1, y, 2, hh); }
      }
      if (!lit && a > 0) { g.fillStyle = "#e2dacd"; g.fillRect(x0 - 3, 0, 6, h - 9); }
    }
  });
}
const pignon = canvasTex(256, 96, (g, w, h) => { g.fillStyle = "#e8e1d5"; g.fillRect(0, 0, w, h); g.fillStyle = "#d9d0c3"; g.fillRect(0, h - 9, w, 9); g.fillStyle = "#B80C1A"; g.fillRect(w * .44, 0, w * .12, h); });
const facTex = [facade(false), facade(false)], litTex = [facade(true), facade(true), facade(true)];
const pignonMat = std("#ffffff", { map: pignon, roughness: 0.9 });
const slabMat = std("#e4ddd1", { roughness: 0.85 }), roofMat = std("#b9b2a7", { roughness: 0.95 });
const railTex = tex.railing(30); railTex.wrapS = THREE.RepeatWrapping;
const railMat = new THREE.MeshStandardMaterial({ map: railTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, color: "#2c2c2e", roughness: 0.5, metalness: 0.4 });
const glassRail = new THREE.MeshPhysicalMaterial({ color: "#cfe3ea", transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0, side: THREE.DoubleSide });
const facMats = [];

// ---------- données des appartements (démo) ----------
const apts = [];
for (const b of ["A", "B"]) for (let f = 0; f < NF; f++) for (let k = 0; k < PER; k++) {
  const r = rand(); const st = r < 0.48 ? "dispo" : r < 0.70 ? "reserve" : "vendu";
  const surf = 74 + Math.round(rand() * 10);
  const prix = Math.round((35000000 + f * 1000000 + (k % 4 === 0 || k % 4 === 3 ? 1500000 : 0)) / 100000) * 100000;
  apts.push({ b, f, k, n: `${b}-${f}${String(k + 1).padStart(2, "0")}`, st, surf, prix, face: k < 4 ? "Façade jardin" : "Façade rue" });
}
for (const s of ["dispo", "reserve", "vendu"]) document.getElementById("n-" + s).textContent = apts.filter(a => a.st === s).length;

// ---------- immeubles ----------
const floors = {};       // `${b}${f}` -> { solid, open, y }
const pickSolid = [], pickOpen = [];
function aptCell(k) {     // centre (x,z) et taille d'un appartement dans l'immeuble
  const row = k < 4 ? 1 : -1, i = k % 4, cw = W / 4, cd = (D - 1.6) / 2;
  return { x: -W / 2 + cw * i + cw / 2, z: row * (0.8 + cd / 2), w: cw, d: cd, row };
}
function labelTex(txt) {
  return canvasTex(256, 128, (g, w, h) => { g.fillStyle = "rgba(255,255,255,.94)"; g.beginPath(); g.roundRect(14, 22, w - 28, h - 44, 30); g.fill(); g.fillStyle = "#16141A"; g.font = "700 52px Sora, Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, w / 2, h / 2 + 3); });
}
const tileTex = tex.tiles("#ece6dc", "#d5ccbf", 6); tileTex.repeat.set(1.5, 1.5);
const cloison = std("#f3efe8", { roughness: 0.9 });

for (const b of ["A", "B"]) {
  const g = new THREE.Group(); g.position.x = BX[b]; root.add(g);
  for (let f = 0; f < NF; f++) {
    const y = f * H;
    // --- état fermé : volume de l'étage avec façades
    const solid = new THREE.Group(); solid.position.y = y;
    const fm = [0, 1].map(s => { const m = std("#ffffff", { map: facTex[(f + s) % 2], emissiveMap: litTex[(f * 2 + s) % 3], emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.85 }); facMats.push(m); return m; });
    const vol = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [pignonMat, pignonMat, slabMat, slabMat, fm[0], fm[1]]);
    vol.position.y = H / 2; vol.castShadow = vol.receiveShadow = true; vol.userData.pick = { b, f }; solid.add(vol); pickSolid.push(vol);
    // balcons (un par appartement, côté jardin et côté rue)
    for (let k = 0; k < PER; k++) {
      const c = aptCell(k), z = c.row * (D / 2 + 0.75), bx = c.x - c.w * 0.26;
      solid.add(box(3.6, 0.18, 1.5, slabMat, bx, 0.09 + (f === 0 ? 0.35 : 0), z));
      const rail = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.05), f % 2 ? glassRail : railMat);
      rail.position.set(bx, 0.7 + (f === 0 ? 0.35 : 0), c.row * (D / 2 + 1.5)); solid.add(rail);
      for (const sx of [-1, 1]) { const sr = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.05), f % 2 ? glassRail : railMat); sr.rotation.y = Math.PI / 2; sr.position.set(bx + sx * 1.8, 0.7 + (f === 0 ? 0.35 : 0), c.row * (D / 2 + 0.75)); solid.add(sr); }
    }
    g.add(solid);
    // --- état ouvert : dalle, cloisons basses, appartements colorés
    const open = new THREE.Group(); open.position.y = y; open.visible = false;
    open.add(box(W + 0.3, 0.3, D + 0.3, slabMat, 0, 0.15, 0));
    const couloir = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, 1.4), std("#d8d1c6", { roughness: 0.9 }));
    couloir.rotation.x = -Math.PI / 2; couloir.position.y = 0.31; open.add(couloir);
    for (let k = 0; k < PER; k++) {
      const a = apts.find(x => x.b === b && x.f === f && x.k === k), c = aptCell(k);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(c.w - 0.35, c.d - 0.35), std("#ffffff", { map: tileTex, roughness: 0.6 }));
      floor.rotation.x = -Math.PI / 2; floor.position.set(c.x, 0.31, c.z); floor.receiveShadow = true;
      floor.userData.apt = a; open.add(floor); pickOpen.push(floor);
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(c.w - 0.5, c.d - 0.5), new THREE.MeshBasicMaterial({ color: COL[a.st], transparent: true, opacity: 0.42, depthWrite: false }));
      veil.rotation.x = -Math.PI / 2; veil.position.set(c.x, 0.33, c.z); veil.renderOrder = 2; open.add(veil);
      // murs bas autour + cloisons intérieures (séjour / chambres)
      for (const [w, d, x, z] of [[c.w, .18, 0, c.d / 2], [c.w, .18, 0, -c.d / 2], [.18, c.d, -c.w / 2, 0], [.18, c.d, c.w / 2, 0], [.12, c.d * .55, c.w * 0.08, -c.row * c.d * .22], [c.w * .42, .12, c.w * .29, 0]])
        open.add(box(w, 1.1, d, cloison, c.x + x, 0.85, c.z + z, { cast: false }));
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshBasicMaterial({ map: labelTex(a.n.slice(2)), transparent: true, depthWrite: false }));
      lab.rotation.x = -Math.PI / 2; lab.position.set(c.x - c.w * 0.18, 1.5, c.z); lab.renderOrder = 4; open.add(lab);
      a.veil = veil; a.cell = c; a.group = g;
    }
    g.add(open);
    floors[b + f] = { solid, open, y };
  }
  // toit : acrotère + édicule d'escalier
  const roof = new THREE.Group(); roof.position.y = NF * H;
  roof.add(box(W + 0.4, 0.25, D + 0.4, roofMat, 0, 0.12, 0));
  for (const [w, d, x, z] of [[W + 0.4, .3, 0, D / 2 + .05], [W + 0.4, .3, 0, -D / 2 - .05], [.3, D + .4, W / 2 + .05, 0], [.3, D + .4, -W / 2 - .05, 0]]) roof.add(box(w, 1.0, d, slabMat, x, 0.6, z));
  roof.add(box(5, 2.6, 4, slabMat, -W / 4, 1.3, 0), box(5, 2.6, 4, slabMat, W / 4, 1.3, 0));
  const nom = canvasTex(512, 128, (c, w, h) => { c.fillStyle = "#ffffff"; c.fillRect(0, 0, w, h); c.fillStyle = "#E01020"; c.font = "800 64px Sora, Inter, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`IMMEUBLE ${b}`, w / 2, h / 2 + 4); });
  const enseigne = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), std("#ffffff", { map: nom, roughness: 0.6, emissive: "#ffffff", emissiveMap: nom, emissiveIntensity: 0 }));
  enseigne.position.set(0, 1.0, D / 2 + 0.25); facMats.push(enseigne.material); roof.add(enseigne);
  g.add(roof); floors[b + "roof"] = roof;
  // hall d'entrée (auvent rouge OEB)
  g.add(box(6, 0.25, 2.6, std("#E01020", { roughness: 0.6 }), 0, H - 0.4, D / 2 + 1.4));
}

// ---------- abords ----------
const gT = tex.grass(); gT.repeat.set(50, 50);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), std("#ffffff", { map: gT, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; root.add(ground);
const pav = std("#ffffff", { map: (() => { const t = tex.tiles("#cfc8bd", "#b5ad9f", 4); t.repeat.set(20, 4); return t; })(), roughness: 0.9 });
const cour = new THREE.Mesh(new THREE.PlaneGeometry(100, 16), pav); cour.rotation.x = -Math.PI / 2; cour.position.set(0, 0.01, D / 2 + 9); cour.receiveShadow = true; root.add(cour);
const aT = tex.asphalt(); aT.repeat.set(30, 2);
const route = new THREE.Mesh(new THREE.PlaneGeometry(240, 10), std("#ffffff", { map: aT, roughness: 0.9 })); route.rotation.x = -Math.PI / 2; route.position.set(0, 0.02, D / 2 + 23); route.receiveShadow = true; root.add(route);
// places de parking
for (let x = -46; x <= 46; x += 3.2) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5), std("#f4f1ea")); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.03, D / 2 + 12.5); root.add(l); }
// voitures simples (volumes discrets)
const carCols = ["#e9e9ea", "#2b2d33", "#8a8f96", "#7a1d22", "#e9e9ea", "#3c4a5c"];
for (let i = 0; i < 9; i++) {
  const x = -44.4 + Math.floor(rand() * 29) * 3.2; const c = new THREE.Group(); const m = std(carCols[i % 6], { roughness: 0.35, metalness: 0.5 });
  c.add(box(1.8, 0.7, 4.3, m, 0, 0.55, 0, { r: 0.2 }), box(1.6, 0.55, 2.2, std("#1d2329", { roughness: 0.2, metalness: 0.4 }), 0, 1.15, -0.2, { r: 0.18 }));
  c.position.set(x, 0, D / 2 + 12.5); root.add(c);
}
// lampadaires
const lamps = [];
for (const x of [-44, -26, -8, 8, 26, 44]) {
  const l = new THREE.Group(); l.add(box(0.15, 5, 0.15, std("#3a3d42", { metalness: .6, roughness: .4 }), 0, 2.5, 0));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), std("#fff8e8", { emissive: "#ffcf86", emissiveIntensity: 0 }));
  head.position.y = 5.1; l.add(head); lamps.push(head.material);
  l.position.set(x, 0, D / 2 + 17.5); root.add(l);
}
const nightLights = [];
for (const x of [-22, 22]) { const p = new THREE.PointLight("#ffc77a", 0, 40, 1.6); p.position.set(x, 4, D / 2 + 8); scene.add(p); nightLights.push(p); }
// végétation
for (let k = 0; k < 28; k++) {
  const t = tree(rand, 1 + rand() * .7, rand() < .4 ? "palmier" : "rond");
  const side = rand() < .5 ? -1 : 1; t.position.set((rand() - .5) * 120, 0, side < 0 ? -(D / 2 + 6 + rand() * 30) : D / 2 + 30 + rand() * 25);
  root.add(t);
}
const arbres = loadModel("models/arbre.glb").then(base => {
  const bb = new THREE.Box3().setFromObject(base), s = 8 / (bb.max.y - bb.min.y);
  for (const x of [-40, -4, 4, 40, -46, 46]) { const t = base.clone(true); t.scale.setScalar(s * (0.9 + rand() * .3)); t.rotation.y = rand() * 6; t.position.set(x, 0, x % 2 ? D / 2 + 4 : -(D / 2 + 5)); root.add(t); }
}).catch(() => {});

// ---------- jour / nuit ----------
let nuit = false;
const skyDay = new THREE.Color("#cfe3f1"), skyNight = new THREE.Color("#0f1828");
function setNuit(v) {
  nuit = v;
  scene.background = v ? skyNight : skyDay;
  scene.fog = new THREE.Fog(v ? "#0f1828" : "#cfe3f1", 160, 520);
  scene.environment = v ? null : envTex;
  hemi.intensity = v ? 0.22 : 0.85; hemi.color.set(v ? "#7d8db5" : "#f4f7ff");
  sun.intensity = v ? 0.35 : 2.7; sun.color.set(v ? "#9fb2e0" : "#fff3df");
  facMats.forEach(m => m.emissiveIntensity = v ? 1.15 : 0);
  lamps.forEach(m => m.emissiveIntensity = v ? 3 : 0);
  nightLights.forEach(l => l.intensity = v ? 60 : 0);
  renderer.toneMappingExposure = v ? 1.25 : 1.0;
  const b = document.getElementById("b-nuit"); b.classList.toggle("night", v);
  document.getElementById("t-nuit").textContent = v ? "Jour" : "Nuit";
  b.setAttribute("aria-label", v ? "Passer en vue de jour" : "Passer en vue de nuit");
}
setNuit(false);
document.getElementById("b-nuit").addEventListener("click", () => setNuit(!nuit));

// ---------- caméra ----------
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
controls.maxPolarAngle = Math.PI * 0.47; controls.minDistance = 18; controls.maxDistance = 200;
fit(renderer, camera, stage);
const portrait = () => camera.aspect < 0.9;
function vueGlobale() { const d = portrait() ? 150 : 95; return { p: new THREE.Vector3(d * 0.55, d * 0.42, d * 0.78), t: new THREE.Vector3(0, 5, 0) }; }
{ const v = vueGlobale(); camera.position.copy(v.p); controls.target.copy(v.t); controls.update(); }
function fly(p, t, dur = 1000) { const p0 = camera.position.clone(), t0 = controls.target.clone(); tween(dur, e => { camera.position.lerpVectors(p0, p, e); controls.target.lerpVectors(t0, t, e); }); }

// ---------- étages et appartements ----------
let bat = "A", etage = null, sel = null;
const fiche = document.getElementById("apt"), empty = document.getElementById("empty");
const ring = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1.6, 1)), new THREE.LineBasicMaterial({ color: "#E01020" }));
ring.visible = false; root.add(ring);
function showBuilding(b) {
  bat = b; document.querySelectorAll("#bat button").forEach(x => x.classList.toggle("on", x.dataset.b === b));
}
function resetFloors() {
  for (const b of ["A", "B"]) { for (let f = 0; f < NF; f++) { floors[b + f].solid.visible = true; floors[b + f].open.visible = false; } floors[b + "roof"].visible = true; }
}
function selectFloor(b, f, move = true) {
  showBuilding(b); etage = f; selectApt(null);
  resetFloors();
  for (let k = f; k < NF; k++) floors[b + k].solid.visible = false;
  floors[b + "roof"].visible = false;
  floors[b + f].open.visible = true;
  document.querySelectorAll("#floors button").forEach(x => x.classList.toggle("on", +x.dataset.f === f));
  document.getElementById("b-all").classList.add("on");
  empty.textContent = `${NIV[f]} de l'immeuble ${b} : touchez un appartement.`;
  document.getElementById("hint").textContent = "Touchez un appartement pour voir son plan";
  if (move) { const y = f * H, d = portrait() ? 62 : 40; fly(new THREE.Vector3(BX[b] + d * 0.35, y + d * 0.95, d * 0.62), new THREE.Vector3(BX[b], y, portrait() ? 2 : 0)); }
}
function toutVoir() {
  etage = null; selectApt(null); resetFloors();
  document.querySelectorAll("#floors button").forEach(x => x.classList.remove("on"));
  document.getElementById("b-all").classList.remove("on");
  empty.textContent = "Touchez un étage sur l'immeuble ou choisissez-le ci-dessus.";
  document.getElementById("hint").textContent = "Faites pivoter l'immeuble · touchez un étage";
  const v = vueGlobale(); fly(v.p, v.t);
}
function selectApt(a) {
  sel = a;
  apts.forEach(x => x.veil && (x.veil.material.opacity = a && x !== a && x.b === a.b && x.f === a.f ? 0.22 : 0.42));
  if (!a) { fiche.classList.remove("on"); empty.style.display = ""; ring.visible = false; return; }
  ring.visible = true; ring.scale.set(a.cell.w - 0.1, 1, a.cell.d - 0.1);
  ring.position.set(BX[a.b] + a.cell.x, a.f * H + 1.1, a.cell.z);
  document.getElementById("a-n").textContent = `Appartement ${a.n}`;
  const s = document.getElementById("a-st"); s.textContent = LAB[a.st]; s.style.background = COL[a.st]; s.style.color = a.st === "reserve" ? "#16141A" : "#fff";
  document.getElementById("a-lv").textContent = `${NIV[a.f]} · ${a.face}`;
  document.getElementById("a-s").textContent = `${a.surf} m²`;
  document.getElementById("a-p").textContent = a.st === "vendu" ? "—" : FCFA(a.prix);
  fiche.classList.add("on"); empty.style.display = "none";
}
document.querySelectorAll("#floors button").forEach(x => x.addEventListener("click", () => selectFloor(bat, +x.dataset.f)));
document.querySelectorAll("#bat button").forEach(x => x.addEventListener("click", () => { if (etage !== null) selectFloor(x.dataset.b, etage); else { showBuilding(x.dataset.b); const d = portrait() ? 95 : 62; fly(new THREE.Vector3(BX[x.dataset.b] + d * .5, d * .45, d * .8), new THREE.Vector3(BX[x.dataset.b], 5, 0)); } }));
document.getElementById("b-all").addEventListener("click", toutVoir);

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
canvas.addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener("pointerup", e => {
  if (!down) return; const m = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
  if (m > 8 || dt > 500) return;
  const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const objs = [...pickOpen.filter(o => o.parent.visible), ...pickSolid.filter(o => o.parent.visible)];
  const hit = ray.intersectObjects(objs, false)[0];
  document.getElementById("hint").classList.add("off");
  if (!hit) return;
  if (hit.object.userData.apt) selectApt(hit.object.userData.apt);
  else { const { b, f } = hit.object.userData.pick; selectFloor(b, f); }
});

// ---------- plan ----------
const modal = document.getElementById("modal");
function openPlan() {
  if (!sel) return;
  document.getElementById("m-sub").textContent = `Appartement ${sel.n} · ${NIV[sel.f]} · immeuble ${sel.b} · ${LAB[sel.st]}`;
  document.getElementById("plan").innerHTML = '<img src="img/plan-salomon.jpg" alt="Plan type d\'un appartement des Résidences Salomon" style="width:100%;height:auto;display:block;border:1px solid var(--line);border-radius:12px">';
  modal.classList.add("on");
}
document.getElementById("b-plan").addEventListener("click", openPlan);
const close = () => modal.classList.remove("on");
document.getElementById("m-x").addEventListener("click", close);
modal.addEventListener("click", e => { if (e.target === modal) close(); });
addEventListener("keydown", e => { if (e.key === "Escape") close(); });

// ---------- boucle ----------
function loop() { fit(renderer, camera, stage); controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); }
requestAnimationFrame(loop);

// accès captures / export
const premier = () => apts.find(a => a.b === "A" && a.f === 2 && a.st === "dispo") || apts.find(a => a.st === "dispo");
window.__goto = v => {
  close();
  if (v === "jour") { setNuit(false); toutVoir(); }
  else if (v === "nuit") { setNuit(true); toutVoir(); }
  else if (v === "etage") { setNuit(false); selectFloor("A", 2); }
  else if (v === "appart") { setNuit(false); selectFloor("A", 2); selectApt(premier()); }
  else if (v === "plan") { setNuit(false); selectFloor("A", 2, false); selectApt(premier()); openPlan(); }
};
exposeExport(root);
Promise.race([arbres, new Promise(r => setTimeout(r, 8000))]).then(() => { document.getElementById("load").classList.add("off"); window.__pret = true; });
