import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// ---------------------------------------------------------------------------
// Bureau 3D d'agents IA — version « QG vivant » autonome (sans clé API).
// 18 agents, hologramme d'état, modes Jour / Nuit / Néon, stand-up,
// missions Éclair / Standard / Maximum, livrables relus et notés sur 100,
// caméra libre à 360° (glisser au doigt ou à la souris, bouton 360°,
// pince pour zoomer, vues par zone).
// Les réponses sont simulées localement : voir simulateResult() et le README
// pour brancher une vraie IA via server.mjs + .env (jamais de clé ici).
// ---------------------------------------------------------------------------

const DEFAULT_AGENTS = [
  { name: "Léa",   role: "Chef de projet",    color: "#ff6b5e", accessory: "etoile", lead: true },
  { name: "Hugo",  role: "Commercial",        color: "#2ec4b6", accessory: "telephone" },
  { name: "Mia",   role: "Marketing",         color: "#ffc53d", accessory: "beret" },
  { name: "Noah",  role: "Comptable",         color: "#8b7cf6", accessory: "lunettes" },
  { name: "Sofia", role: "Support client",    color: "#ef7aa8", accessory: "casque" },
  { name: "Jules", role: "Développeur",       color: "#4da3ff", accessory: "casque" },
  { name: "Inès",  role: "Rédactrice",        color: "#ff8a3d", accessory: "beret" },
  { name: "Karim", role: "Analyste data",     color: "#22b8cf", accessory: "lunettes" },
  { name: "Chloé", role: "Designer",          color: "#e5484d", accessory: "beret" },
  { name: "Adam",  role: "Juridique",         color: "#7bc950", accessory: "lunettes" },
  { name: "Lina",  role: "Organisation",      color: "#f2c94c", accessory: "etoile" },
  { name: "Théo",  role: "Veille et recherche", color: "#9b5de5", accessory: "casque" },
  { name: "Nadia", role: "Dev experte front-end", color: "#00c2a8", accessory: "casque" },
  { name: "Omar",  role: "Dev expert back-end",   color: "#4361ee", accessory: "lunettes" },
  { name: "Emma",  role: "Dev experte DevOps",    color: "#f72585", accessory: "casque" },
  { name: "Yanis", role: "Expert IA agents LLM",  color: "#7209b7", accessory: "etoile" },
  { name: "Sara",  role: "Experte IA data et ML", color: "#fb8500", accessory: "lunettes" },
  { name: "Milo",  role: "Expert IA prompt et éval", color: "#38b000", accessory: "beret" },
];
// 3 îlots de 6 bureaux : centre, créa & business (gauche), tech & IA (droite).
const SLOTS = [
  [-1.55, -6.2], [1.55, -6.2], [-1.55, -2.6], [1.55, -2.6], [-1.55, 1.0], [1.55, 1.0],
  [-12.05, -6.2], [-8.95, -6.2], [-12.05, -2.6], [-8.95, -2.6], [-12.05, 1.0], [-8.95, 1.0],
  [8.95, -6.2], [12.05, -6.2], [8.95, -2.6], [12.05, -2.6], [8.95, 1.0], [12.05, 1.0],
];
// Une place de détente par agent : [x, z, rotationY, pose].
const RELAX_SPOTS = [
  [-11.7, 6.1, 0, "sit"], [-10.3, 6.1, 0, "sit"], [-8.9, 6.1, 0, "sit"],
  [-13.2, 7.7, 0.7, "sit"], [-7.4, 7.7, -0.7, "sit"],
  [-1.9, 6.8, 0, "sit"], [0, 6.8, 0, "sit"], [1.9, 6.8, 0, "sit"],
  [-2.8, 4.9, 0.9, "stand"], [2.8, 4.9, -0.9, "stand"],
  [9.0, 7.9, 0, "sit"], [10.5, 7.9, 0, "sit"],
  [13.4, 5.4, 1.57, "sit"],
  [8.1, 5.0, 0, "stretch"], [9.7, 5.0, 0, "stretch"],
  [12.7, 7.9, Math.PI, "stand"],
  [5.3, 6.6, Math.PI / 2, "stand"], [6.5, 6.6, -Math.PI / 2, "stand"],
];
const SKIN = ["#f2c49b", "#c68863", "#8d5a3b", "#f7d7b5", "#a06a42", "#6e452a"];
const HAIR = ["#3a2a1e", "#17130f", "#6b4423", "#241a12", "#4a2f1d", "#0f0d0b"];

let agents = loadAgents();
let tasks = [];
let stats = JSON.parse(localStorage.getItem("bureau-stats") || "null") ||
  { projects: 0, tasksDone: 0, approvals: 0, rejections: 0 };
let mode = "jour"; // "jour" | "nuit" | "neon"
let selectedIndex = null;
let standupTimer = null;

function loadAgents() {
  try {
    const saved = JSON.parse(localStorage.getItem("bureau-agents") || "null");
    if (Array.isArray(saved) && saved.length === DEFAULT_AGENTS.length) {
      return saved.map((a, i) => ({ ...DEFAULT_AGENTS[i], ...a }));
    }
  } catch (e) { /* on repart de l'équipe par défaut */ }
  return structuredClone(DEFAULT_AGENTS);
}
function saveStats() { localStorage.setItem("bureau-stats", JSON.stringify(stats)); }
function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function toast(message) {
  const box = document.getElementById("toasts");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  box.appendChild(el);
  setTimeout(() => el.remove(), 5200);
}
function setHud(message) {
  document.getElementById("hud").textContent = message;
}

// ---------------------------------------------------------------------------
// Scène 3D
// ---------------------------------------------------------------------------
const container = document.getElementById("scene");
const labelsBox = document.getElementById("labels");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const hemi = new THREE.HemisphereLight(0xcfe6ff, 0xffe3c2, 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
sun.position.set(9, 14, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -22; sun.shadow.camera.right = 22;
sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22;
sun.shadow.camera.far = 40;
sun.shadow.bias = -0.0004;
scene.add(sun);
const neonMagenta = new THREE.PointLight(0xff2fb3, 0, 34, 1.7);
neonMagenta.position.set(-13, 6, 6);
scene.add(neonMagenta);
const neonCyan = new THREE.PointLight(0x22d3ee, 0, 34, 1.7);
neonCyan.position.set(13, 6, 2);
scene.add(neonCyan);

function mat(color, roughness = 0.8, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}
function box(w, h, d, color, x = 0, y = 0, z = 0, roughness = 0.8) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, roughness));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function rounded(w, h, d, color, x = 0, y = 0, z = 0, roughness = 0.8) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.06), mat(color, roughness));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function floorTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 384;
  const g = c.getContext("2d");
  g.fillStyle = "#d9b48a"; g.fillRect(0, 0, 512, 384);
  for (let row = 0; row < 8; row++) {
    g.fillStyle = row % 2 ? "#d2a97c" : "#e0bc92";
    g.fillRect(0, row * 48, 512, 48);
    g.fillStyle = "rgba(120,80,40,0.35)";
    g.fillRect(0, row * 48, 512, 2);
    g.fillRect((row * 173) % 512, row * 48, 2, 48);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function screenTexture(color) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 160;
  const g = c.getContext("2d");
  g.fillStyle = "#141126"; g.fillRect(0, 0, 256, 160);
  g.fillStyle = color; g.fillRect(0, 0, 256, 22);
  const palette = [color, "#9be7ff", "#f5f2ff", "#ffd479"];
  for (let i = 0; i < 9; i++) {
    let x = 14 + (i % 3) * 18;
    for (let s = 0; s < 3; s++) {
      const w = 26 + ((i * 37 + s * 53) % 60);
      g.fillStyle = palette[(i + s) % palette.length];
      g.fillRect(x, 40 + i * 13, w, 6);
      x += w + 10;
      if (x > 220) break;
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function textSprite(text, color, scale = 1) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 128;
  const g = c.getContext("2d");
  g.font = "800 58px system-ui, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.shadowColor = color; g.shadowBlur = 26;
  g.lineWidth = 12; g.strokeStyle = "rgba(23,19,43,0.72)";
  g.strokeText(text, 256, 64);
  g.fillStyle = color; g.fillText(text, 256, 64);
  g.shadowBlur = 8; g.fillStyle = "rgba(255,255,255,0.95)";
  g.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false,
  }));
  sprite.scale.set(4.4 * scale, 1.1 * scale, 1);
  return sprite;
}

const office = new THREE.Group();
scene.add(office);
const anim = { plants: [], backWalls: [], leftWalls: [], ledStrips: [] };
// Les murs deviennent fantômes quand la caméra passe derrière eux :
// c'est ce qui rend le tour complet à 360° vraiment utilisable.
function fadeable(mesh, bucket) {
  mesh.material.transparent = true;
  bucket.push(mesh);
  return mesh;
}

// Ciel : soleil + nuages le jour, étoiles + lune + aurore la nuit / en néon.
const sunBall = new THREE.Mesh(
  new THREE.SphereGeometry(1.3, 24, 18),
  new THREE.MeshStandardMaterial({ color: "#ffd94d", emissive: "#ffb020", emissiveIntensity: 1.1 }),
);
sunBall.position.set(18, 13.5, -26);
scene.add(sunBall);
const moon = new THREE.Mesh(
  new THREE.SphereGeometry(1.15, 24, 18),
  new THREE.MeshStandardMaterial({ color: "#f7ead0", emissive: "#e8d5a8", emissiveIntensity: 0.85 }),
);
moon.position.set(-18, 14, -26);
scene.add(moon);
const clouds = [];
for (let i = 0; i < 7; i++) {
  const cloud = new THREE.Group();
  for (let j = 0; j < 5; j++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.9 + ((i + j) % 3) * 0.35, 14, 10),
      new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, transparent: true, opacity: 0.92 }),
    );
    puff.position.set(j * 1.05 - 2.5, (j % 2) * 0.28, (j % 3) * 0.3);
    puff.scale.y = 0.55;
    cloud.add(puff);
  }
  cloud.position.set(-26 + i * 8.5, 8.6 + (i % 3) * 1.7, -21 - (i % 2) * 4);
  scene.add(cloud);
  clouds.push(cloud);
}
const starGeo = new THREE.BufferGeometry();
const starPts = [];
for (let i = 0; i < 260; i++) {
  starPts.push((Math.random() - 0.5) * 70, 6 + Math.random() * 26, -18 - Math.random() * 22);
}
starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPts, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
  size: 0.18, transparent: true, depthWrite: false, color: 0xdcd2ff,
}));
scene.add(stars);
// Aurore boréale au-dessus du jardin (nuit et néon), comme dans la vidéo.
const auroraCanvas = document.createElement("canvas");
auroraCanvas.width = 512; auroraCanvas.height = 128;
{
  const g = auroraCanvas.getContext("2d");
  for (let x = 0; x < 512; x += 4) {
    const wave = Math.sin(x * 0.02) * 18 + Math.sin(x * 0.007) * 26;
    const grad = g.createLinearGradient(0, 20 + wave, 0, 120);
    grad.addColorStop(0, "rgba(46,255,190,0)");
    grad.addColorStop(0.35, "rgba(46,255,190,0.45)");
    grad.addColorStop(0.7, "rgba(80,180,255,0.28)");
    grad.addColorStop(1, "rgba(80,180,255,0)");
    g.fillStyle = grad;
    g.fillRect(x, 0, 4, 128);
  }
}
const auroraTex = new THREE.CanvasTexture(auroraCanvas);
auroraTex.wrapS = THREE.RepeatWrapping;
const aurora = new THREE.Mesh(
  new THREE.PlaneGeometry(46, 13),
  new THREE.MeshBasicMaterial({
    map: auroraTex, transparent: true, opacity: 0.7,
    depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }),
);
aurora.position.set(11, 17, -34);
aurora.rotation.x = 0.22;
scene.add(aurora);

// Plateau + sol + murs bas (fond et gauche, fantômes à 360°)
const plateau = rounded(34.8, 0.9, 20.8, "#7a6cc9", 0, -0.55, 0, 0.85);
office.add(plateau);
const floor = new THREE.Mesh(
  new THREE.BoxGeometry(34, 0.18, 20),
  new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.8 }),
);
floor.position.y = -0.09;
floor.receiveShadow = true;
office.add(floor);
const wallMeshes = [];
function wallBox(w, h, d, x, y, z, bucket) {
  const m = fadeable(box(w, h, d, "#f3ead9", x, y, z, 0.9), bucket);
  wallMeshes.push(m);
  office.add(m);
  return m;
}
wallBox(34, 3.6, 0.32, 0, 1.8, -9.84, anim.backWalls);
wallBox(0.32, 3.6, 20, -16.84, 1.8, 0, anim.leftWalls);
office.add(fadeable(box(34, 0.22, 0.44, "#ffb020", 0, 3.68, -9.84, 0.6), anim.backWalls));
office.add(fadeable(box(0.44, 0.22, 20, "#ffb020", -16.84, 3.68, 0, 0.6), anim.leftWalls));
const windowGlasses = [];
for (const wx of [-14.4, -9.6, -4.8, 0, 4.8, 9.6, 14.4]) {
  office.add(fadeable(box(3.6, 2.2, 0.1, "#241d45", wx, 2.15, -9.65, 0.5), anim.backWalls));
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(3.36, 1.96),
    new THREE.MeshStandardMaterial({
      color: "#aee2ff", emissive: "#7cc4f5", emissiveIntensity: 0.7, roughness: 0.2,
    }),
  );
  glass.position.set(wx, 2.15, -9.59);
  windowGlasses.push(glass);
  office.add(fadeable(glass, anim.backWalls));
}
// Tapis des 3 îlots
const islandCarpets = [];
for (const [ix, day, night] of [[0, "#b9a7f2", "#5b4a9e"], [-10.5, "#a8ddd6", "#2f6f6a"], [10.5, "#e3c8ff", "#6d28a8"]]) {
  const carpet = rounded(6.4, 0.07, 11.4, day, ix, 0.035, -2.6, 0.95);
  carpet.userData = { day, night };
  islandCarpets.push(carpet);
  office.add(carpet);
}
// Plantes
function plant(x, z, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * s, 0.26 * s, 0.5 * s, 16), mat("#c96f4a", 0.8));
  pot.position.y = 0.25 * s; pot.castShadow = true;
  g.add(pot);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.13 * s, 0.95 * s, 8), mat(i % 2 ? "#2f9e6e" : "#3cb97f", 0.8));
    const a = (i / 6) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.16 * s, 0.85 * s, Math.sin(a) * 0.16 * s);
    leaf.rotation.set(Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45);
    leaf.castShadow = true;
    g.add(leaf);
  }
  office.add(g);
  anim.plants.push(g);
}
plant(-16, -9, 1.4); plant(16, -9, 1.25); plant(-5.4, -8.6); plant(5.4, -8.6);
plant(-16, 3.4, 1.1); plant(16, 3.2, 1.15); plant(7.2, 8.8, 1.15); plant(-14.8, 8.9, 1.1);

// Salon (devant à gauche) : canapé, fauteuils, grand écran
const sofaBase = rounded(4.6, 0.55, 1.25, "#2ec4b6", -10.3, 0.42, 6.1, 0.85);
const sofaBack = rounded(4.6, 1.0, 0.34, "#25a99b", -10.3, 0.98, 5.55, 0.85);
office.add(sofaBase, sofaBack);
for (const ax of [-12.85, -7.75]) office.add(rounded(0.42, 0.78, 1.3, "#25a99b", ax, 0.64, 6.1, 0.85));
for (const [fx, fz, fr] of [[-13.2, 7.7, 0.7], [-7.4, 7.7, -0.7]]) {
  const chairG = new THREE.Group();
  chairG.position.set(fx, 0, fz); chairG.rotation.y = fr;
  chairG.add(rounded(1.15, 0.5, 1.1, "#ff8a3d", 0, 0.4, 0, 0.85));
  chairG.add(rounded(1.15, 0.95, 0.3, "#e8762a", 0, 0.92, -0.45, 0.85));
  office.add(chairG);
}
office.add(box(3.3, 1.9, 0.1, "#241d45", -10.3, 1.55, 9.15, 0.4));
const tvCanvas = document.createElement("canvas");
tvCanvas.width = 320; tvCanvas.height = 176;
const tvTex = new THREE.CanvasTexture(tvCanvas);
tvTex.colorSpace = THREE.SRGBColorSpace;
const tvScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(3.1, 1.7),
  new THREE.MeshBasicMaterial({ map: tvTex, side: THREE.DoubleSide }),
);
tvScreen.position.set(-10.3, 1.55, 9.09);
tvScreen.rotation.y = Math.PI;
office.add(tvScreen);

// Café (devant au centre) : comptoir, tabourets, tables, enseigne
office.add(rounded(5.2, 1.05, 0.95, "#8a6a4a", 0, 0.53, 8.3, 0.75));
office.add(box(5.45, 0.09, 1.1, "#f3ead9", 0, 1.1, 8.3, 0.55));
office.add(box(0.85, 0.9, 0.7, "#241d45", -1.7, 1.6, 8.4, 0.45));
const cafeSign = textSprite("CAFÉ", "#ffb020", 0.62);
cafeSign.position.set(0, 2.92, 8.05);
office.add(cafeSign);
for (const sx of [-1.9, 0, 1.9]) {
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.13, 20), mat("#ef7aa8", 0.7));
  stool.position.set(sx, 0.72, 6.8); stool.castShadow = true;
  office.add(stool);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.68, 10), mat("#4a4266", 0.6));
  leg.position.set(sx, 0.36, 6.8);
  office.add(leg);
}
for (const tx of [-2.8, 2.8]) {
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.08, 24), mat("#f3ead9", 0.55));
  table.position.set(tx, 0.95, 4.9); table.castShadow = true;
  office.add(table);
}

// Jardin (devant à droite) : pelouse, banc, hamac, yoga, ping-pong, bassin
const grass = rounded(9.6, 0.07, 6.2, "#7bc950", 11.2, 0.035, 6.6, 0.95);
office.add(grass);
office.add(box(2.6, 0.14, 0.7, "#8a6a4a", 9.75, 0.55, 7.9, 0.75));
office.add(box(2.6, 0.7, 0.12, "#8a6a4a", 9.75, 1.0, 7.55, 0.75));
for (const hx of [12.2, 14.6]) office.add(box(0.14, 1.5, 0.14, "#8a6a4a", hx, 0.75, 5.4, 0.7));
const hammock = new THREE.Mesh(
  new THREE.CylinderGeometry(0.55, 0.55, 2.3, 12, 1, true, Math.PI, Math.PI),
  new THREE.MeshStandardMaterial({ color: "#ffc53d", side: THREE.DoubleSide, roughness: 0.9 }),
);
hammock.rotation.z = Math.PI / 2;
hammock.position.set(13.4, 1.05, 5.4);
office.add(hammock);
for (const [yx, color] of [[8.1, "#ef7aa8"], [9.7, "#22b8cf"]]) {
  office.add(rounded(0.85, 0.05, 2.1, color, yx, 0.09, 5.0, 0.95));
}
office.add(box(2.7, 0.1, 1.5, "#2f6f6a", 12.7, 0.85, 7.0, 0.6));
office.add(box(0.06, 0.32, 1.5, "#f5f2ff", 12.7, 1.05, 7.0, 0.6));
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), mat("#ffffff", 0.4));
ball.position.set(12.2, 0.99, 6.8);
office.add(ball);
const pond = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.22, 24), mat("#4da3ff", 0.25));
pond.position.set(15.2, 0.14, 8.3);
office.add(pond);

// Hologramme central du QG : sa couleur raconte l'état de l'équipe.
const holo = new THREE.Group();
holo.position.set(0, 5.1, -2.6);
const holoColor = new THREE.Color("#8b7cf6");
const holoTarget = new THREE.Color("#8b7cf6");
const globe = new THREE.Mesh(
  new THREE.SphereGeometry(1.15, 20, 14),
  new THREE.MeshBasicMaterial({ color: holoColor.clone(), wireframe: true, transparent: true, opacity: 0.78 }),
);
holo.add(globe);
const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.5, 1),
  new THREE.MeshStandardMaterial({
    color: "#ffffff", emissive: holoColor.clone(), emissiveIntensity: 2.3, roughness: 0.3, flatShading: true,
  }),
);
holo.add(core);
const holoRings = [];
for (let i = 0; i < 3; i++) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.55 + i * 0.32, 0.022, 8, 72),
    new THREE.MeshBasicMaterial({
      color: holoColor.clone(), transparent: true, opacity: 0.95 - i * 0.18,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  ring.rotation.set(Math.PI / 2.4 + i * 0.5, i * 0.9, 0);
  holo.add(ring);
  holoRings.push(ring);
}
const beam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.35, 1.7, 4.6, 24, 1, true),
  new THREE.MeshBasicMaterial({
    color: holoColor.clone(), transparent: true, opacity: 0.17,
    side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  }),
);
beam.position.y = -2.55;
holo.add(beam);
const holoLight = new THREE.PointLight(holoColor.clone(), 20, 20, 1.8);
holo.add(holoLight);
office.add(holo);
const sign = textSprite("QG DES AGENTS", "#ffb020", 1.2);
sign.position.set(0, 5.3, -9.4);
office.add(sign);
for (const [text, color, x, y, z] of [
  ["SALON", "#2ec4b6", -10.3, 3.5, 8.9],
  ["JARDIN", "#7bc950", 11.2, 3.5, 9.2],
  ["TECH & IA", "#22d3ee", 10.5, 4.1, -8.9],
  ["CRÉA & BUSINESS", "#ef7aa8", -10.5, 4.1, -8.9],
]) {
  const zone = textSprite(text, color, 0.72);
  zone.position.set(x, y, z);
  office.add(zone);
}
// Bandes LED au sol
for (const [w, d, x, z] of [[30, 0.09, 0, 3.15], [0.09, 12.6, -4.35, -2.6], [0.09, 12.6, 4.35, -2.6], [30, 0.09, 0, -8.95]]) {
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.05, d),
    new THREE.MeshBasicMaterial({ color: "#ffb020", transparent: true, opacity: 0.55 }),
  );
  strip.position.set(x, 0.06, z);
  office.add(strip);
  anim.ledStrips.push(strip);
}
// Drone livreur + robot aspirateur + chat du bureau
const drone = new THREE.Group();
drone.add(rounded(0.62, 0.24, 0.62, "#241d45", 0, 0, 0, 0.4));
drone.add(box(0.44, 0.36, 0.44, "#d9a05b", 0, -0.55, 0, 0.85));
const droneLight = new THREE.Mesh(
  new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: "#ff6b5e" }),
);
droneLight.position.y = 0.2;
drone.add(droneLight);
drone.scale.setScalar(1.4);
office.add(drone);
const robot = new THREE.Group();
const robotBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.2, 24), mat("#f5f2ff", 0.35));
robotBody.position.y = 0.12; robotBody.castShadow = true;
robot.add(robotBody);
const robotTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.12, 20), mat("#8b7cf6", 0.4));
robotTop.position.y = 0.28;
robot.add(robotTop);
robot.position.set(-13, 0, 4.1);
office.add(robot);
const cat = new THREE.Group();
cat.position.set(-5.7, 0.12, 8.15);
const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), mat("#e8975a", 0.9));
catBody.scale.set(1.15, 0.55, 1); catBody.castShadow = true;
cat.add(catBody);
const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), mat("#f0a468", 0.9));
catHead.position.set(0.38, 0.08, 0.18);
cat.add(catHead);
for (const side of [-1, 1]) {
  const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 8), mat("#e8975a", 0.9));
  ear.position.set(0.38 + side * 0.13, 0.32, 0.18);
  ear.rotation.z = side * -0.25;
  cat.add(ear);
}
office.add(cat);

// ---------------------------------------------------------------------------
// Agents : poste de travail fixe + bonhomme qui marche entre bureau et détente
// ---------------------------------------------------------------------------
let rigs = [];
function buildAgents() {
  for (const rig of rigs) {
    office.remove(rig.group);
    office.remove(rig.station);
    rig.label.remove();
  }
  rigs = agents.map((agent, index) => {
    const slot = SLOTS[index] || [0, 0];
    const station = new THREE.Group();
    station.position.set(slot[0], 0, slot[1]);
    station.add(rounded(2.1, 0.12, 0.95, "#f3ead9", 0, 0.92, 0.55, 0.6));
    station.add(box(0.1, 0.9, 0.8, "#8a6a4a", -0.92, 0.45, 0.55));
    station.add(box(0.1, 0.9, 0.8, "#8a6a4a", 0.92, 0.45, 0.55));
    station.add(rounded(1.25, 0.82, 0.07, "#241d45", 0, 1.46, 0.73, 0.4));
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.13, 0.7),
      new THREE.MeshBasicMaterial({ map: screenTexture(agent.color) }),
    );
    screen.position.set(0, 1.46, 0.775);
    station.add(screen);
    station.add(box(0.95, 0.05, 0.34, "#3d3468", 0, 1.0, 0.27));
    station.add(rounded(0.78, 0.12, 0.72, agent.color, 0, 0.62, -0.55, 0.7));
    station.add(rounded(0.78, 0.95, 0.12, agent.color, 0, 1.15, -0.89, 0.7));
    office.add(station);

    const group = new THREE.Group();
    const relax = RELAX_SPOTS[index % RELAX_SPOTS.length];
    group.position.set(relax[0], 0, relax[1]);
    group.rotation.y = relax[2];
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.22, 40),
      new THREE.MeshBasicMaterial({ color: agent.color, transparent: true, opacity: 0 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    group.add(ring);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.15, 5.2, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: "#ffb020", transparent: true, opacity: 0,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      }),
    );
    pillar.position.y = 2.6;
    group.add(pillar);

    const body = new THREE.Group();
    body.position.set(0, 0.68, -0.5);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.42, 6, 16), mat(agent.color, 0.65));
    torso.position.y = 0.52; torso.castShadow = true;
    body.add(torso);
    const thighs = [];
    for (const side of [-1, 1]) {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.34, 4, 10), mat("#33305e", 0.8));
      thigh.position.set(side * 0.18, 0.05, 0.28);
      thigh.rotation.x = Math.PI / 2.3;
      body.add(thigh);
      thighs.push(thigh);
      body.add(box(0.2, 0.11, 0.34, "#f5f2ff", side * 0.18, -0.58, 0.48));
    }
    const arms = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.38, 0.82, 0.02);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.42, 4, 10), mat(agent.color, 0.65));
      arm.position.y = -0.3; arm.castShadow = true;
      pivot.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mat(SKIN[index % SKIN.length], 0.6));
      hand.position.set(0, -0.62, 0.04);
      pivot.add(hand);
      pivot.rotation.x = -0.85;
      pivot.rotation.z = side * 0.18;
      body.add(pivot);
      return pivot;
    });
    const head = new THREE.Group();
    head.position.y = 1.28;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 18), mat(SKIN[index % SKIN.length], 0.6));
    skull.castShadow = true;
    head.add(skull);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.355, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mat(HAIR[index % HAIR.length], 0.85),
    );
    hair.position.y = 0.045; hair.rotation.x = -0.18;
    head.add(hair);
    const eyes = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), mat("#1c1730", 0.3));
      eye.position.set(side * 0.12, 0.02, 0.315);
      head.add(eye);
      eyes.push(eye);
    }
    if (agent.accessory === "etoile") {
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.2),
        new THREE.MeshStandardMaterial({ color: "#ffc53d", emissive: "#ff9d00", emissiveIntensity: 0.7 }),
      );
      star.position.set(0, 0.62, 0);
      head.add(star);
    } else if (agent.accessory === "beret") {
      const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.1, 20), mat("#8e2f45", 0.85));
      beret.position.set(0.06, 0.34, 0); beret.rotation.z = 0.16;
      head.add(beret);
    } else if (agent.accessory === "lunettes") {
      for (const side of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 8, 20), mat("#241d45", 0.35));
        lens.position.set(side * 0.13, 0.02, 0.33);
        head.add(lens);
      }
    } else if (agent.accessory === "casque") {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.045, 8, 24, Math.PI), mat("#241d45", 0.5));
      band.position.y = 0.04;
      head.add(band);
      for (const side of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 16), mat(agent.color, 0.55));
        cup.rotation.z = Math.PI / 2;
        cup.position.set(side * 0.36, 0.02, 0);
        head.add(cup);
      }
    } else if (agent.accessory === "telephone") {
      head.add(box(0.07, 0.34, 0.18, "#241d45", 0.36, 0.02, 0.05, 0.4));
    }
    body.add(head);
    group.add(body);
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.6, 2.2),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 1.3;
    hit.userData.agentIndex = index;
    group.add(hit);
    const stationHit = hit.clone();
    stationHit.userData.agentIndex = index;
    station.add(stationHit);
    office.add(group);

    const label = document.createElement("button");
    label.type = "button";
    label.className = "agent-label";
    label.style.borderColor = agent.color;
    label.textContent = agent.name;
    label.setAttribute("aria-label", "Voir la fiche de " + agent.name + ", " + agent.role);
    label.addEventListener("click", () => selectAgent(index));
    labelsBox.appendChild(label);

    return {
      agent, index, group, station, body, head,
      armL: arms[0], armR: arms[1], thighs, eyes, ring, pillar, label,
      phase: index * 1.7, state: "relax",
      deskPos: new THREE.Vector3(slot[0], 0, slot[1]),
      relaxSpot: { pos: new THREE.Vector3(relax[0], 0, relax[1]), rotY: relax[2], pose: relax[3] },
    };
  });
}
buildAgents();

function selectAgent(index) {
  selectedIndex = index;
  cam.freeTarget = false;
  const agent = agents[index];
  toast(agent.name + " — " + agent.role);
  setHud(agent.name + " · " + agent.role);
}
function setAgentState(index, state) {
  if (rigs[index]) rigs[index].state = state;
  updateHud();
}
function updateHud() {
  const states = rigs.map((r) => r.state);
  const working = states.filter((s) => s === "working").length;
  const approval = states.filter((s) => s === "approval").length;
  const done = tasks.filter((t) => t.status === "done").length;
  if (approval) setHud(approval + " agent(s) attendent ton accord · mission " + done + "/" + tasks.length);
  else if (working) setHud("Mission en cours · " + working + " agent(s) au travail · " + done + "/" + tasks.length + " tâches terminées");
  else if (states.includes("done")) setHud("Mission terminée, l'équipe célèbre.");
  else setHud(agents.length + " agents en détente, prêts pour une mission.");
}

// ---------------------------------------------------------------------------
// Caméra libre à 360° : l'azimut n'est JAMAIS borné. Glisser au doigt
// (mobile) ou à la souris (PC) enchaîne les tours complets, avec inertie.
// Pince = zoom, torsion à deux doigts = rotation, molette = zoom,
// bouton 360° = tour complet animé, vues par zone sans saut de tour.
// ---------------------------------------------------------------------------
const cam = { azimuth: 0.32, polar: 0.98, zoom: 1, tx: 0, tz: 0, freeTarget: false };
const normalizeAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const nearestAzimuth = (target) => cam.azimuth + normalizeAngle(target - cam.azimuth);
function applyCamera() {
  const w = container.clientWidth || 1;
  const h = container.clientHeight || 1;
  const aspect = w / h;
  const fitH = aspect < 1
    ? Math.max(21, Math.min(27, 30 / aspect))
    : Math.max(19, Math.min(34, 38 / aspect));
  const viewH = fitH / cam.zoom;
  camera.left = (-viewH * aspect) / 2;
  camera.right = (viewH * aspect) / 2;
  camera.top = viewH / 2;
  camera.bottom = -viewH / 2;
  camera.updateProjectionMatrix();
  const r = 30;
  camera.position.set(
    cam.tx + r * Math.sin(cam.polar) * Math.sin(cam.azimuth),
    r * Math.cos(cam.polar),
    cam.tz + r * Math.sin(cam.polar) * Math.cos(cam.azimuth),
  );
  camera.lookAt(cam.tx, 0.6, cam.tz);
}
function resize() {
  renderer.setSize(container.clientWidth, container.clientHeight);
  applyCamera();
}
new ResizeObserver(resize).observe(container);
resize();

let dragging = false, moved = 0, lastX = 0, lastY = 0, lastMoveAt = 0;
let velAzimuth = 0, velPolar = 0;
let spin360 = null;
let flyover = null;
let briefFlashUntil = 0;
let lastInteractAt = performance.now();
const pointers = new Map();
let pinchDist = 0, pinchAngle = 0;
const el = renderer.domElement;
el.addEventListener("pointerdown", (e) => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  spin360 = null; flyover = null; velAzimuth = 0; velPolar = 0;
  lastInteractAt = performance.now();
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    pinchAngle = Math.atan2(b.y - a.y, b.x - a.x);
    dragging = false; moved = 99;
    return;
  }
  dragging = true; moved = 0;
  lastX = e.clientX; lastY = e.clientY; lastMoveAt = performance.now();
  try { el.setPointerCapture(e.pointerId); } catch (err) { /* capture optionnelle */ }
});
el.addEventListener("pointermove", (e) => {
  lastInteractAt = performance.now();
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    if (pinchDist > 0) {
      cam.zoom = THREE.MathUtils.clamp(cam.zoom * (dist / pinchDist), 0.55, 2.8);
    }
    cam.azimuth -= normalizeAngle(angle - pinchAngle);
    pinchDist = dist; pinchAngle = angle;
    applyCamera();
    return;
  }
  if (!dragging) return;
  const now = performance.now();
  const dtEvent = Math.max((now - lastMoveAt) / 1000, 0.008);
  lastMoveAt = now;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  moved += Math.abs(dx) + Math.abs(dy);
  lastX = e.clientX; lastY = e.clientY;
  const dAzimuth = -dx * 0.0075;
  const dPolar = -dy * 0.004;
  cam.azimuth += dAzimuth; // 360° libre, sans borne
  cam.polar = THREE.MathUtils.clamp(cam.polar + dPolar, 0.5, 1.28);
  velAzimuth = velAzimuth * 0.65 + (dAzimuth / dtEvent) * 0.35;
  velPolar = velPolar * 0.65 + (dPolar / dtEvent) * 0.35;
  applyCamera();
});
const raycaster = new THREE.Raycaster();
el.addEventListener("pointerup", (e) => {
  const wasPinch = pointers.size > 1;
  pointers.delete(e.pointerId);
  pinchDist = 0;
  dragging = false;
  if (wasPinch || moved > 6) {
    if (wasPinch) { velAzimuth = 0; velPolar = 0; }
    return; // vrai glissement : l'inertie continue dans la boucle d'animation
  }
  velAzimuth = 0; velPolar = 0;
  const rect = el.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);
  for (const hit of raycaster.intersectObjects(office.children, true)) {
    const index = hit.object.userData.agentIndex;
    if (typeof index === "number") { selectAgent(index); return; }
  }
});
el.addEventListener("pointercancel", (e) => {
  pointers.delete(e.pointerId);
  pinchDist = 0;
  dragging = false;
  velAzimuth = 0; velPolar = 0;
});
el.addEventListener("wheel", (e) => {
  e.preventDefault();
  lastInteractAt = performance.now();
  cam.zoom = THREE.MathUtils.clamp(cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.55, 2.8);
  applyCamera();
}, { passive: false });

function camCommand(cmd) {
  if (cmd === "zoom-in") cam.zoom = THREE.MathUtils.clamp(cam.zoom * 1.25, 0.55, 2.8);
  if (cmd === "zoom-out") cam.zoom = THREE.MathUtils.clamp(cam.zoom / 1.25, 0.55, 2.8);
  if (cmd === "flyover") {
    flyover = {
      fromAzimuth: cam.azimuth, fromPolar: cam.polar, fromZoom: cam.zoom,
      fromTx: cam.tx, fromTz: cam.tz,
      start: performance.now(), duration: 14000,
    };
    spin360 = null; flyover = null; velAzimuth = 0; velPolar = 0;
  }
  if (cmd === "rotate-360") {
    spin360 = { from: cam.azimuth, start: performance.now(), duration: 2800 };
    velAzimuth = 0; velPolar = 0;
  }
  if (cmd === "reset" || cmd === "view-qg") {
    spin360 = null; flyover = null; velAzimuth = 0; velPolar = 0;
    cam.azimuth = nearestAzimuth(0.32);
    cam.polar = 0.98; cam.zoom = 1; cam.tx = 0; cam.tz = 0;
    cam.freeTarget = false;
    selectedIndex = null;
  }
  const views = {
    "view-salon": { tx: -8.5, tz: 5.5, zoom: 1.9, azimuth: 0.25 },
    "view-cafe": { tx: 0, tz: 5.8, zoom: 2.0, azimuth: 0 },
    "view-jardin": { tx: 9.5, tz: 5.2, zoom: 1.9, azimuth: -0.25 },
    "view-tech": { tx: 8.5, tz: -3.4, zoom: 1.8, azimuth: -0.3 },
  };
  const view = views[cmd];
  if (view) {
    spin360 = null; flyover = null; velAzimuth = 0; velPolar = 0;
    cam.tx = view.tx; cam.tz = view.tz; cam.zoom = view.zoom;
    cam.azimuth = nearestAzimuth(view.azimuth);
    cam.polar = 1.02; cam.freeTarget = true;
  }
  applyCamera();
}
document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => camCommand(button.dataset.view));
});
document.getElementById("btn-flyover").addEventListener("click", () => camCommand("flyover"));
document.getElementById("btn-360").addEventListener("click", () => camCommand("rotate-360"));
document.getElementById("btn-zoom-in").addEventListener("click", () => camCommand("zoom-in"));
document.getElementById("btn-zoom-out").addEventListener("click", () => camCommand("zoom-out"));
document.getElementById("btn-reset").addEventListener("click", () => camCommand("reset"));

// ---------------------------------------------------------------------------
// Modes Jour / Nuit / Néon
// ---------------------------------------------------------------------------
function applyMode() {
  const night = mode !== "jour";
  const neon = mode === "neon";
  document.body.classList.toggle("jour", mode === "jour");
  document.body.classList.toggle("neon", neon);
  document.getElementById("btn-mode").textContent =
    mode === "jour" ? "Mode nuit" : mode === "nuit" ? "Mode néon" : "Mode jour";
  hemi.color.set(neon ? 0xff5fd2 : night ? 0x8b7cf6 : 0xcfe6ff);
  hemi.groundColor.set(neon ? 0x1b2a6b : night ? 0x2a2145 : 0xffe3c2);
  hemi.intensity = neon ? 0.75 : night ? 0.85 : 1.15;
  sun.color.set(neon ? 0x9be7ff : night ? 0xbdb2ff : 0xfff1d6);
  sun.intensity = neon ? 1.35 : night ? 1.5 : 2.4;
  neonMagenta.intensity = neon ? 60 : 0;
  neonCyan.intensity = neon ? 60 : 0;
  renderer.toneMappingExposure = neon ? 1.12 : night ? 1.05 : 1.15;
  scene.fog = new THREE.Fog(neon ? 0x12071f : night ? 0x17132b : 0xcfd8ff, 62, 105);
  plateau.material.color.set(night ? "#3a2f63" : "#7a6cc9");
  for (const wall of wallMeshes) wall.material.color.set(night ? "#4a3f7d" : "#f3ead9");
  for (const glass of windowGlasses) {
    glass.material.color.set(night ? "#2b2a63" : "#aee2ff");
    glass.material.emissive.set(night ? "#3d3a8f" : "#7cc4f5");
  }
  for (const carpet of islandCarpets) {
    carpet.material.color.set(night ? carpet.userData.night : carpet.userData.day);
  }
  grass.material.color.set(night ? "#1f5c40" : "#7bc950");
  for (const strip of anim.ledStrips) strip.material.color.set(neon ? "#ff2fb3" : "#ffb020");
  sunBall.visible = !night;
  moon.visible = night;
  stars.visible = night;
  aurora.visible = night;
  sign.material.color.set(neon ? "#ff7ad9" : "#ffffff");
  for (const cloud of clouds) cloud.visible = !night;
}
document.getElementById("btn-mode").addEventListener("click", () => {
  mode = mode === "jour" ? "nuit" : mode === "nuit" ? "neon" : "jour";
  applyMode();
  toast(mode === "neon" ? "Mode Néon activé." : mode === "nuit" ? "Mode nuit." : "Mode jour.");
});
applyMode();

// ---------------------------------------------------------------------------
// Boucle d'animation : vie du QG
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
const v = new THREE.Vector3();
const target = new THREE.Vector3();
function lerpAngle(a, b, k) {
  return a + normalizeAngle(b - a) * k;
}
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // Survol cinématographique : 360° fluide, plongée et zoom doux.
  if (flyover) {
    const progress = Math.min((performance.now() - flyover.start) / flyover.duration, 1);
    const smooth = progress - Math.sin(progress * Math.PI * 2) / (Math.PI * 2);
    const envelope = Math.sin(progress * Math.PI);
    cam.azimuth = flyover.fromAzimuth + smooth * Math.PI * 2;
    cam.polar = THREE.MathUtils.clamp(
      flyover.fromPolar - 0.2 * envelope + 0.08 * Math.sin(progress * Math.PI * 2), 0.5, 1.28,
    );
    cam.zoom = THREE.MathUtils.clamp(flyover.fromZoom * (1 + 0.38 * envelope), 0.55, 2.8);
    cam.tx = flyover.fromTx + Math.sin(progress * Math.PI * 2) * 4.5 * envelope;
    cam.tz = flyover.fromTz + Math.cos(progress * Math.PI * 2) * 1.6 * envelope;
    lastInteractAt = performance.now();
    if (progress >= 1) {
      cam.polar = flyover.fromPolar;
      cam.zoom = flyover.fromZoom;
      cam.tx = flyover.fromTx;
      cam.tz = flyover.fromTz;
      flyover = null;
    }
  } else if (!flyover && !dragging && pointers.size === 0 && !spin360 &&
    performance.now() - lastInteractAt > 8000 && !cam.freeTarget) {
    cam.azimuth += dt * 0.02; // survol lent et continu, façon vidéo
  }
  // Tour complet animé (bouton 360°) : un vrai 2π, en douceur.
  if (spin360) {
    const progress = Math.min((performance.now() - spin360.start) / spin360.duration, 1);
    const eased = progress < 0.5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 3) / 2;
    cam.azimuth = spin360.from + eased * Math.PI * 2;
    if (progress >= 1) spin360 = null;
  } else if (!dragging && pointers.size === 0 &&
    (Math.abs(velAzimuth) > 0.02 || Math.abs(velPolar) > 0.02)) {
    cam.azimuth += velAzimuth * dt;
    cam.polar = THREE.MathUtils.clamp(cam.polar + velPolar * dt, 0.5, 1.28);
    const decay = Math.exp(-dt * 2.1);
    velAzimuth *= decay;
    velPolar *= decay;
  }
  if (!dragging && !spin360 && !flyover && Math.abs(cam.azimuth) > Math.PI * 40) {
    cam.azimuth = normalizeAngle(cam.azimuth);
  }
  // Murs fantômes quand la caméra passe derrière (tour à 360°).
  const backOpacity = 0.07 + 0.93 *
    THREE.MathUtils.clamp((Math.cos(cam.azimuth) + 0.25) / 0.5, 0, 1);
  const leftOpacity = 0.07 + 0.93 *
    THREE.MathUtils.clamp((Math.sin(cam.azimuth) + 0.25) / 0.5, 0, 1);
  for (const mesh of anim.backWalls) {
    mesh.material.opacity = backOpacity;
    mesh.material.depthWrite = backOpacity > 0.9;
    mesh.castShadow = backOpacity > 0.5;
  }
  for (const mesh of anim.leftWalls) {
    mesh.material.opacity = leftOpacity;
    mesh.material.depthWrite = leftOpacity > 0.9;
    mesh.castShadow = leftOpacity > 0.5;
  }
  // Focus doux sur l'agent sélectionné (sauf vue par zone).
  if (!cam.freeTarget) {
    const focus = selectedIndex !== null ? rigs[selectedIndex] : null;
    const targetTx = focus ? focus.group.position.x * 0.5 : 0;
    const targetTz = focus ? focus.group.position.z * 0.5 : 0;
    cam.tx += (targetTx - cam.tx) * 0.06;
    cam.tz += (targetTz - cam.tz) * 0.06;
  }
  applyCamera();

  for (const rig of rigs) {
    const p = rig.phase;
    const relaxing = rig.state === "relax";
    target.copy(relaxing ? rig.relaxSpot.pos : rig.deskPos);
    const dx = target.x - rig.group.position.x;
    const dz = target.z - rig.group.position.z;
    const dist = Math.hypot(dx, dz);
    const walking = dist > 0.12;
    if (walking) {
      const speed = Math.min(dist, dt * 3.2);
      rig.group.position.x += (dx / dist) * speed;
      rig.group.position.z += (dz / dist) * speed;
      rig.group.rotation.y = lerpAngle(rig.group.rotation.y, Math.atan2(dx, dz), 0.12);
    } else {
      rig.group.position.x = target.x;
      rig.group.position.z = target.z;
      rig.group.rotation.y = lerpAngle(
        rig.group.rotation.y, relaxing ? rig.relaxSpot.rotY : 0, 0.08,
      );
    }
    const seated = !walking && (!relaxing || rig.relaxSpot.pose === "sit");
    rig.body.position.y += ((seated ? 0.68 : 0.98) - rig.body.position.y) * 0.1;
    for (const thigh of rig.thighs) {
      thigh.rotation.x += ((seated ? Math.PI / 2.3 : 0.12) - thigh.rotation.x) * 0.1;
    }
    if (walking) {
      const swing = Math.sin(t * 9 + p) * 0.55;
      rig.armL.rotation.x = swing;
      rig.armR.rotation.x = -swing;
      rig.armL.rotation.z = -0.12;
      rig.armR.rotation.z = 0.12;
      rig.head.rotation.y = Math.sin(t * 2 + p) * 0.12;
    } else if (relaxing) {
      if (rig.relaxSpot.pose === "stretch") {
        const lift = Math.sin(t * 0.9 + p) * 0.5 + 0.5;
        rig.armL.rotation.z = -0.2 - lift * 2.3;
        rig.armR.rotation.z = 0.2 + lift * 2.3;
        rig.armL.rotation.x = -0.15;
        rig.armR.rotation.x = -0.15;
        rig.head.rotation.x = -0.18 * lift;
      } else {
        rig.armL.rotation.x = -0.35 + Math.sin(t * 1.1 + p) * 0.12;
        rig.armR.rotation.x = -0.35 + Math.cos(t * 0.9 + p) * 0.12;
        rig.armL.rotation.z = -0.28;
        rig.armR.rotation.z = 0.28;
        rig.head.rotation.y = Math.sin(t * 0.55 + p) * 0.45;
        rig.head.rotation.x = -0.04;
      }
    } else if (rig.state === "approval") {
      rig.armR.rotation.z = -2.55 + Math.sin(t * 6 + p) * 0.28;
      rig.armR.rotation.x = -0.25;
      rig.armL.rotation.x = -0.85;
      rig.armL.rotation.z = -0.18;
      rig.head.rotation.y = Math.sin(t * 1.6 + p) * 0.22;
    } else if (rig.state === "speaking") {
      rig.armR.rotation.z = 0.18;
      rig.armL.rotation.z = -0.18;
      rig.armR.rotation.x = -0.85 + Math.sin(t * 3.2 + p) * 0.1;
      rig.armL.rotation.x = -0.85 + Math.cos(t * 3.2 + p) * 0.1;
      rig.head.rotation.y = normalizeAngle(cam.azimuth) * 0.85;
      rig.head.rotation.x = Math.sin(t * 4 + p) * 0.05;
    } else if (rig.state === "done") {
      rig.armR.rotation.z = -2.4 + Math.sin(t * 3 + p) * 0.12;
      rig.armL.rotation.z = 2.4 - Math.cos(t * 3 + p) * 0.12;
      rig.armR.rotation.x = -0.2;
      rig.armL.rotation.x = -0.2;
      rig.head.rotation.x = -0.12;
    } else {
      rig.armR.rotation.z = 0.18;
      rig.armL.rotation.z = -0.18;
      const speed = rig.state === "working" ? 11 : 5;
      const amp = rig.state === "working" ? 0.16 : 0.07;
      rig.armL.rotation.x = -0.85 + Math.sin(t * speed + p) * amp;
      rig.armR.rotation.x = -0.85 + Math.cos(t * speed + p * 1.3) * amp;
      rig.head.rotation.y = Math.sin(t * 0.7 + p) * 0.12;
      rig.head.rotation.x = rig.state === "working" ? 0.14 : 0.03;
    }
    rig.group.position.y = walking
      ? Math.abs(Math.sin(t * 9 + p)) * 0.06
      : rig.state === "done"
        ? Math.abs(Math.sin(t * 4 + p)) * 0.07
        : Math.sin(t * 2 + p) * 0.015;
    const blink = (t * 0.45 + p) % 3.4 < 0.09 ? 0.12 : 1;
    for (const eye of rig.eyes) eye.scale.y = blink;
    if (rig.state === "approval") {
      rig.ring.material.color.set("#ffb020");
      rig.ring.material.opacity = 0.55 + Math.sin(t * 5 + p) * 0.35;
    } else if (selectedIndex === rig.index) {
      rig.ring.material.color.set(rig.agent.color);
      rig.ring.material.opacity = 0.8;
    } else {
      rig.ring.material.opacity = 0;
    }
    const pillarTarget = rig.state === "approval" ? 0.16 + Math.sin(t * 4 + p) * 0.05 : 0;
    rig.pillar.material.opacity += (pillarTarget - rig.pillar.material.opacity) * 0.12;
    rig.pillar.rotation.y = t * 0.7 + p;
    // Étiquette HTML projetée, suit l'agent partout (360° compris).
    v.set(rig.group.position.x, 2.95 + rig.group.position.y, rig.group.position.z);
    v.project(camera);
    const x = ((v.x + 1) / 2) * container.clientWidth;
    const y = ((-v.y + 1) / 2) * container.clientHeight;
    rig.label.style.transform =
      "translate(-50%, -100%) translate(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px)";
    rig.label.classList.toggle("approval", rig.state === "approval");
    rig.label.classList.toggle("speaking", rig.state === "speaking");
    rig.label.textContent = rig.state === "approval"
      ? rig.agent.name + " · À valider"
      : rig.agent.name;
  }

  // Hologramme : couleur selon l'état de l'équipe.
  const states = rigs.map((r) => r.state);
  const briefFlash = performance.now() < briefFlashUntil;
  holoTarget.set(
    states.includes("done") || briefFlash ? "#2ee66b"
      : states.includes("approval") ? "#ff8a00"
        : states.includes("working") || states.includes("speaking") ? "#22d3ee"
          : mode === "neon" ? "#ff2fb3"
            : mode === "nuit" ? "#8b7cf6"
              : "#ffb020", // ambre en détente, le jour
  );
  holoColor.lerp(holoTarget, 0.045);
  globe.material.color.copy(holoColor);
  core.material.emissive.copy(holoColor);
  beam.material.color.copy(holoColor);
  holoLight.color.copy(holoColor);
  holoLight.intensity = (mode === "jour" ? 20 : 40) + (briefFlash ? 26 : 0);
  if (aurora.visible) {
    auroraTex.offset.x = t * 0.008;
    aurora.material.opacity = (mode === "neon" ? 0.85 : 0.6) + Math.sin(t * 0.5) * 0.18;
  }
  globe.rotation.y = t * 0.35;
  core.rotation.y = -t * 0.8;
  core.scale.setScalar(1 + Math.sin(t * 2.6) * 0.09);
  holo.position.y = 5.1 + Math.sin(t * 0.9) * 0.16;
  holoRings.forEach((ring, i) => {
    ring.material.color.copy(holoColor);
    ring.rotation.z = t * (0.35 + i * 0.16) * (i % 2 ? -1 : 1);
  });
  for (const strip of anim.ledStrips) {
    strip.material.opacity = 0.38 + (Math.sin(t * 2.4) * 0.5 + 0.5) * 0.4;
  }
  for (const cloud of clouds) {
    cloud.position.x += dt * 0.32;
    if (cloud.position.x > 34) cloud.position.x = -34;
  }
  hammock.rotation.x = Math.sin(t * 1.15) * 0.1;
  const rally = (t * 0.85) % 2;
  const k = rally < 1 ? rally : 2 - rally;
  ball.position.x = 11.75 + k * 1.9;
  ball.position.y = 1.02 + Math.sin(k * Math.PI) * 0.34;
  ball.position.z = 7.0 + Math.sin(t * 1.7) * 0.22;
  anim.plants.forEach((plantGroup, i) => {
    plantGroup.rotation.z = Math.sin(t * 0.9 + i * 1.3) * 0.022;
  });
  cat.scale.y = 1 + Math.sin(t * 1.6) * 0.045;
  const droneAngle = t * 0.16;
  drone.position.set(
    Math.cos(droneAngle) * 10.5,
    6.4 + Math.sin(t * 1.4) * 0.35,
    -1 + Math.sin(droneAngle) * 5.6,
  );
  drone.rotation.y = -droneAngle;
  droneLight.material.color.set(Math.sin(t * 5) > 0 ? "#ff6b5e" : "#5e1a14");
  const robotCycle = (t * 0.045) % 2;
  const rk = robotCycle < 1 ? robotCycle : 2 - robotCycle;
  robot.position.x = -14 + rk * 28;
  robot.position.z = 4.05 + Math.sin(t * 0.7) * 0.18;
  robot.rotation.y = robotCycle < 1 ? Math.PI / 2 : -Math.PI / 2;
  // Télé du salon : activité en direct.
  if (Math.floor(t * 8) !== Math.floor((t - dt) * 8)) {
    const g = tvCanvas.getContext("2d");
    const night = mode !== "jour";
    g.fillStyle = night ? "#171233" : "#dff3ff";
    g.fillRect(0, 0, 320, 176);
    g.fillStyle = states.includes("approval") ? "#ffb020" : "#2ec4b6";
    g.font = "800 21px system-ui, sans-serif";
    g.fillText(
      states.includes("done") ? "MISSION TERMINÉE"
        : states.includes("working") ? "ÉQUIPE EN MISSION"
          : states.includes("approval") ? "ACCORD ATTENDU" : "QG DES AGENTS",
      18, 36,
    );
    for (let i = 0; i < 18; i++) {
      const h = 22 + Math.abs(Math.sin(t * 2.1 + i * 0.85)) * (states.includes("working") ? 88 : 46);
      g.fillStyle = ["#2ec4b6", "#8b7cf6", "#ffb020", "#ef7aa8"][i % 4];
      g.fillRect(18 + i * 16, 158 - h, 10, h);
    }
    tvTex.needsUpdate = true;
  }
  renderer.render(scene, camera);
}
animate();
updateHud();

// ---------------------------------------------------------------------------
// Missions : modèles de briefs, profondeurs, tâches en parallèle (3 max),
// relecture notée sur 100, approbations, document final.
// Remplace simulateResult() par un appel à ton backend IA quand tu seras prêt
// (jamais de clé API directement dans ce fichier : voir le README).
// ---------------------------------------------------------------------------
const MISSION_TEMPLATES = [
  {
    label: "Artisans nantais",
    brief: "Le projet : lancer mon service de réponses automatisées aux messages pour les plombiers, chauffagistes et électriciens indépendants à Nantes.\nCe que j'attends : le message principal qui donne envie d'essayer, un plan pour convaincre les 5 premiers artisans, les réponses aux objections les plus probables, et une grille de prix simple à tester.\nContraintes : budget quasi nul au départ, je veux du concret terrain, pas de théorie.",
  },
  {
    label: "Agent IA sur mesure",
    brief: "Le projet : concevoir un agent IA qui trie et prépare les réponses aux messages clients d'un artisan.\nCe que j'attends : l'architecture complète (modèle, outils, mémoire, garde-fous), le prompt système, le plan d'évaluation avec des cas de test, les coûts estimés par conversation et les risques à surveiller.\nContraintes : l'humain valide toujours avant l'envoi, rien ne part tout seul.",
  },
  {
    label: "Revue de code",
    brief: "Le projet : préparer une revue de code exigeante d'une application React + TypeScript avec API.\nCe que j'attends : la checklist de revue (sécurité, performance, accessibilité, tests), les pièges les plus fréquents avec exemples de code avant/après, et un plan de correction priorisé.\nContraintes : du code complet et testable, pas de pseudo-code.",
  },
  {
    label: "Plan cloud AWS",
    brief: "Le projet : concevoir une infrastructure AWS propre pour une petite application web.\nCe que j'attends : le schéma réseau (VPC, sous-réseaux, pare-feu), l'approche Terraform, la CI/CD, l'observabilité et une estimation des coûts mensuels avec les postes à surveiller.\nContraintes : sécurisé par défaut, moindre privilège partout, rien d'exposé publiquement sans raison.",
  },
  {
    label: "Contenu qui convertit",
    brief: "Le projet : créer une semaine de contenu pour faire connaître mon service aux artisans.\nCe que j'attends : 5 idées de posts avec l'accroche exacte, le texte complet du meilleur, 3 messages de prospection courts et un calendrier de publication tenable seul.\nContraintes : ton direct et humain, aucun chiffre inventé.",
  },
  {
    label: "Semaine organisée",
    brief: "Le projet : organiser ma semaine entre alternance, cours, sport et projets perso.\nCe que j'attends : un planning réaliste jour par jour, les 3 priorités qui comptent vraiment, ce que je dois couper ou reporter, et une checklist de fin de journée en 5 minutes.\nContraintes : garder mes soirées pour mes proches, sommeil protégé.",
  },
];
const templatesBox = document.getElementById("templates");
for (const template of MISSION_TEMPLATES) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = template.label;
  button.setAttribute("aria-label", "Utiliser le modèle " + template.label);
  button.addEventListener("click", () => {
    document.getElementById("brief").value = template.brief;
    toast("Modèle « " + template.label + " » chargé, ajuste-le puis lance la mission.");
  });
  templatesBox.appendChild(button);
}

// agentIndex = qui fait la tâche, reviewerIndex = qui relit et note /100.
const TASK_LIBRARY = {
  eclair: [
    { agentIndex: 0, reviewerIndex: 10, title: "Cadrage express", text: "L'objectif en une phrase, le résultat attendu et les 3 priorités, sans blabla." },
    { agentIndex: 2, reviewerIndex: 6, title: "Angles et message", text: "Trois angles possibles, du plus sûr au plus audacieux, avec le message principal formulé simplement." },
    { agentIndex: 10, reviewerIndex: 0, title: "Plan d'action", text: "Les prochaines étapes dans l'ordre, qui fait quoi, et la première action faisable aujourd'hui." },
    { agentIndex: 3, reviewerIndex: 9, title: "Chiffres et risques", text: "Les chiffres utiles et les risques évidents. Tout chiffre manquant est marqué « à compléter », jamais inventé." },
  ],
  standard: [
    { agentIndex: 0, reviewerIndex: 10, title: "Cadrage et priorités", text: "Objectif, périmètre, critères de réussite et les 3 priorités qui comptent vraiment." },
    { agentIndex: 2, reviewerIndex: 6, title: "Idées et angles", text: "Trois angles possibles, du plus sûr au plus audacieux, avec une phrase pour chacun." },
    { agentIndex: 1, reviewerIndex: 4, title: "Message principal", text: "Le message central, formulé simplement, avec l'argument qui donne envie d'agir." },
    { agentIndex: 3, reviewerIndex: 9, title: "Chiffres et budget", text: "Les chiffres utiles du projet. Tout chiffre manquant est marqué « à compléter »." },
    { agentIndex: 4, reviewerIndex: 1, title: "Réponses aux questions fréquentes", text: "Les questions que les clients poseront, avec une réponse courte pour chacune." },
    { agentIndex: 6, reviewerIndex: 2, title: "Texte prêt à publier", text: "Le texte complet du meilleur angle, direct et humain, sans chiffre inventé." },
    { agentIndex: 10, reviewerIndex: 0, title: "Plan d'action", text: "Les prochaines étapes, dans l'ordre, avec qui fait quoi et quand." },
  ],
  maximum: [
    { agentIndex: 0, reviewerIndex: 10, title: "Cadrage et critères de réussite", text: "Objectif, périmètre, hors-périmètre, critères de réussite mesurables et hypothèses à valider." },
    { agentIndex: 11, reviewerIndex: 7, title: "Veille et état des lieux", text: "Ce qui existe déjà, les concurrents et les pratiques qui marchent, sources à vérifier signalées." },
    { agentIndex: 15, reviewerIndex: 17, title: "Conception IA", text: "Architecture de l'agent (modèle, outils, mémoire, garde-fous), prompt système et risques à surveiller." },
    { agentIndex: 12, reviewerIndex: 13, title: "Implémentation front-end", text: "Structure de l'interface, composants, accessibilité et plan de tests, code complet et testable." },
    { agentIndex: 13, reviewerIndex: 14, title: "Implémentation back-end", text: "API, données, sécurité, cas limites et gestion d'erreurs, avec les choix justifiés." },
    { agentIndex: 14, reviewerIndex: 13, title: "Infrastructure et coûts", text: "Schéma cloud, déploiement, observabilité et estimation des coûts poste par poste." },
    { agentIndex: 16, reviewerIndex: 7, title: "Data et évaluation", text: "Données nécessaires, métriques de qualité et cas de test pour prouver que ça marche." },
    { agentIndex: 17, reviewerIndex: 15, title: "Prompt et évaluation", text: "Prompts affinés, grille d'évaluation et seuils d'acceptation avant mise en production." },
    { agentIndex: 2, reviewerIndex: 6, title: "Stratégie de lancement", text: "Angles, canaux et calendrier tenable seul, avec l'accroche exacte de chaque message." },
    { agentIndex: 3, reviewerIndex: 9, title: "Budget, juridique et risques", text: "Budget détaillé, points juridiques à vérifier et risques classés par gravité. Aucun chiffre inventé." },
    { agentIndex: 9, reviewerIndex: 0, title: "Contre-analyse", text: "Le regard critique : ce qui peut échouer, les hypothèses fragiles et ce qu'il faut tester en premier." },
  ],
};
const COLUMNS = [
  ["scheduled", "Prévues"], ["in_progress", "En cours"],
  ["on_hold", "En attente de ton accord"], ["done", "Terminées"],
];
const DEPTH_LABELS = { eclair: "Éclair", standard: "Standard", maximum: "Maximum" };
let currentBrief = "";
let currentDepth = "standard";

function renderStats() {
  document.getElementById("stats").innerHTML =
    "<li>Missions lancées : <strong>" + stats.projects + "</strong></li>" +
    "<li>Tâches terminées : <strong>" + stats.tasksDone + "</strong></li>" +
    "<li>Propositions approuvées : <strong>" + stats.approvals + "</strong></li>" +
    "<li>Corrections demandées : <strong>" + stats.rejections + "</strong></li>";
}
renderStats();

function renderBoard() {
  const board = document.getElementById("board");
  board.innerHTML = "";
  for (const [status, label] of COLUMNS) {
    const col = document.createElement("div");
    col.className = "column";
    col.innerHTML = "<h3>" + label + "</h3>";
    for (const task of tasks.filter((t) => t.status === status)) {
      const agent = agents[task.agentIndex];
      const reviewer = agents[task.reviewerIndex];
      const card = document.createElement("div");
      card.className = "task";
      let html = '<span class="who" style="color:' + esc(agent.color) + '">' +
        esc(agent.name) + " · " + esc(agent.role) + "</span><p><strong>" + esc(task.title) + "</strong></p>";
      if (task.result) html += '<p class="result">' + esc(task.result) + "</p>";
      if (typeof task.qualityScore === "number") {
        html += '<p class="score">Relu par ' + esc(reviewer.name) + " · qualité " + task.qualityScore + "/100</p>";
      }
      if (task.feedback) html += '<p class="result">Ta remarque : ' + esc(task.feedback) + "</p>";
      card.innerHTML = html;
      if (status === "on_hold") {
        const actions = document.createElement("div");
        actions.className = "actions";
        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = "Remarque si tu refuses (optionnel pour approuver)";
        input.setAttribute("aria-label", "Remarque pour " + task.title);
        const row = document.createElement("div");
        row.className = "row";
        const approve = document.createElement("button");
        approve.textContent = "Approuver";
        approve.className = "primary";
        approve.addEventListener("click", () => approveTask(task));
        const reject = document.createElement("button");
        reject.textContent = "Refuser et corriger";
        reject.addEventListener("click", () => {
          const feedback = input.value.trim();
          if (!feedback) { toast("Écris ce qui doit changer, puis refuse."); input.focus(); return; }
          rejectTask(task, feedback);
        });
        row.append(approve, reject);
        actions.append(input, row);
        card.appendChild(actions);
      }
      col.appendChild(card);
    }
    board.appendChild(col);
  }
  const done = tasks.filter((t) => t.status === "done").length;
  document.getElementById("progress-bar").style.width =
    (tasks.length ? (done / tasks.length) * 100 : 0) + "%";
  document.getElementById("project-title").textContent =
    "Mission " + DEPTH_LABELS[currentDepth] + " · " + done + "/" + tasks.length + " tâches terminées";
  updateHud();
}

function simulateResult(task, brief) {
  const agent = agents[task.agentIndex];
  let text = task.template.text + "\n\nAppliqué à ton brief : « " + brief.slice(0, 140) + " »";
  if (task.feedback) {
    text += "\n\nVersion corrigée selon ta remarque : « " + task.feedback + " » — " +
      agent.name + " a repris ce point en priorité.";
  }
  return text;
}
function reviewScore(task) {
  // Note de relecture simulée, stable pour une même tâche corrigée ou non.
  const base = 82 + ((task.title.length * 7 + task.agentIndex * 3) % 14);
  return Math.min(98, task.feedback ? base + 3 : base);
}

function runQueue() {
  const running = tasks.filter((t) => t.status === "in_progress").length;
  const next = tasks.find((t) => t.status === "scheduled");
  if (!next) {
    if (tasks.length && tasks.every((t) => t.status === "done")) finishProject();
    return;
  }
  if (running >= 3) return; // 3 tâches en parallèle, comme dans le QG
  next.status = "in_progress";
  setAgentState(next.agentIndex, "working");
  toast(agents[next.agentIndex].name + " commence « " + next.title + " ».");
  renderBoard();
  setTimeout(() => {
    next.result = simulateResult(next, currentBrief);
    next.qualityScore = reviewScore(next);
    next.feedback = null;
    next.status = "on_hold";
    setAgentState(next.agentIndex, "approval");
    toast(agents[next.agentIndex].name + " a besoin de toi : « " + next.title +
      " » (relue par " + agents[next.reviewerIndex].name + ", " + next.qualityScore + "/100).");
    renderBoard();
    runQueue();
  }, 2600 + Math.random() * 2200);
  runQueue(); // remplit les places parallèles restantes
}
function approveTask(task) {
  task.status = "done";
  stats.approvals += 1;
  stats.tasksDone += 1;
  saveStats(); renderStats();
  const stillBusy = tasks.some((t) => t.agentIndex === task.agentIndex &&
    (t.status === "in_progress" || t.status === "on_hold"));
  if (!stillBusy) setAgentState(task.agentIndex, "idle");
  toast("Approuvé : « " + task.title + " ».");
  renderBoard();
  runQueue();
}
function rejectTask(task, feedback) {
  task.status = "scheduled";
  task.feedback = feedback;
  stats.rejections += 1;
  saveStats(); renderStats();
  setAgentState(task.agentIndex, "idle");
  toast(agents[task.agentIndex].name + " reprend « " + task.title + " ».");
  renderBoard();
  runQueue();
}
function finishProject() {
  const output = tasks.map((t) => {
    const agent = agents[t.agentIndex];
    return "## " + t.title + " — " + agent.name + " (" + agent.role + ")" +
      (typeof t.qualityScore === "number" ? " · qualité " + t.qualityScore + "/100" : "") +
      "\n" + t.result;
  }).join("\n\n");
  document.getElementById("output").textContent = output;
  document.getElementById("output-wrap").hidden = false;
  for (const rig of rigs) rig.state = "done";
  updateHud();
  toast("Document final prêt, l'équipe célèbre.");
  setTimeout(() => {
    for (const rig of rigs) if (rig.state === "done") rig.state = "relax";
    updateHud();
  }, 5000);
}

document.getElementById("btn-brief").addEventListener("click", () => {
  const brief = document.getElementById("brief").value.trim();
  if (brief.length < 10) { toast("Écris un brief un peu plus détaillé."); return; }
  currentBrief = brief;
  currentDepth = document.querySelector('input[name="depth"]:checked').value;
  tasks = TASK_LIBRARY[currentDepth].map((template) => ({
    title: template.title,
    agentIndex: Math.min(template.agentIndex, agents.length - 1),
    reviewerIndex: Math.min(template.reviewerIndex, agents.length - 1),
    template,
    status: "scheduled",
    result: null,
    feedback: null,
    qualityScore: null,
  }));
  stats.projects += 1;
  saveStats(); renderStats();
  document.getElementById("board-panel").hidden = false;
  document.getElementById("output-wrap").hidden = true;
  for (const rig of rigs) rig.state = "idle"; // tout le monde à son poste
  briefFlashUntil = performance.now() + 2600; // hologramme vert : brief reçu
  toast("Mission " + DEPTH_LABELS[currentDepth] + " déposée : " + tasks.length + " tâches, l'équipe se répartit le travail.");
  renderBoard();
  runQueue();
});
document.getElementById("btn-copy").addEventListener("click", async () => {
  await navigator.clipboard.writeText(document.getElementById("output").textContent);
  toast("Document copié.");
});
document.getElementById("btn-new").addEventListener("click", () => {
  tasks = [];
  document.getElementById("board-panel").hidden = true;
  document.getElementById("brief").value = "";
  for (const rig of rigs) rig.state = "relax";
  updateHud();
});

// ---------------------------------------------------------------------------
// Stand-up : chaque agent prend la parole à tour de rôle.
// ---------------------------------------------------------------------------
function standupLine(index) {
  const agent = agents[index];
  const mine = tasks.filter((t) => t.agentIndex === index);
  const active = mine.find((t) => t.status === "in_progress");
  const waiting = mine.find((t) => t.status === "on_hold");
  const doneMine = mine.filter((t) => t.status === "done").length;
  if (waiting) return agent.name + " (" + agent.role + ") : « " + waiting.title + " » attend ton accord, relu à " + waiting.qualityScore + "/100.";
  if (active) return agent.name + " (" + agent.role + ") : je suis sur « " + active.title + " », ça avance.";
  if (doneMine) return agent.name + " (" + agent.role + ") : " + doneMine + " tâche(s) terminée(s) de mon côté, prêt pour la suite.";
  if (tasks.length) return agent.name + " (" + agent.role + ") : pas de tâche pour moi sur cette mission, je reste en appui.";
  return agent.name + " (" + agent.role + ") : en détente au QG, prêt dès qu'un brief arrive.";
}
document.getElementById("btn-standup").addEventListener("click", () => {
  if (standupTimer) return;
  const panel = document.getElementById("standup-panel");
  const current = document.getElementById("standup-current");
  const list = document.getElementById("standup-lines");
  panel.hidden = false;
  list.innerHTML = "";
  panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  let index = 0;
  const previousStates = rigs.map((r) => r.state);
  const step = () => {
    rigs.forEach((rig, i) => {
      if (previousStates[i] === "relax" || previousStates[i] === "idle") {
        rig.state = i === index ? "speaking" : "idle";
      }
    });
    if (index >= agents.length) {
      rigs.forEach((rig, i) => { rig.state = previousStates[i]; });
      current.textContent = "Stand-up terminé : l'équipe sait quoi faire.";
      standupTimer = null;
      updateHud();
      return;
    }
    const line = standupLine(index);
    current.textContent = "Stand-up · " + (index + 1) + "/" + agents.length + " — " + line;
    const li = document.createElement("li");
    li.textContent = line;
    list.appendChild(li);
    index += 1;
    standupTimer = setTimeout(step, 1600);
  };
  step();
});
document.getElementById("btn-close-standup").addEventListener("click", () => {
  document.getElementById("standup-panel").hidden = true;
});

// ---------------------------------------------------------------------------
// Équipe personnalisable
// ---------------------------------------------------------------------------
const teamPanel = document.getElementById("team-panel");
document.getElementById("btn-team").addEventListener("click", () => {
  teamPanel.hidden = !teamPanel.hidden;
  renderTeamEditor();
});
function renderTeamEditor() {
  const boxEl = document.getElementById("team-editor");
  boxEl.innerHTML = "";
  agents.forEach((agent, i) => {
    const row = document.createElement("div");
    row.className = "agent-form";
    row.innerHTML =
      '<input aria-label="Nom" data-field="name" value="' + esc(agent.name) + '">' +
      '<input aria-label="Rôle" data-field="role" value="' + esc(agent.role) + '">' +
      '<input aria-label="Couleur" data-field="color" type="color" value="' + esc(agent.color) + '">';
    row.querySelectorAll("input").forEach((input) => {
      input.addEventListener("input", () => { agents[i][input.dataset.field] = input.value; });
    });
    boxEl.appendChild(row);
  });
}
document.getElementById("btn-save-team").addEventListener("click", () => {
  localStorage.setItem("bureau-agents", JSON.stringify(agents));
  buildAgents();
  updateHud();
  toast("Équipe enregistrée.");
});
