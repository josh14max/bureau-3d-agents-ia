// ---------------------------------------------------------------------------
// Bureau 3D d'agents IA — scène 3D partagée (espace Muse + projet GitHub).
//
// Rendu calqué sur la vidéo de présentation de 22 s : île flottante dans les
// nuages, lumière douce et propre, palette turquoise / corail / bois clair,
// hologramme central sur table ronde, café au fond à gauche, salon avec
// canapé turquoise à gauche, jardin à droite (arbre, hamac, bassin à carpes,
// ping-pong), trois îlots de bureaux blancs à LED cyan, personnages détaillés
// en hoodies colorés. La nuit : hologramme violet, enseigne néon rose,
// aurore boréale au-dessus du jardin, lampes chaudes.
//
// Caméra libre à 360° (glisser au doigt ou à la souris, inertie, pince pour
// zoomer, torsion à deux doigts, molette, bouton 360°, survol cinéma, vues
// par zone). Les murs du fond et de gauche deviennent fantômes quand la
// caméra passe derrière eux.
// ---------------------------------------------------------------------------
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Postes de travail : [x, z, rotationY] — l'agent est assis face à son écran.
// Îlot ouest (6), îlot est (6), îlot sud (6), autour de l'hologramme central.
const DESKS = [
  [-10.15, 0.2, Math.PI / 2], [-10.15, 2.8, Math.PI / 2], [-10.15, 5.4, Math.PI / 2],
  [-6.85, 0.2, -Math.PI / 2], [-6.85, 2.8, -Math.PI / 2], [-6.85, 5.4, -Math.PI / 2],
  [6.85, 1.1, Math.PI / 2], [6.85, 3.7, Math.PI / 2], [6.85, 6.3, Math.PI / 2],
  [10.15, 1.1, -Math.PI / 2], [10.15, 3.7, -Math.PI / 2], [10.15, 6.3, -Math.PI / 2],
  [-2.6, 7.0, 0], [0, 7.0, 0], [2.6, 7.0, 0],
  [-2.6, 10.05, Math.PI], [0, 10.05, Math.PI], [2.6, 10.05, Math.PI],
];
// Places de détente : [x, z, rotationY, pose, hauteur d'assise].
// Canapé, poufs, tabourets du café, barista, hamac, banc du jardin, yoga,
// ping-pong, bord du bassin — comme dans la vidéo.
const RELAX = [
  [-14.55, -3.2, Math.PI / 2, "sit", 0.6], [-14.55, -1.5, Math.PI / 2, "sit", 0.6],
  [-14.55, 0.2, Math.PI / 2, "sit", 0.6],
  [-12.2, 1.9, -Math.PI / 2 + 0.35, "sit", 0.34], [-12.1, -4.7, -Math.PI / 2 - 0.3, "sit", 0.34],
  [-11.5, -6.5, Math.PI, "sit", 0.82], [-9.3, -6.5, Math.PI, "sit", 0.82],
  [-7.1, -6.5, Math.PI, "sit", 0.82], [-4.9, -6.5, Math.PI, "sit", 0.82],
  [-8.6, -9.3, 0, "stand", 0],
  [8.3, -6.1, 0.85, "lie", 0.8],
  [11.7, -5.7, 0, "sit", 0.56], [13.0, -5.7, 0, "sit", 0.56],
  [6.1, -3.5, 0.3, "stretch", 0], [6.1, -1.1, -0.2, "stretch", 0],
  [11.9, 0.6, Math.PI / 2, "stand", 0], [15.3, 0.6, -Math.PI / 2, "stand", 0],
  [10.7, -2.1, 2.5, "sit", 0.32],
];
const SKIN = ["#8d5a3b", "#f2c49b", "#c68863", "#6e452a", "#f7d7b5", "#a06a42",
  "#f2c49b", "#8d5a3b", "#f7d7b5", "#6e452a", "#c68863", "#f2c49b",
  "#a06a42", "#8d5a3b", "#f7d7b5", "#6e452a", "#c68863", "#f2c49b"];
const HAIR_STYLE = ["bun", "short", "long", "curly", "bob", "short", "long", "beard",
  "long", "curly", "ponytail", "short", "long", "beard", "long", "curly", "bun", "bob"];
const HAIR_COLOR = ["#241a12", "#3a2a1e", "#6b4423", "#17130f", "#ef7aa8", "#241a12",
  "#4a2f1d", "#17130f", "#c0392b", "#241a12", "#3a2a1e", "#6b4423",
  "#17130f", "#241a12", "#e8c476", "#17130f", "#241a12", "#f28bb4"];
const PANTS = ["#2e3a5c", "#374151", "#1f4d4a", "#4a3728", "#2e3a5c", "#5b4a68",
  "#374151", "#2e3a5c", "#6b3a4a", "#1f4d4a", "#4a3728", "#374151",
  "#2e3a5c", "#374151", "#5b4a68", "#2e3a5c", "#1f4d4a", "#374151"];

function mulberry(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createOffice(container, opts) {
  const agents = opts.agents;
  const getStates = opts.getStates;
  const getSelectedId = opts.getSelectedId;
  const onSelect = opts.onSelect;
  const onLabel = opts.onLabel || (() => {});
  let mode = opts.mode || "jour";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rand = mulberry(20261229);

  const renderer = new THREE.WebGLRenderer({
    antialias: true, alpha: true, powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  // Rendu logiciel (SwiftShader/llvmpipe) : on allège pour rester fluide.
  const gl = renderer.getContext();
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const glRenderer = debugInfo
    ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || "")
    : "";
  const softwareGL = /swiftshader|llvmpipe|software/i.test(glRenderer);
  if (softwareGL) renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = !softwareGL;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // ombres rafraîchies une frame sur deux
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = "none";
  renderer.domElement.style.display = "block";

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xbfe3f7, 58, 115);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 140);

  const hemi = new THREE.HemisphereLight(0xd8f0ff, 0xffe6c4, 0.92);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2da, 2.25);
  sun.position.set(14, 20, 10);
  sun.castShadow = !softwareGL;
  const shadowSize = container.clientWidth < 700 ? 1024 : 1536;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.camera.left = -24; sun.shadow.camera.right = 24;
  sun.shadow.camera.top = 24; sun.shadow.camera.bottom = -24;
  sun.shadow.camera.far = 55;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbfe8ff, 0.5);
  fill.position.set(-12, 8, 14);
  scene.add(fill);
  const neonMagenta = new THREE.PointLight(0xff2fb3, 0, 40, 1.7);
  neonMagenta.position.set(-13, 6, 4);
  const neonCyan = new THREE.PointLight(0x22d3ee, 0, 40, 1.7);
  neonCyan.position.set(13, 6, 0);
  const warmLights = [];
  for (const [x, y, z] of [[-8.6, 3.1, -8.2], [-13.6, 2.6, -1.5], [11.5, 3.0, -5.5], [0, 3.2, 6.5]]) {
    const pl = new THREE.PointLight(0xffc37a, 0, 13, 1.8);
    pl.position.set(x, y, z);
    warmLights.push(pl);
  }
  const nightLights = [neonMagenta, neonCyan, ...warmLights];

  // ---- Matériaux partagés + thèmes jour/nuit/néon
  const matCache = new Map();
  function M(color, roughness = 0.8, metalness = 0) {
    const key = color + "|" + roughness + "|" + metalness;
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      matCache.set(key, m);
    }
    return m;
  }
  const themed = []; // [material, jour, nuit, neon]
  function themedMat(jour, nuit, neon, roughness = 0.85) {
    const m = new THREE.MeshStandardMaterial({ color: jour, roughness });
    themed.push([m, jour, nuit, neon]);
    return m;
  }
  function add(parent, mesh, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  }
  const geoCache = new Map();
  function geo(key, make) {
    let g = geoCache.get(key);
    if (!g) { g = make(); geoCache.set(key, g); }
    return g;
  }
  function B(w, h, d, color, rough = 0.8) {
    const m = new THREE.Mesh(
      geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), M(color, rough));
    m.receiveShadow = true;
    return m;
  }
  function RB(w, h, d, color, r = 0.06, rough = 0.75) {
    const m = new THREE.Mesh(
      geo(`r${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r)), M(color, rough));
    m.receiveShadow = true;
    return m;
  }
  function CYL(rt, rb, h, color, seg = 14, rough = 0.75) {
    const m = new THREE.Mesh(
      geo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)),
      M(color, rough));
    m.receiveShadow = true;
    return m;
  }
  function SPH(r, color, rough = 0.8) {
    const m = new THREE.Mesh(
      geo(`s${r}`, () => new THREE.SphereGeometry(r, 14, 10)), M(color, rough));
    m.receiveShadow = true;
    return m;
  }
  function CAP(r, len, color, rough = 0.75) {
    const m = new THREE.Mesh(
      geo(`k${r},${len}`, () => new THREE.CapsuleGeometry(r, len, 3, 10)), M(color, rough));
    return m;
  }

  // ---- Textures canvas (sol bois, écrans, écran salon, menu, marbre)
  function canvasTex(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    if (g) draw(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  const floorTex = canvasTex(512, 512, (g) => {
    g.fillStyle = "#d3a26e"; g.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 8; row++) {
      g.fillStyle = row % 2 ? "#c99a63" : "#dda977";
      g.fillRect(0, row * 64, 512, 64);
      g.fillStyle = "rgba(140,95,50,0.28)";
      g.fillRect(0, row * 64, 512, 2);
      const joint = (row * 197) % 512;
      g.fillRect(joint, row * 64, 2, 64);
      g.strokeStyle = "rgba(160,110,60,0.16)";
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        const y = row * 64 + 12 + i * 14;
        g.moveTo(0, y);
        g.bezierCurveTo(150, y + 3, 340, y - 3, 512, y + 2);
        g.stroke();
      }
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3.2, 2.1);

  const screenTexCache = new Map();
  function screenTex(variant, accent) {
    const cacheKey = variant + "|" + accent;
    if (screenTexCache.has(cacheKey)) return screenTexCache.get(cacheKey);
    const tex = canvasTex(256, 160, (g) => {
      const grad = g.createLinearGradient(0, 0, 256, 160);
      if (variant === 2) { grad.addColorStop(0, "#7c3aed"); grad.addColorStop(0.55, "#ec4899"); grad.addColorStop(1, "#f59e0b"); }
      else if (variant === 3) { grad.addColorStop(0, "#0e3a4a"); grad.addColorStop(1, "#146b7a"); }
      else { grad.addColorStop(0, "#0b2a3d"); grad.addColorStop(1, "#0e4a5e"); }
      g.fillStyle = grad; g.fillRect(0, 0, 256, 160);
      g.fillStyle = "rgba(255,255,255,0.14)"; g.fillRect(0, 0, 256, 20);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = ["#ff6b5e", "#ffc53d", "#2ec4b6"][i];
        g.beginPath(); g.arc(14 + i * 16, 10, 4.5, 0, Math.PI * 2); g.fill();
      }
      if (variant === 1) {
        // Graphique en barres + courbe
        const cols = ["#2ec4b6", "#4da3ff", "#ffc53d", "#ef7aa8", "#7bc950"];
        for (let i = 0; i < 7; i++) {
          const h = 34 + ((i * 37) % 62);
          g.fillStyle = cols[i % cols.length];
          g.fillRect(22 + i * 31, 142 - h, 19, h);
        }
        g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.beginPath();
        for (let i = 0; i <= 6; i++) {
          const x = 31 + i * 31, y = 118 - ((i * 29) % 66);
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      } else if (variant === 3) {
        // Bulles de discussion
        for (let i = 0; i < 5; i++) {
          const left = i % 2 === 0;
          g.fillStyle = left ? "rgba(255,255,255,0.88)" : accent;
          const w = 92 + (i * 23) % 52;
          const x = left ? 16 : 240 - w;
          g.beginPath(); g.roundRect(x, 32 + i * 25, w, 17, 8); g.fill();
        }
      } else {
        // Code coloré
        const cols = [accent, "#9be7ff", "#f5f2ff", "#ffd479", "#7be0a3"];
        for (let i = 0; i < 9; i++) {
          let x = 16 + (i % 3) * 20;
          const y = 36 + i * 13;
          for (let s = 0; s < 3; s++) {
            const w = 26 + ((i * 41 + s * 53) % 58);
            g.fillStyle = cols[(i + s) % cols.length];
            g.globalAlpha = 0.92;
            g.beginPath(); g.roundRect(x, y, w, 6, 3); g.fill();
            x += w + 10;
            if (x > 218) break;
          }
        }
        g.globalAlpha = 1;
      }
    });
    screenTexCache.set(cacheKey, tex);
    return tex;
  }
  const loungeTex = canvasTex(512, 300, (g) => {
    const grad = g.createLinearGradient(0, 0, 512, 300);
    grad.addColorStop(0, "#0b2a3d"); grad.addColorStop(1, "#123f57");
    g.fillStyle = grad; g.fillRect(0, 0, 512, 300);
    const bubbles = [
      [90, 110, 52, "#2ec4b6"], [185, 80, 34, "#4da3ff"], [255, 140, 62, "#22d3ee"],
      [360, 90, 40, "#ef7aa8"], [435, 160, 54, "#ff8a5e"], [150, 215, 30, "#ffc53d"],
      [330, 225, 34, "#7bc950"], [455, 60, 22, "#9be7ff"], [60, 240, 24, "#8b7cf6"],
    ];
    g.strokeStyle = "rgba(155,231,255,0.5)"; g.lineWidth = 2;
    for (let i = 0; i < bubbles.length - 1; i++) {
      g.beginPath();
      g.moveTo(bubbles[i][0], bubbles[i][1]);
      g.lineTo(bubbles[i + 1][0], bubbles[i + 1][1]);
      g.stroke();
    }
    for (const [x, y, r, col] of bubbles) {
      const rg = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      rg.addColorStop(0, "rgba(255,255,255,0.95)");
      rg.addColorStop(0.35, col);
      rg.addColorStop(1, "rgba(10,40,60,0.25)");
      g.fillStyle = rg;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  });
  const menuTex = canvasTex(256, 320, (g) => {
    g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 256, 320);
    g.fillStyle = "#0e7c86"; g.fillRect(0, 0, 256, 56);
    g.fillStyle = "#ffffff"; g.font = "800 30px system-ui, sans-serif";
    g.textAlign = "center"; g.fillText("CAFÉ", 128, 39);
    const items = ["#ff6b5e", "#2ec4b6", "#ffc53d", "#ef7aa8", "#4da3ff", "#7bc950"];
    items.forEach((col, i) => {
      const y = 92 + i * 37;
      g.fillStyle = col;
      g.beginPath(); g.arc(38, y - 6, 11, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(30,50,60,0.75)";
      g.beginPath(); g.roundRect(62, y - 12, 104 - (i % 3) * 18, 9, 4); g.fill();
      g.beginPath(); g.roundRect(62, y + 2, 66, 7, 3); g.fill();
      g.fillStyle = "#e8930c";
      g.beginPath(); g.roundRect(198, y - 12, 34, 12, 6); g.fill();
    });
  });
  const marbleTex = canvasTex(256, 256, (g) => {
    g.fillStyle = "#f7f5f0"; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(150,160,170,0.35)"; g.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      let x = rand() * 256, y = 0;
      g.moveTo(x, y);
      while (y < 256) { y += 26 + rand() * 30; x += (rand() - 0.5) * 56; g.lineTo(x, y); }
      g.stroke();
    }
  });
  const softTex = canvasTex(64, 64, (g) => {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.4, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  });

  const office = new THREE.Group();
  scene.add(office);
  const anim = {
    plants: [], backWalls: [], leftWalls: [], steam: [], ripples: [],
    ledMats: [], stringMat: null, glassMat: null, neonSign: null,
  };
  function fadeable(mesh, bucket) {
    mesh.material = mesh.material.clone();
    mesh.material.transparent = true;
    bucket.push(mesh);
    return mesh;
  }

  // ---- Ciel : nuages + îlots flottants le jour, étoiles/lune/aurore la nuit
  const dayGroup = new THREE.Group();
  const nightGroup = new THREE.Group();
  scene.add(dayGroup, nightGroup);
  const clouds = [];
  function cloud(x, y, z, s, parent, opacity = 0.95) {
    const g = new THREE.Group();
    const cm = new THREE.MeshStandardMaterial({
      color: "#ffffff", roughness: 1,
      transparent: opacity < 0.9, opacity,
    });
    const n = 4 + Math.floor(rand() * 2);
    for (let i = 0; i < n; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.9 + rand() * 0.9, 16, 12), cm);
      puff.position.set((i - n / 2) * 1.05 + rand() * 0.4, rand() * 0.45, (rand() - 0.5) * 1.1);
      puff.scale.y = 0.52;
      g.add(puff);
    }
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    parent.add(g);
    clouds.push(g);
    return g;
  }
  // Nuages sous l'île et autour, comme dans la vidéo
  cloud(-18, -7.0, 11, 1.25, dayGroup, 0.92); cloud(17, -7.6, 12, 1.45, dayGroup, 0.92);
  cloud(0, -9.4, 15, 1.6, dayGroup, 0.92); cloud(-25, -5.0, -2, 1.15, dayGroup, 0.9);
  cloud(26, -5.6, -4, 1.2, dayGroup, 0.9); cloud(-11, -8.4, -15, 1.4, dayGroup, 0.9);
  cloud(13, -8.8, -16, 1.45, dayGroup, 0.9);
  cloud(-27, 6, -27, 1.7, dayGroup, 0.85); cloud(25, 8, -29, 1.9, dayGroup, 0.85);
  // Nuages de nuit, plus sombres, sous l'île
  const nightClouds = new THREE.Group();
  nightGroup.add(nightClouds);
  for (const [x, y, z, s] of [[-18, -7.2, 11, 1.25], [17, -7.8, 12, 1.45], [0, -9.6, 15, 1.6], [-25, -5.2, -2, 1.15], [26, -5.8, -4, 1.2]]) {
    const g = cloud(x, y, z, s, nightClouds, 0.9);
    g.traverse((o) => { if (o.isMesh) o.material.color.set("#2a3a6e"); });
  }
  function miniIsland(x, y, z, s) {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(
      new THREE.ConeGeometry(1.7, 2.4, 7),
      M("#8a97a8", 0.95),
    );
    rock.rotation.x = Math.PI;
    rock.position.y = -1.2;
    g.add(rock);
    add(g, CYL(1.85, 1.6, 0.4, "#57b06a", 24, 0.95), 0, 0.1, 0);
    add(g, CYL(0.14, 0.2, 1.1, "#7a5230", 10), 0.2, 0.8, 0);
    for (const [lx, ly, lz, r] of [[0.2, 1.8, 0, 0.85], [-0.45, 1.45, 0.25, 0.55], [0.8, 1.5, -0.2, 0.6]]) {
      add(g, SPH(r, "#3f9e57", 0.95), lx, ly, lz);
    }
    add(g, RB(0.8, 0.6, 0.7, "#ffffff", 0.05), -0.85, 0.55, -0.4);
    add(g, B(0.95, 0.12, 0.85, "#ff8a5e"), -0.85, 0.92, -0.4);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    dayGroup.add(g);
    return g;
  }
  const mini1 = miniIsland(-27, 3.5, -20, 1.5);
  const mini2 = miniIsland(28, 5.5, -22, 1.15);
  // Étoiles + lune + aurore boréale (nuit et néon)
  {
    const pts = [];
    for (let i = 0; i < 420; i++) {
      pts.push((rand() - 0.5) * 110, 4 + rand() * 34, -26 - rand() * 30);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.5, map: softTex, transparent: true, depthWrite: false, color: 0xdceaff,
    }));
    nightGroup.add(stars);
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 24, 18),
      new THREE.MeshStandardMaterial({ color: "#f7ead0", emissive: "#e8d5a8", emissiveIntensity: 0.9 }),
    );
    moon.position.set(-24, 15, -34);
    nightGroup.add(moon);
  }
  const auroras = [];
  function aurora(x, y, z, w, h, pink) {
    const tex = canvasTex(512, 128, (g) => {
      for (let px = 0; px < 512; px += 3) {
        const wave = Math.sin(px * 0.02) * 16 + Math.sin(px * 0.007) * 24;
        const grad = g.createLinearGradient(0, 14 + wave, 0, 124);
        grad.addColorStop(0, "rgba(46,255,190,0)");
        grad.addColorStop(0.3, pink ? "rgba(255,80,200,0.5)" : "rgba(46,255,190,0.5)");
        grad.addColorStop(0.62, "rgba(64,220,190,0.34)");
        grad.addColorStop(0.85, "rgba(90,140,255,0.22)");
        grad.addColorStop(1, "rgba(90,140,255,0)");
        g.fillStyle = grad;
        g.fillRect(px, 0, 3, 128);
      }
    });
    tex.wrapS = THREE.RepeatWrapping;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: tex, transparent: true, opacity: 0.75, depthWrite: false,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.rotation.x = 0.16;
    nightGroup.add(mesh);
    auroras.push(mesh);
    return mesh;
  }
  aurora(13, 11.8, -31, 58, 13, false); // au-dessus du jardin, comme la vidéo
  aurora(-18, 13.5, -34, 46, 11, true);

  // ---- Île flottante : dalle blanche, bande turquoise, coque, propulseurs
  const slabMat = themedMat("#f4f7f7", "#8fa3c8", "#7a6cc9", 0.6);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(33.6, 0.85, 22.2, 4, 0.34), slabMat);
  slab.position.y = -0.48;
  slab.receiveShadow = true;
  office.add(slab);
  const stripe = new THREE.Mesh(
    new RoundedBoxGeometry(33.0, 0.42, 21.6, 3, 0.2),
    themedMat("#14b8c4", "#0e7c9c", "#ff2fb3", 0.45),
  );
  stripe.position.y = -1.08;
  office.add(stripe);
  const hull = new THREE.Mesh(
    new RoundedBoxGeometry(29.5, 1.15, 18.6, 3, 0.4),
    themedMat("#e8efef", "#6d7fa8", "#5b4a9e", 0.65),
  );
  hull.position.y = -1.82;
  office.add(hull);
  const keel = new THREE.Mesh(
    new RoundedBoxGeometry(21, 1.0, 12.5, 3, 0.45),
    themedMat("#d7e4e4", "#55688f", "#45357d", 0.7),
  );
  keel.position.y = -2.75;
  office.add(keel);
  const thrusterGlowMats = [];
  for (const [tx, tz] of [[-13.5, 8.6], [13.5, 8.6], [-13.5, -8.6], [13.5, -8.6], [0, 9.4], [0, -9.4]]) {
    const pod = new THREE.Group();
    pod.position.set(tx, -1.9, tz);
    pod.rotation.z = tx === 0 ? 0 : (tx > 0 ? -0.32 : 0.32);
    pod.rotation.x = tz > 0 ? 0.3 : -0.3;
    add(pod, RB(2.4, 1.5, 2.4, "#eef4f4", 0.28, 0.55), 0, 0, 0);
    add(pod, RB(2.5, 0.34, 2.5, "#14b8c4", 0.12, 0.45), 0, -0.55, 0);
    const glowMat = new THREE.MeshBasicMaterial({ color: "#5ee7f2", transparent: true, opacity: 0.9 });
    thrusterGlowMats.push(glowMat);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.95, 0.3, 20), glowMat);
    glow.position.y = -0.95;
    pod.add(glow);
    office.add(pod);
  }
  // Petites lumières le long du bord avant de la dalle
  const edgeLightMat = new THREE.MeshBasicMaterial({ color: "#ffd9a0", transparent: true, opacity: 0.25 });
  for (let i = 0; i < 11; i++) {
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.09, 0.06), edgeLightMat);
    dot.position.set(-15 + i * 3, -0.42, 11.12);
    office.add(dot);
  }

  // Sol bois clair
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(32.9, 0.16, 21.5),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 }),
  );
  floor.position.y = -0.04;
  floor.receiveShadow = true;
  office.add(floor);

  // ---- Garde-corps en verre + montants blancs (avant et côtés)
  anim.glassMat = new THREE.MeshBasicMaterial({
    color: "#a8dcf2", transparent: true, opacity: 0.2,
    side: THREE.DoubleSide, depthWrite: false,
  });
  function railing(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const g = new THREE.Group();
    g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    g.rotation.y = -ang;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len, 0.95, 0.05), anim.glassMat);
    glass.position.y = 0.58;
    glass.renderOrder = 3;
    g.add(glass);
    add(g, B(len, 0.09, 0.14, "#ffffff", 0.4), 0, 1.1, 0);
    add(g, B(len, 0.14, 0.18, "#ffffff", 0.4), 0, 0.07, 0);
    const posts = Math.max(2, Math.round(len / 3.2));
    for (let i = 0; i <= posts; i++) {
      add(g, B(0.11, 1.14, 0.11, "#ffffff", 0.4), -len / 2 + (i / posts) * len, 0.57, 0);
    }
    office.add(g);
    return g;
  }
  railing(-16.3, 10.55, 16.3, 10.55);          // avant
  railing(16.3, 10.55, 16.3, -6.5);            // droite
  railing(-16.3, 10.55, -16.3, 3.2);           // gauche avant
  railing(4.6, -10.55, 16.3, -10.55);          // fond jardin (bas, sous pergola)

  // ---- Plantes : monstera, buissons, fleurs, lianes
  const GREENS = ["#2f9e57", "#3cb97f", "#27854a", "#57b06a", "#1f7a44"];
  function bush(parent, x, y, z, s = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const n = 3 + Math.floor(rand() * 2);
    for (let i = 0; i < n; i++) {
      const r = (0.42 + rand() * 0.34) * s;
      const leaf = SPH(r, GREENS[Math.floor(rand() * GREENS.length)], 0.95);
      leaf.position.set((rand() - 0.5) * 0.9 * s, r * 0.75 + rand() * 0.35 * s, (rand() - 0.5) * 0.9 * s);
      leaf.scale.y = 0.82;
      g.add(leaf);
    }
    parent.add(g);
    anim.plants.push(g);
    return g;
  }
  function pottedPlant(x, z, s = 1, potColor = "#ffffff") {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    add(g, CYL(0.34 * s, 0.26 * s, 0.52 * s, potColor, 16, 0.7), 0, 0.26 * s, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rand() * 0.4;
      const leaf = SPH(0.3 * s, GREENS[i % GREENS.length], 0.9);
      leaf.scale.set(1, 0.32, 1.7);
      leaf.position.set(Math.cos(a) * 0.34 * s, (0.78 + rand() * 0.4) * s, Math.sin(a) * 0.34 * s);
      leaf.rotation.set(Math.sin(a) * 0.7, -a, Math.cos(a) * 0.7);
      g.add(leaf);
      const stem = CYL(0.025 * s, 0.035 * s, 0.6 * s, "#27854a", 6);
      stem.position.set(Math.cos(a) * 0.16 * s, 0.62 * s, Math.sin(a) * 0.16 * s);
      stem.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      g.add(stem);
    }
    office.add(g);
    anim.plants.push(g);
    return g;
  }
  function flowers(parent, x, y, z, s = 1) {
    const cols = ["#ef7aa8", "#ffc53d", "#ff6b5e", "#ffffff", "#c084fc"];
    for (let i = 0; i < 7; i++) {
      const f = SPH(0.075 * s, cols[i % cols.length], 0.7);
      f.position.set(x + (rand() - 0.5) * 0.8 * s, y + rand() * 0.22 * s, z + (rand() - 0.5) * 0.8 * s);
      parent.add(f);
    }
  }
  function vine(x, y, z, len = 1.6) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const n = Math.floor(len / 0.32);
    for (let i = 0; i < n; i++) {
      const leaf = SPH(0.13 + rand() * 0.07, GREENS[i % GREENS.length], 0.95);
      leaf.position.set(Math.sin(i * 1.4) * 0.12, -i * 0.32, Math.cos(i * 1.1) * 0.1);
      leaf.scale.y = 0.75;
      g.add(leaf);
    }
    office.add(g);
    anim.plants.push(g);
    return g;
  }
  function planter(x, z, w, d, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    add(g, RB(w, 0.55, d, "#ffffff", 0.08, 0.65), 0, 0.28, 0);
    add(g, B(w - 0.16, 0.1, d - 0.16, "#4a3728", 1), 0, 0.56, 0);
    const n = Math.max(2, Math.round(w / 1.15));
    for (let i = 0; i < n; i++) {
      bush(g, -w / 2 + 0.45 + (i / Math.max(1, n - 1)) * (w - 0.9), 0.55, (rand() - 0.5) * (d - 0.5), 0.85);
    }
    flowers(g, 0, 1.05, 0, Math.min(w, 2.2));
    office.add(g);
    return g;
  }

  // ---- Mur du café (fond gauche) + baies vitrées centrales
  const wallMat = () => themedMat("#f7f3ea", "#7d8fb8", "#6d5aa8", 0.9);
  {
    const back = new THREE.Mesh(new THREE.BoxGeometry(12.4, 3.7, 0.32), wallMat());
    back.castShadow = true; back.receiveShadow = true;
    add(office, fadeable(back, anim.backWalls), -9.6, 1.85, -10.5);
    const trim = B(12.4, 0.22, 0.46, "#14b8c4", 0.5);
    add(office, fadeable(trim, anim.backWalls), -9.6, 3.78, -10.5);
    // Baies vitrées au centre du fond (vue sur les nuages)
    for (let i = 0; i < 3; i++) {
      const gx = -1.9 + i * 2.75;
      const pane = new THREE.Mesh(new THREE.BoxGeometry(2.55, 3.55, 0.07), anim.glassMat);
      pane.renderOrder = 3;
      add(office, fadeable(pane, anim.backWalls), gx, 1.8, -10.5);
      const frameT = B(2.7, 0.16, 0.2, "#ffffff", 0.4);
      add(office, fadeable(frameT, anim.backWalls), gx, 3.64, -10.5);
      const frameL = B(0.14, 3.6, 0.18, "#ffffff", 0.4);
      add(office, fadeable(frameL, anim.backWalls), gx - 1.32, 1.8, -10.5);
    }
    const frameR = B(0.14, 3.6, 0.18, "#ffffff", 0.4);
    add(office, fadeable(frameR, anim.backWalls), 4.35, 1.8, -10.5);
  }
  // Mur du salon (gauche) : lattes de bois + grand écran à bulles
  {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.7, 8.6), wallMat());
    wall.castShadow = true; wall.receiveShadow = true;
    add(office, fadeable(wall, anim.leftWalls), -16.45, 1.85, -1.5);
    for (let i = 0; i < 13; i++) {
      const slat = B(0.1, 3.5, 0.34, i % 2 ? "#c98d54" : "#b57e3e", 0.85);
      add(office, fadeable(slat, anim.leftWalls), -16.24, 1.78, -5.3 + i * 0.64);
    }
    const screenFrame = RB(0.14, 2.5, 4.6, "#17303d", 0.05, 0.4);
    add(office, fadeable(screenFrame, anim.leftWalls), -16.12, 2.05, -1.5);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.35, 2.28),
      new THREE.MeshBasicMaterial({ map: loungeTex }),
    );
    screen.rotation.y = Math.PI / 2;
    add(office, fadeable(screen, anim.leftWalls), -16.03, 2.05, -1.5);
    // Enseigne néon rose au-dessus du café (visible la nuit, comme la vidéo)
    const neonTex = canvasTex(512, 128, (g) => {
      g.font = "italic 800 72px system-ui, sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle";
      g.shadowColor = "#ff2fb3"; g.shadowBlur = 30;
      g.strokeStyle = "#ff7ad9"; g.lineWidth = 4;
      g.strokeText("Bureau 3D", 256, 64);
      g.shadowBlur = 12;
      g.strokeStyle = "#ffe3f7";
      g.strokeText("Bureau 3D", 256, 64);
    });
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({
      map: neonTex, transparent: true, opacity: 0, depthWrite: false,
    }));
    sign.scale.set(6.6, 1.65, 1);
    sign.position.set(-11.8, 4.7, -9.9);
    office.add(sign);
    anim.neonSign = sign;
  }

  // ---- Café : comptoir, étagères, machine espresso, vitrine, tabourets corail
  {
    const cafe = new THREE.Group();
    office.add(cafe);
    // Comptoir
    add(cafe, RB(9.6, 1.02, 1.05, "#c98d54", 0.07, 0.8), -8.6, 0.51, -8.15);
    add(cafe, RB(9.6, 0.62, 0.08, "#14b8c4", 0.03, 0.55), -8.6, 0.42, -7.6);
    add(cafe, RB(10.0, 0.13, 1.35, "#ffffff", 0.05, 0.45), -8.6, 1.09, -8.15);
    // Meuble arrière + étagères avec tasses et bocaux
    add(cafe, RB(9.6, 0.95, 0.7, "#8a6a4a", 0.06, 0.8), -8.6, 0.48, -9.85);
    add(cafe, RB(9.8, 0.1, 0.85, "#ffffff", 0.04, 0.5), -8.6, 1.0, -9.85);
    for (const sy of [2.05, 2.75]) {
      add(cafe, B(7.6, 0.09, 0.5, "#c98d54", 0.8), -9.4, sy, -10.18);
      const cols = ["#2ec4b6", "#ff8a5e", "#ffc53d", "#ef7aa8", "#ffffff", "#4da3ff"];
      for (let i = 0; i < 11; i++) {
        const ix = -12.9 + i * 0.68;
        if (i % 3 === 2) {
          add(cafe, CYL(0.13, 0.13, 0.34, cols[i % cols.length], 12, 0.5), ix, sy + 0.22, -10.18);
          add(cafe, CYL(0.14, 0.14, 0.06, "#8a6a4a", 12), ix, sy + 0.42, -10.18);
        } else {
          add(cafe, CYL(0.11, 0.09, 0.2, cols[i % cols.length], 12, 0.5), ix, sy + 0.15, -10.18);
        }
      }
    }
    // Menu encadré
    add(cafe, RB(1.25, 1.6, 0.09, "#c98d54", 0.04, 0.7), -4.6, 2.35, -10.28);
    const menu = new THREE.Mesh(
      new THREE.PlaneGeometry(1.08, 1.42),
      new THREE.MeshBasicMaterial({ map: menuTex }),
    );
    add(cafe, menu, -4.6, 2.35, -10.22);
    // Machine espresso
    const machine = new THREE.Group();
    machine.position.set(-11.6, 1.05, -9.8);
    add(machine, RB(1.5, 0.85, 0.75, "#3a4452", 0.08, 0.35), 0, 0.43, 0);
    add(machine, RB(1.3, 0.3, 0.6, "#c7d2dc", 0.05, 0.3), 0, 0.95, 0);
    for (const mx of [-0.38, 0.38]) {
      add(machine, CYL(0.09, 0.09, 0.22, "#222a33", 10, 0.4), mx, 0.28, 0.42);
      add(machine, CYL(0.1, 0.08, 0.14, "#ffffff", 12, 0.5), mx, 0.08, 0.44);
    }
    cafe.add(machine);
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Sprite(new THREE.SpriteMaterial({
        map: softTex, transparent: true, opacity: 0.3, depthWrite: false,
      }));
      puff.position.set(-11.6, 2.3, -9.7);
      puff.scale.set(0.3, 0.3, 1);
      puff.userData.phase = i / 6;
      puff.userData.x = -11.6;
      puff.userData.y = 2.25;
      puff.userData.z = -9.7;
      cafe.add(puff);
      anim.steam.push(puff);
    }
    // Vitrine à pâtisseries + cagettes de fruits sur le comptoir
    const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.62, 0.8), anim.glassMat);
    caseGlass.renderOrder = 3;
    add(cafe, caseGlass, -6.2, 1.48, -8.2);
    add(cafe, RB(2.1, 0.1, 0.9, "#ffffff", 0.03, 0.5), -6.2, 1.2, -8.2);
    const pastryCols = ["#ff8a5e", "#ef7aa8", "#ffc53d", "#7bc950", "#c084fc", "#ff6b5e"];
    for (let i = 0; i < 6; i++) {
      add(cafe, SPH(0.14, pastryCols[i], 0.6), -6.95 + i * 0.3, 1.36, -8.2 + (i % 2) * 0.22 - 0.11);
    }
    for (const [fx, cols] of [[-9.9, ["#ff6b5e", "#ffc53d", "#7bc950"]], [-4.6, ["#ff8a5e", "#ef7aa8", "#ffc53d"]]]) {
      add(cafe, RB(1.15, 0.3, 0.75, "#b57e3e", 0.04, 0.85), fx, 1.31, -8.15);
      for (let i = 0; i < 6; i++) {
        add(cafe, SPH(0.13, cols[i % 3], 0.55), fx - 0.38 + (i % 3) * 0.38, 1.52, -8.32 + Math.floor(i / 3) * 0.34);
      }
    }
    // Tasses sur le comptoir
    for (const mx of [-12.6, -8.1, -5.6]) {
      add(cafe, CYL(0.11, 0.09, 0.18, "#ffffff", 12, 0.5), mx, 1.25, -7.85);
    }
    // Suspensions corail au-dessus du comptoir
    anim.stringMat = new THREE.MeshStandardMaterial({
      color: "#ffd9a0", emissive: "#ffb020", emissiveIntensity: 0.12, roughness: 0.6,
    });
    for (const px of [-11.8, -8.6, -5.4]) {
      add(cafe, CYL(0.02, 0.02, 1.0, "#3a4452", 6), px, 3.6, -8.15);
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.5, 20, 1, true),
        M("#ff8a5e", 0.6),
      );
      shade.material = shade.material.clone();
      shade.material.side = THREE.DoubleSide;
      add(cafe, shade, px, 3.05, -8.15);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), anim.stringMat);
      add(cafe, bulb, px, 2.88, -8.15);
    }
    // Tabourets corail
    for (const sx of [-11.5, -9.3, -7.1, -4.9]) {
      add(cafe, CYL(0.42, 0.42, 0.14, "#ff8a5e", 20, 0.6), sx, 0.86, -6.5);
      add(cafe, CYL(0.05, 0.05, 0.8, "#c7d2dc", 10, 0.35), sx, 0.42, -6.5);
      add(cafe, CYL(0.34, 0.38, 0.06, "#c7d2dc", 20, 0.35), sx, 0.04, -6.5);
      const foot = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 24), M("#c7d2dc", 0.35));
      add(cafe, foot, sx, 0.3, -6.5, Math.PI / 2);
    }
    pottedPlant(-14.9, -6.2, 1.25);
    pottedPlant(-3.6, -6.4, 1.0, "#ff8a5e");
  }

  // ---- Salon : canapé turquoise, coussins corail/jaune, poufs, bibliothèque
  {
    const salon = new THREE.Group();
    office.add(salon);
    const rug = CYL(3.1, 3.1, 0.05, "#ffb59d", 36, 0.95);
    rug.scale.set(0.82, 1, 1.25);
    rug.castShadow = false;
    add(salon, rug, -13.1, 0.03, -1.5);
    const rugIn = CYL(2.55, 2.55, 0.055, "#fff3e4", 36, 0.95);
    rugIn.scale.set(0.82, 1, 1.25);
    rugIn.castShadow = false;
    add(salon, rugIn, -13.1, 0.035, -1.5);
    // Canapé (longueur le long de z, face à +x)
    add(salon, RB(1.35, 0.55, 5.7, "#17b3a6", 0.16, 0.9), -14.75, 0.42, -1.5);
    add(salon, RB(0.4, 1.15, 5.7, "#119e92", 0.16, 0.9), -15.35, 0.95, -1.5);
    for (const az of [-4.35, 1.35]) {
      add(salon, RB(1.4, 0.85, 0.42, "#119e92", 0.16, 0.9), -14.75, 0.68, az);
    }
    for (let i = 0; i < 3; i++) {
      add(salon, RB(1.15, 0.22, 1.7, "#25c2b2", 0.1, 0.92), -14.65, 0.72, -3.25 + i * 1.75);
    }
    const cushionCols = ["#ff8a5e", "#ffc53d", "#ff6b5e", "#fff3e4"];
    cushionCols.forEach((col, i) => {
      const c = RB(0.2, 0.66, 0.66, col, 0.1, 0.95);
      add(salon, c, -15.02, 1.02, -3.9 + i * 1.55, 0, 0, -0.22);
    });
    // Table basse ronde + livres + tasse
    add(salon, CYL(0.95, 0.95, 0.09, "#c98d54", 28, 0.65), -12.7, 0.46, -1.5);
    add(salon, CYL(0.09, 0.14, 0.44, "#8a6a4a", 12), -12.7, 0.22, -1.5);
    add(salon, RB(0.55, 0.07, 0.4, "#2ec4b6", 0.02), -12.85, 0.55, -1.7, 0, 0.4);
    add(salon, RB(0.48, 0.06, 0.35, "#ff8a5e", 0.02), -12.82, 0.61, -1.68, 0, 0.15);
    add(salon, CYL(0.1, 0.085, 0.16, "#ffffff", 12, 0.5), -12.35, 0.59, -1.15);
    // Poufs turquoise et jaune
    for (const [bx, bz, col] of [[-12.2, 1.9, "#17b3a6"], [-12.1, -4.7, "#ffc53d"]]) {
      const bean = SPH(0.78, col, 0.95);
      bean.scale.set(1, 0.55, 1);
      add(salon, bean, bx, 0.34, bz);
      const dent = SPH(0.5, col, 0.95);
      dent.scale.set(1, 0.4, 1);
      add(salon, dent, bx, 0.58, bz);
    }
    // Lampadaire + bibliothèque
    add(salon, CYL(0.05, 0.05, 2.3, "#8a6a4a", 8), -15.3, 1.15, 2.4);
    add(salon, CYL(0.34, 0.4, 0.07, "#8a6a4a", 16), -15.3, 0.04, 2.4);
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.46, 0.58, 18, 1, true),
      new THREE.MeshStandardMaterial({
        color: "#fff3e4", emissive: "#ffb020", emissiveIntensity: 0.1,
        side: THREE.DoubleSide, roughness: 0.9,
      }),
    );
    add(salon, lampShade, -15.3, 2.45, 2.4);
    anim.stringMat = anim.stringMat || lampShade.material;
    const shelf = new THREE.Group();
    shelf.position.set(-15.7, 0, 4.6);
    shelf.rotation.y = Math.PI / 2;
    for (let lvl = 0; lvl < 3; lvl++) {
      add(shelf, B(2.3, 0.09, 0.42, "#c98d54", 0.8), 0, 0.45 + lvl * 0.78, 0);
      const cols = ["#ff6b5e", "#2ec4b6", "#ffc53d", "#8b7cf6", "#ef7aa8", "#4da3ff"];
      for (let b = 0; b < 8; b++) {
        const h = 0.44 + ((b * 13 + lvl * 7) % 10) / 55;
        add(shelf, B(0.17, h, 0.3, cols[(b + lvl) % cols.length]), -0.92 + b * 0.26, 0.5 + lvl * 0.78 + h / 2, 0);
      }
    }
    add(shelf, B(0.09, 2.3, 0.42, "#c98d54", 0.8), -1.2, 1.15, 0);
    add(shelf, B(0.09, 2.3, 0.42, "#c98d54", 0.8), 1.2, 1.15, 0);
    salon.add(shelf);
    pottedPlant(-15.2, -6.3, 1.35, "#ff8a5e");
    pottedPlant(-11.2, 3.4, 1.0);
  }

  // ---- Jardin : pergola végétalisée, arbre, hamac, bassin, ping-pong, yoga
  let hammockMesh = null;
  let pingBall = null;
  const pingPaddles = [];
  const koi = [];
  {
    const garden = new THREE.Group();
    office.add(garden);
    // Pelouse du jardin
    const grass = RB(11.4, 0.09, 8.6, "#69b96a", 0.04, 0.98);
    grass.castShadow = false;
    add(garden, grass, 10.7, 0.045, -5.6);
    const grass2 = RB(5.6, 0.09, 3.4, "#5cab60", 0.04, 0.98);
    grass2.castShadow = false;
    add(garden, grass2, 13.4, 0.045, 0.4);
    // Dalles de pierre
    for (const [sx, sz] of [[6.6, -5.2], [7.6, -4.2], [8.8, -3.4], [10.2, -3.1], [11.8, -3.3]]) {
      const stone = CYL(0.52, 0.58, 0.09, "#d8dee2", 9, 0.95);
      stone.castShadow = false;
      add(garden, stone, sx, 0.1, sz, 0, rand() * 3);
    }
    // Pergola au fond et à droite, couverte de lianes
    const pergolaMat = "#ffffff";
    for (const px of [5.2, 8.6, 12.0, 15.9]) {
      add(garden, B(0.2, 3.6, 0.2, pergolaMat, 0.6), px, 1.8, -10.35);
    }
    add(garden, B(11.2, 0.2, 0.24, pergolaMat, 0.6), 10.55, 3.66, -10.35);
    add(garden, B(0.24, 0.2, 7.6, pergolaMat, 0.6), 15.9, 3.66, -6.6);
    for (const pz of [-9.5, -6.6, -3.7]) {
      add(garden, B(0.2, 3.6, 0.2, pergolaMat, 0.6), 15.9, 1.8, pz);
      add(garden, B(2.6, 0.14, 0.18, pergolaMat, 0.6), 14.8, 3.6, pz);
    }
    for (let i = 0; i < 9; i++) {
      vine(5.6 + i * 1.25, 3.6, -10.25, 1.1 + rand() * 1.3);
      bush(garden, 5.6 + i * 1.25, 3.55, -10.35, 0.75);
    }
    for (let i = 0; i < 6; i++) {
      vine(15.85, 3.6, -9.8 + i * 1.25, 1.0 + rand() * 1.4);
      bush(garden, 15.9, 3.55, -9.8 + i * 1.25, 0.7);
    }
    // Grand arbre
    const tree = new THREE.Group();
    tree.position.set(11.6, 0, -8.9);
    add(tree, CYL(0.3, 0.46, 2.6, "#7a5230", 12, 0.95), 0, 1.3, 0);
    for (const [bx, bz, rz, rx] of [[-0.8, 0.2, 0.7, 0.2], [0.85, -0.15, -0.75, -0.15], [0.1, 0.75, 0.15, -0.7]]) {
      const branch = CYL(0.11, 0.2, 1.7, "#7a5230", 9, 0.95);
      add(tree, branch, bx, 3.0, bz, rx, 0, rz);
    }
    for (const [lx, ly, lz, r] of [[0, 4.3, 0, 1.65], [-1.35, 3.7, 0.4, 1.05], [1.4, 3.8, -0.3, 1.1],
      [-0.6, 4.9, -0.7, 1.0], [0.75, 5.0, 0.55, 0.95], [0, 3.55, 1.05, 0.9]]) {
      const leaf = SPH(r, GREENS[Math.floor(rand() * GREENS.length)], 0.98);
      leaf.scale.y = 0.85;
      add(tree, leaf, lx, ly, lz);
    }
    garden.add(tree);
    anim.plants.push(tree);
    bush(garden, 10.1, 0, -9.6, 1.15); bush(garden, 13.2, 0, -9.5, 1.0);
    flowers(garden, 10.4, 0.75, -9.3, 1.6);
    // Hamac entre deux poteaux en bois
    for (const [hx, hz] of [[6.7, -7.3], [9.9, -5.0]]) {
      add(garden, CYL(0.11, 0.13, 1.65, "#8a6a4a", 10, 0.85), hx, 0.82, hz, 0.12, 0, hx < 8 ? 0.14 : -0.14);
    }
    const hammockTex = canvasTex(256, 128, (g) => {
      const cols = ["#fff6e8", "#ffb59d", "#fff6e8", "#7fd8cf", "#fff6e8", "#ffb59d", "#fff6e8"];
      cols.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * 19, 256, 19); });
    });
    hammockMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 3.1, 14, 1, true, Math.PI * 1.08, Math.PI * 0.84),
      new THREE.MeshStandardMaterial({ map: hammockTex, side: THREE.DoubleSide, roughness: 0.95 }),
    );
    hammockMesh.rotation.z = Math.PI / 2;
    const hammockGroup = new THREE.Group();
    hammockGroup.position.set(8.3, 1.18, -6.15);
    hammockGroup.rotation.y = -0.62;
    hammockGroup.add(hammockMesh);
    garden.add(hammockGroup);
    anim.hammockGroup = hammockGroup;
    // Rouleaux de yoga + tapis
    for (const [mx, mz, col] of [[6.1, -3.5, "#ef7aa8"], [6.1, -1.1, "#2ec4b6"]]) {
      const matMesh = RB(0.95, 0.06, 2.2, col, 0.03, 0.98);
      matMesh.castShadow = false;
      add(garden, matMesh, mx, 0.12, mz, 0, mx === 6.1 && mz < -2 ? 0.3 : -0.2);
    }
    for (const [rx2, rz2, col] of [[7.3, -4.6, "#2ec4b6"], [7.75, -4.45, "#ff8a5e"], [8.2, -4.3, "#ffc53d"]]) {
      const roll = CYL(0.19, 0.19, 1.5, col, 14, 0.9);
      add(garden, roll, rx2, 0.2, rz2, Math.PI / 2, 0, 0.5);
    }
    // Bassin à carpes avec pont en bois
    const pondRim = CYL(2.35, 2.55, 0.34, "#cbb99a", 26, 0.95);
    pondRim.scale.set(1.18, 1, 0.82);
    add(garden, pondRim, 12.9, 0.17, -2.9);
    const pondWater = new THREE.Mesh(
      new THREE.CylinderGeometry(2.18, 2.18, 0.1, 26),
      themedMat("#3ec6d8", "#1d5f9e", "#7a3ae0", 0.18),
    );
    pondWater.scale.set(1.18, 1, 0.82);
    add(garden, pondWater, 12.9, 0.36, -2.9);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const stone = SPH(0.3 + rand() * 0.18, i % 2 ? "#aeb8bf" : "#c3ccd2", 0.95);
      stone.scale.y = 0.62;
      add(garden, stone, 12.9 + Math.cos(a) * 2.72, 0.3, -2.9 + Math.sin(a) * 1.92);
    }
    for (const [lx, lz] of [[11.8, -3.5], [13.9, -2.3], [12.6, -2.15]]) {
      const pad = CYL(0.34, 0.34, 0.04, "#3cb97f", 14, 0.9);
      pad.castShadow = false;
      add(garden, pad, lx, 0.43, lz);
    }
    add(garden, SPH(0.13, "#ef7aa8", 0.7), 11.8, 0.52, -3.5);
    for (let i = 0; i < 4; i++) {
      const fish = CAP(0.09, 0.3, i % 2 ? "#ff8a3d" : "#ffffff", 0.6);
      fish.rotation.z = Math.PI / 2;
      fish.userData.phase = i * 1.7;
      fish.userData.radius = 1.15 + (i % 2) * 0.55;
      garden.add(fish);
      koi.push(fish);
    }
    for (let i = 0; i < 3; i++) {
      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 0.47, 32),
        new THREE.MeshBasicMaterial({ color: "#e6fbff", transparent: true, opacity: 0.5, depthWrite: false }),
      );
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.set(12.9, 0.43, -2.9);
      ripple.userData.phase = i / 3;
      garden.add(ripple);
      anim.ripples.push(ripple);
    }
    // Petit pont arqué sur le bassin
    const bridge = new THREE.Group();
    bridge.position.set(14.6, 0.32, -2.9);
    bridge.rotation.y = Math.PI / 2;
    for (let i = 0; i < 7; i++) {
      const t = i / 6 - 0.5;
      add(bridge, B(0.34, 0.09, 1.15, "#c98d54", 0.85), t * 2.6, Math.cos(t * Math.PI) * 0.55, 0, 0, 0, -t * 0.85);
    }
    for (const side of [-0.52, 0.52]) {
      const rail = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.045, 8, 24, Math.PI * 0.62), M("#a8733f", 0.85));
      rail.position.set(0, 0.18, side);
      rail.rotation.z = Math.PI * 0.19;
      bridge.add(rail);
    }
    garden.add(bridge);
    // Banc du jardin face au bassin
    add(garden, RB(2.5, 0.14, 0.68, "#c98d54", 0.05, 0.85), 12.35, 0.56, -5.75);
    add(garden, RB(2.5, 0.72, 0.13, "#b57e3e", 0.05, 0.85), 12.35, 1.02, -6.12, -0.14);
    for (const bx of [11.35, 13.35]) add(garden, B(0.14, 0.56, 0.58, "#3a4452", 0.6), bx, 0.28, -5.75);
    // Table de ping-pong turquoise
    const ppTex = canvasTex(256, 144, (g) => {
      g.fillStyle = "#12879b"; g.fillRect(0, 0, 256, 144);
      g.strokeStyle = "#ffffff"; g.lineWidth = 5;
      g.strokeRect(6, 6, 244, 132);
      g.beginPath(); g.moveTo(128, 6); g.lineTo(128, 138); g.stroke();
    });
    const ppTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.3, 0.1, 1.85),
      new THREE.MeshStandardMaterial({ map: ppTex, roughness: 0.55 }),
    );
    ppTop.castShadow = true; ppTop.receiveShadow = true;
    add(garden, ppTop, 13.6, 0.92, 0.6);
    for (const [lx, lz] of [[12.25, -0.1], [14.95, -0.1], [12.25, 1.3], [14.95, 1.3]]) {
      add(garden, B(0.1, 0.88, 0.1, "#3a4452", 0.6), lx, 0.44, lz);
    }
    const net = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 0.3),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
    );
    add(garden, net, 13.6, 1.12, 0.6, 0, Math.PI / 2);
    add(garden, B(0.05, 0.05, 1.9, "#ffffff", 0.5), 13.6, 1.28, 0.6);
    pingBall = SPH(0.085, "#ffffff", 0.4);
    pingBall.position.set(12.6, 1.05, 0.6);
    garden.add(pingBall);
    for (const px of [11.95, 15.25]) {
      const paddle = new THREE.Group();
      const face = CYL(0.26, 0.26, 0.05, "#e5484d", 20, 0.65);
      face.rotation.z = Math.PI / 2;
      paddle.add(face);
      add(paddle, RB(0.07, 0.34, 0.11, "#c98d54", 0.03), 0, -0.36, 0);
      paddle.position.set(px, 1.35, 0.6);
      paddle.rotation.z = px < 13 ? 0.35 : -0.35;
      garden.add(paddle);
      pingPaddles.push(paddle);
    }
    // Bordures végétales du jardin
    planter(8.2, -9.9, 4.6, 0.9);
    planter(15.55, -1.6, 3.4, 0.9, Math.PI / 2);
    planter(15.55, 2.6, 2.6, 0.9, Math.PI / 2);
    bush(garden, 5.6, 0, -8.6, 1.25); bush(garden, 5.5, 0, -6.2, 1.0);
    bush(garden, 15.2, 0, -7.6, 1.1); bush(garden, 6.0, 0, 1.6, 0.95);
    flowers(garden, 5.7, 0.8, -7.4, 1.5);
    pottedPlant(15.4, -5.2, 1.2, "#14b8c4");
    pottedPlant(5.3, 3.2, 1.05);
    // Guirlande lumineuse du jardin (chaude la nuit)
    const stringPts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = 5.4 + t * 10.4;
      const y = 3.45 - Math.sin(t * Math.PI) * 0.55;
      stringPts.push([x, y, -9.9]);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), anim.stringMat);
      add(garden, bulb, x, y - 0.12, -9.9);
    }
  }

  // ---- Centre : table ronde en marbre + hologramme globe réseau
  const holo = new THREE.Group();
  let holoParts = null;
  {
    const center = new THREE.Group();
    center.position.set(0, 0, -0.9);
    office.add(center);
    const rug = CYL(4.35, 4.35, 0.05, "#17b3a6", 44, 0.98);
    rug.castShadow = false;
    add(center, rug, 0, 0.03, 0);
    const rugRing = new THREE.Mesh(
      new THREE.RingGeometry(3.55, 4.05, 44),
      M("#fff3e4", 0.98),
    );
    rugRing.rotation.x = -Math.PI / 2;
    rugRing.position.y = 0.065;
    rugRing.receiveShadow = true;
    center.add(rugRing);
    const rugIn = CYL(3.5, 3.5, 0.055, "#25c2b2", 44, 0.98);
    rugIn.castShadow = false;
    add(center, rugIn, 0, 0.04, 0);
    // Table ronde
    add(center, CYL(1.15, 1.45, 0.92, "#eef4f4", 30, 0.55), 0, 0.46, 0);
    const ledMat = new THREE.MeshBasicMaterial({ color: "#22d3ee", transparent: true, opacity: 0.75 });
    anim.ledMats.push(ledMat);
    const ledRing = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.045, 10, 44), ledMat);
    add(center, ledRing, 0, 0.22, 0, Math.PI / 2);
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 0.17, 40),
      new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.35 }),
    );
    tableTop.castShadow = true; tableTop.receiveShadow = true;
    add(center, tableTop, 0, 1.0, 0);
    const projector = CYL(0.62, 0.78, 0.16, "#17303d", 28, 0.4);
    add(center, projector, 0, 1.16, 0);
    const projRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 10, 36), ledMat);
    add(center, projRing, 0, 1.25, 0, Math.PI / 2);
    // Laptops, carnets et tasses sur la table
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.5;
      const lx = Math.cos(a) * 1.85, lz = Math.sin(a) * 1.85;
      const laptop = new THREE.Group();
      laptop.position.set(lx, 1.09, lz);
      laptop.rotation.y = -a + Math.PI / 2;
      add(laptop, RB(0.72, 0.05, 0.5, "#c7d2dc", 0.02, 0.4), 0, 0.03, 0);
      const lid = RB(0.72, 0.5, 0.04, "#3a4452", 0.02, 0.4);
      add(laptop, lid, 0, 0.27, -0.26, -0.28);
      const scr = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 0.4),
        new THREE.MeshBasicMaterial({ map: screenTex(i % 4, "#22d3ee") }),
      );
      add(laptop, scr, 0, 0.28, -0.235, -0.28);
      center.add(laptop);
      add(center, CYL(0.09, 0.075, 0.15, ["#ff8a5e", "#2ec4b6", "#ffc53d", "#ef7aa8"][i], 12, 0.5),
        Math.cos(a + 0.55) * 2.05, 1.16, Math.sin(a + 0.55) * 2.05);
    }
    pottedPlant(-4.9, -4.6, 1.05);
    pottedPlant(4.9, -4.6, 1.05, "#ff8a5e");
    planter(-5.2, 3.4, 2.4, 0.85, Math.PI / 2);
    planter(5.2, 3.4, 2.4, 0.85, Math.PI / 2);

    // Hologramme : sphère réseau (parallèles, méridiens, nœuds lumineux)
    holo.position.set(0, 4.05, -0.9);
    const holoColor = new THREE.Color("#0fb9d8");
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(2.05, 36, 24),
      new THREE.MeshBasicMaterial({
        color: holoColor.clone(), transparent: true, opacity: 0.16,
        depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      }),
    );
    shell.renderOrder = 6;
    holo.add(shell);
    const globe = new THREE.Group();
    holo.add(globe);
    const lineMat = new THREE.MeshBasicMaterial({
      color: holoColor.clone(), transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    for (const lat of [-60, -35, -12, 12, 35, 60]) {
      const phi = (lat * Math.PI) / 180;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(Math.cos(phi) * 2.05, 0.014, 6, 64), lineMat,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = Math.sin(phi) * 2.05;
      globe.add(ring);
    }
    const equator = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.028, 6, 72), lineMat);
    equator.rotation.x = Math.PI / 2;
    globe.add(equator);
    for (let i = 0; i < 6; i++) {
      const meridian = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.018, 6, 72), lineMat);
      meridian.rotation.y = (i / 6) * Math.PI;
      globe.add(meridian);
    }
    // Nœuds du réseau à la surface
    const nodePts = [];
    for (let i = 0; i < 110; i++) {
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u) * 2.05;
      nodePts.push(Math.cos(theta) * r, u * 2.05, Math.sin(theta) * r);
    }
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute("position", new THREE.Float32BufferAttribute(nodePts, 3));
    const nodeMat = new THREE.PointsMaterial({
      size: 0.17, map: softTex, transparent: true, opacity: 0.95,
      depthWrite: false, color: 0xbdf3ff, blending: THREE.AdditiveBlending,
    });
    const nodes = new THREE.Points(nodeGeo, nodeMat);
    globe.add(nodes);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 24, 18),
      new THREE.MeshBasicMaterial({
        color: holoColor.clone(), transparent: true, opacity: 0.32,
        depthWrite: false, blending: THREE.AdditiveBlending,
      }),
    );
    holo.add(core);
    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.025, 8, 80), lineMat);
    orbitRing.rotation.set(Math.PI / 2.35, 0.3, 0);
    holo.add(orbitRing);
    const orbitRing2 = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.018, 8, 80), lineMat);
    orbitRing2.rotation.set(Math.PI / 1.85, -0.5, 0.4);
    holo.add(orbitRing2);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 1.65, 2.5, 28, 1, true),
      new THREE.MeshBasicMaterial({
        color: holoColor.clone(), transparent: true, opacity: 0.18,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      }),
    );
    beam.position.y = -1.55;
    beam.renderOrder = 5;
    holo.add(beam);
    const holoLight = new THREE.PointLight(holoColor.clone(), 26, 22, 1.8);
    holo.add(holoLight);
    office.add(holo);
    holoParts = {
      shell, globe, lineMat, nodeMat, core, orbitRing, orbitRing2, beam, holoLight,
      color: holoColor, target: new THREE.Color("#0fb9d8"),
      blendMats: [shell.material, lineMat, nodeMat, core.material, beam.material],
    };
  }

  // ---- Chaises de bureau corail / turquoise
  function officeChair(color) {
    const g = new THREE.Group();
    const seatMesh = RB(0.82, 0.14, 0.78, color, 0.07, 0.85);
    seatMesh.userData.cast = true;
    add(g, seatMesh, 0, 0.64, 0);
    const back = RB(0.8, 1.02, 0.14, color, 0.08, 0.85);
    back.userData.cast = true;
    add(g, back, 0, 1.22, -0.42, -0.1);
    for (const side of [-1, 1]) {
      add(g, RB(0.11, 0.09, 0.55, "#3a4452", 0.04, 0.6), side * 0.47, 0.94, -0.02);
      add(g, B(0.07, 0.3, 0.07, "#3a4452", 0.6), side * 0.47, 0.78, -0.22);
    }
    add(g, CYL(0.055, 0.055, 0.55, "#8a97a8", 10, 0.35), 0, 0.34, -0.05);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leg = B(0.09, 0.07, 0.52, "#3a4452", 0.55);
      add(g, leg, Math.sin(a) * 0.26, 0.09, Math.cos(a) * 0.26 - 0.05, 0, a);
      add(g, SPH(0.075, "#222a33", 0.6), Math.sin(a) * 0.5, 0.06, Math.cos(a) * 0.5 - 0.05);
    }
    return g;
  }
  // Chaises autour de la table centrale
  [[-3.35, -0.9, Math.PI / 2, "#ff8a5e"], [3.35, -0.9, -Math.PI / 2, "#17b3a6"],
   [0, -4.25, 0, "#17b3a6"], [0, 2.45, Math.PI, "#ff8a5e"]].forEach(([x, z, ry, col]) => {
    const chair = officeChair(col);
    chair.position.set(x, 0, z);
    chair.rotation.y = ry;
    office.add(chair);
  });

  // ---- Îlots de bureaux blancs à LED cyan (ouest, est, sud)
  function deskIsland(cx, cz, rotY) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    // Tapis géométrique turquoise + corail sous l'îlot
    const rug = RB(4.6, 0.05, 8.6, "#bfe8e2", 0.03, 0.98);
    rug.castShadow = false;
    add(g, rug, 0, 0.028, 0);
    const rugStripe = RB(4.6, 0.055, 1.15, "#ffb59d", 0.02, 0.98);
    rugStripe.castShadow = false;
    add(g, rugStripe, 0, 0.032, 3.35);
    const rugStripe2 = RB(1.0, 0.055, 8.6, "#8fd8d0", 0.02, 0.98);
    rugStripe2.castShadow = false;
    add(g, rugStripe2, -1.8, 0.032, 0);
    // Plateau bois clair + caissons blancs
    add(g, RB(2.5, 0.14, 7.9, "#e3ba8f", 0.05, 0.6), 0, 0.98, 0);
    for (const ez of [-3.35, 0, 3.35]) {
      add(g, RB(2.25, 0.92, 1.05, "#ffffff", 0.09, 0.55), 0, 0.46, ez);
      for (const side of [-1, 1]) {
        add(g, B(0.05, 0.07, 0.55, "#c7d2dc", 0.4), side * 1.14, 0.72, ez);
        add(g, B(0.04, 0.03, 0.9, "#dbe5ea", 0.5), side * 1.13, 0.5, ez);
      }
    }
    // Bande LED cyan le long des caissons
    const ledMat = new THREE.MeshBasicMaterial({ color: "#22d3ee", transparent: true, opacity: 0.65 });
    anim.ledMats.push(ledMat);
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 7.7), ledMat);
      strip.position.set(side * 1.16, 0.16, 0);
      g.add(strip);
    }
    office.add(g);
    return g;
  }
  deskIsland(-8.5, 2.8, 0);
  deskIsland(8.5, 3.7, 0);
  deskIsland(0, 8.55, Math.PI / 2);

  // ---- Drone livreur avec colis, robot aspirateur, chat orange
  const drone = new THREE.Group();
  const rotors = [];
  let droneLightMat = null;
  {
    add(drone, RB(0.66, 0.26, 0.66, "#ffffff", 0.1, 0.45), 0, 0, 0);
    add(drone, RB(0.7, 0.1, 0.7, "#14b8c4", 0.05, 0.45), 0, -0.14, 0);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 14, 10),
      new THREE.MeshStandardMaterial({ color: "#17303d", emissive: "#22d3ee", emissiveIntensity: 1.3 }),
    );
    add(drone, eye, 0, -0.02, 0.34);
    for (const [rx2, rz2] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]]) {
      const arm = B(0.5, 0.07, 0.1, "#3a4452", 0.5);
      add(drone, arm, rx2 * 0.72, 0.1, rz2 * 0.72, 0, Math.atan2(rx2, rz2) + Math.PI / 2);
      add(drone, CYL(0.09, 0.09, 0.14, "#3a4452", 10, 0.5), rx2, 0.14, rz2);
      const rotor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.34, 0.02, 20),
        new THREE.MeshBasicMaterial({ color: "#d7e4e4", transparent: true, opacity: 0.4 }),
      );
      rotor.position.set(rx2, 0.24, rz2);
      drone.add(rotor);
      rotors.push(rotor);
    }
    for (const sx2 of [-0.17, 0.17]) add(drone, B(0.035, 0.42, 0.035, "#3a4452", 0.6), sx2, -0.4, 0);
    add(drone, RB(0.52, 0.44, 0.52, "#d9a05b", 0.04, 0.85), 0, -0.82, 0);
    add(drone, B(0.54, 0.1, 0.12, "#b57e3e", 0.85), 0, -0.82, 0);
    add(drone, B(0.12, 0.1, 0.54, "#b57e3e", 0.85), 0, -0.82, 0);
    droneLightMat = new THREE.MeshBasicMaterial({ color: "#ff6b5e" });
    const dl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), droneLightMat);
    dl.position.y = 0.22;
    drone.add(dl);
    drone.scale.setScalar(1.25);
    office.add(drone);
  }
  const robot = new THREE.Group();
  let robotLightMat = null;
  {
    add(robot, CYL(0.44, 0.48, 0.2, "#ffffff", 26, 0.4), 0, 0.12, 0);
    add(robot, CYL(0.45, 0.45, 0.06, "#14b8c4", 26, 0.45), 0, 0.2, 0);
    add(robot, CYL(0.2, 0.24, 0.13, "#17303d", 20, 0.4), 0, 0.28, 0);
    robotLightMat = new THREE.MeshBasicMaterial({ color: "#2ec4b6" });
    const rl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), robotLightMat);
    rl.position.y = 0.37;
    robot.add(rl);
    robot.position.set(-4, 0, 5.2);
    office.add(robot);
  }
  const cat = new THREE.Group();
  let catTail = null;
  let catLegs = [];
  {
    const body = SPH(0.34, "#f08c3c", 0.9);
    body.scale.set(0.85, 0.78, 1.35);
    add(cat, body, 0, 0.42, 0);
    for (const sz of [-0.18, 0.02, 0.22]) {
      const stripeM = SPH(0.3, "#d97a2e", 0.9);
      stripeM.scale.set(0.88, 0.8, 0.32);
      add(cat, stripeM, 0, 0.44, sz);
    }
    add(cat, SPH(0.27, "#f59d4e", 0.9), 0, 0.58, 0.52);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 8), M("#f08c3c", 0.9));
      ear.castShadow = true;
      add(cat, ear, side * 0.15, 0.84, 0.5, 0, 0, side * -0.2);
      add(cat, SPH(0.045, "#17303d", 0.4), side * 0.1, 0.62, 0.76);
    }
    add(cat, SPH(0.05, "#e56b8c", 0.6), 0, 0.53, 0.78);
    catTail = new THREE.Group();
    catTail.position.set(0, 0.52, -0.44);
    const tailMesh = CAP(0.07, 0.5, "#f08c3c", 0.9);
    tailMesh.position.y = 0.3;
    catTail.add(tailMesh);
    catTail.rotation.x = -0.7;
    cat.add(catTail);
    for (const [lx, lz] of [[-0.17, 0.3], [0.17, 0.3], [-0.17, -0.32], [0.17, -0.32]]) {
      const leg = CAP(0.085, 0.26, "#f59d4e", 0.9);
      leg.position.set(lx, 0.2, lz);
      cat.add(leg);
      catLegs.push(leg);
    }
    office.add(cat);
  }
  // Lucioles / poussière lumineuse (surtout la nuit)
  const moteCount = 130;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rand() - 0.5) * 31;
    motePos[i * 3 + 1] = 0.5 + rand() * 4.4;
    motePos[i * 3 + 2] = (rand() - 0.5) * 19;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.Float32BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    size: 0.13, map: softTex, transparent: true, opacity: 0.18,
    depthWrite: false, color: 0xffe3a3,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  office.add(motes);
  // Confettis de célébration
  const confettiCount = 380;
  const confettiPos = new Float32Array(confettiCount * 3);
  const confettiCol = new Float32Array(confettiCount * 3);
  const confettiVel = new Float32Array(confettiCount * 2);
  {
    const palette = ["#ff6b5e", "#2ec4b6", "#ffc53d", "#8b7cf6", "#ef7aa8", "#4da3ff"];
    const tmp = new THREE.Color();
    for (let i = 0; i < confettiCount; i++) {
      confettiPos[i * 3] = (rand() - 0.5) * 29;
      confettiPos[i * 3 + 1] = rand() * 9;
      confettiPos[i * 3 + 2] = (rand() - 0.5) * 18;
      tmp.set(palette[i % palette.length]);
      confettiCol[i * 3] = tmp.r; confettiCol[i * 3 + 1] = tmp.g; confettiCol[i * 3 + 2] = tmp.b;
      confettiVel[i * 2] = 0.7 + rand() * 1.1;
      confettiVel[i * 2 + 1] = rand() * Math.PI * 2;
    }
  }
  const confettiGeo = new THREE.BufferGeometry();
  confettiGeo.setAttribute("position", new THREE.BufferAttribute(confettiPos, 3));
  confettiGeo.setAttribute("color", new THREE.BufferAttribute(confettiCol, 3));
  const confetti = new THREE.Points(confettiGeo, new THREE.PointsMaterial({
    size: 0.22, map: softTex, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false,
  }));
  confetti.visible = false;
  office.add(confetti);

  // ---- Personnages : hoodies colorés, coiffures variées, casques, lunettes
  function starBadge() {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.13 : 0.06;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    shape.closePath();
    const m = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false }),
      new THREE.MeshStandardMaterial({ color: "#ffc53d", emissive: "#ff9d00", emissiveIntensity: 0.55, roughness: 0.35 }),
    );
    return m;
  }
  function buildHair(head, style, color) {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.365, 24, 16, 0, Math.PI * 2, 0, Math.PI * (style === "bob" ? 0.72 : 0.55)),
      M(color, 0.9),
    );
    cap.castShadow = true;
    cap.position.y = 0.05;
    cap.rotation.x = style === "bob" ? -0.32 : -0.2;
    head.add(cap);
    if (style === "bun") {
      add(head, SPH(0.17, color, 0.9), 0, 0.42, -0.18);
    } else if (style === "ponytail") {
      const tail = CAP(0.11, 0.42, color, 0.9);
      add(head, tail, 0, 0.05, -0.42, 0.35);
    } else if (style === "long" || style === "bob") {
      const back = RB(0.58, style === "long" ? 0.95 : 0.55, 0.2, color, 0.09, 0.92);
      add(head, back, 0, style === "long" ? -0.28 : -0.12, -0.3, 0.08);
      for (const side of [-1, 1]) {
        const strand = RB(0.15, style === "long" ? 0.7 : 0.42, 0.16, color, 0.06, 0.92);
        add(head, strand, side * 0.31, -0.18, 0.08);
      }
    } else if (style === "curly" || style === "beard") {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const puff = SPH(0.16, color, 0.95);
        add(head, puff, Math.cos(a) * 0.24, 0.3 + Math.sin(i * 2.3) * 0.07, Math.sin(a) * 0.24 - 0.03);
      }
      add(head, SPH(0.2, color, 0.95), 0, 0.42, -0.02);
      if (style === "beard") {
        const beard = SPH(0.27, color, 0.95);
        beard.scale.set(0.95, 0.85, 0.7);
        add(head, beard, 0, -0.22, 0.16);
      }
    }
  }
  function buildAgent(agent, index) {
    const desk = DESKS[index % DESKS.length];
    const relax = RELAX[index % RELAX.length];
    const skin = SKIN[index % SKIN.length];
    const hairColor = HAIR_COLOR[index % HAIR_COLOR.length];
    const hairStyle = HAIR_STYLE[index % HAIR_STYLE.length];
    const pants = PANTS[index % PANTS.length];

    // Poste de travail : chaise + écrans + clavier + affaires personnelles
    const station = new THREE.Group();
    station.position.set(desk[0], 0, desk[1]);
    station.rotation.y = desk[2];
    const chair = officeChair(index % 2 ? "#17b3a6" : "#ff8a5e");
    station.add(chair);
    const monitor = new THREE.Group();
    monitor.position.set(-0.12, 1.05, 1.18);
    add(monitor, RB(1.18, 0.76, 0.07, "#17303d", 0.03, 0.4), 0, 0.48, 0);
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 0.64),
      new THREE.MeshBasicMaterial({ map: screenTex(index % 4, agent.color) }),
    );
    scr.rotation.y = Math.PI;
    add(monitor, scr, 0, 0.48, -0.045);
    add(monitor, B(0.11, 0.42, 0.09, "#3a4452", 0.45), 0, 0.02, 0.08);
    add(monitor, RB(0.52, 0.05, 0.34, "#3a4452", 0.02, 0.45), 0, -0.18, 0.02);
    station.add(monitor);
    if (index % 3 !== 1) {
      // Deuxième écran incliné, comme dans la vidéo
      const mon2 = new THREE.Group();
      mon2.position.set(0.78, 1.05, 1.02);
      mon2.rotation.y = 0.5;
      add(mon2, RB(0.92, 0.62, 0.06, "#17303d", 0.03, 0.4), 0, 0.42, 0);
      const scr2 = new THREE.Mesh(
        new THREE.PlaneGeometry(0.81, 0.51),
        new THREE.MeshBasicMaterial({ map: screenTex((index + 2) % 4, agent.color) }),
      );
      scr2.rotation.y = Math.PI;
      add(mon2, scr2, 0, 0.42, -0.04);
      add(mon2, B(0.1, 0.34, 0.08, "#3a4452", 0.45), 0, 0.0, 0.06);
      station.add(mon2);
    }
    add(station, RB(0.92, 0.05, 0.34, "#eef4f6", 0.02, 0.5), -0.05, 1.08, 0.68);
    const mouse = SPH(0.09, "#3a4452", 0.45);
    mouse.scale.set(0.8, 0.55, 1.25);
    add(station, mouse, 0.58, 1.1, 0.68);
    add(station, CYL(0.095, 0.08, 0.18, agent.color, 14, 0.5), -0.72, 1.15, 0.78);
    if (index % 2 === 0) {
      add(station, CYL(0.11, 0.09, 0.16, "#ffffff", 12, 0.65), 0.72, 1.14, 1.28);
      add(station, SPH(0.19, "#2f9e57", 0.95), 0.72, 1.38, 1.28);
    }
    if (index % 4 === 0) {
      // Lampe de bureau
      add(station, CYL(0.16, 0.19, 0.05, "#3a4452", 14, 0.5), -0.85, 1.08, 1.25);
      const armLamp = CYL(0.03, 0.03, 0.75, "#3a4452", 8, 0.5);
      add(station, armLamp, -0.78, 1.45, 1.18, 0.45, 0, -0.3);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.26, 16, 1, true), M("#ffc53d", 0.55));
      shade.material = shade.material.clone();
      shade.material.side = THREE.DoubleSide;
      add(station, shade, -0.58, 1.78, 1.02, 0.7, 0, -0.3);
    }
    // Sac à dos au pied de la chaise
    const pack = new THREE.Group();
    pack.position.set(index % 2 ? 0.85 : -0.85, 0, -0.25);
    pack.rotation.y = rand() * 0.8 - 0.4;
    add(pack, RB(0.52, 0.72, 0.36, agent.color, 0.14, 0.85), 0, 0.38, 0);
    add(pack, RB(0.38, 0.34, 0.12, "#ffffff", 0.06, 0.85), 0, 0.3, 0.22);
    station.add(pack);
    const stationHit = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 2.7, 2.4),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    stationHit.position.set(0, 1.35, 0.5);
    stationHit.userData.agentId = agent.id;
    station.add(stationHit);
    office.add(station);

    // Personnage
    const group = new THREE.Group();
    group.position.set(relax[0], 0, relax[1]);
    group.rotation.y = relax[2];
    group.scale.setScalar(1.07);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.12, 40),
      new THREE.MeshBasicMaterial({ color: agent.color, transparent: true, opacity: 0, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    ring.renderOrder = 4;
    group.add(ring);
    const body = new THREE.Group();
    body.position.y = 0.68;
    group.add(body);
    // Torse hoodie + capuche + poche + fermeture
    const torso = CAP(0.36, 0.44, agent.color, 0.8);
    torso.userData.cast = true;
    torso.scale.set(1, 1, 0.84);
    add(body, torso, 0, 0.52, 0);
    const hood = SPH(0.3, agent.color, 0.85);
    hood.scale.set(1, 0.85, 0.7);
    add(body, hood, 0, 0.92, -0.24);
    if (agent.isLead || agent.lead || agent.accessory === "etoile") {
      const badge = starBadge();
      badge.position.set(0.2, 0.72, 0.32);
      body.add(badge);
    }
    // Jambes : cuisses + tibias + baskets blanches
    const legs = [];
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.18, 0.08, 0.05);
      const thigh = CAP(0.14, 0.34, pants, 0.85);
      thigh.position.y = -0.26;
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.y = -0.52;
      hip.add(knee);
      const shin = CAP(0.11, 0.32, pants, 0.85);
      shin.position.y = -0.24;
      knee.add(shin);
      const shoe = RB(0.21, 0.12, 0.38, "#ffffff", 0.05, 0.6);
      add(knee, shoe, 0, -0.5, 0.09);
      hip.rotation.x = -Math.PI / 2.25;
      knee.rotation.x = Math.PI / 2.25;
      body.add(hip);
      legs.push({ hip, knee });
    }
    // Bras
    function makeArm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.4, 0.84, 0.02);
      const arm = CAP(0.115, 0.4, agent.color, 0.8);
      arm.position.y = -0.3;
      pivot.add(arm);
      add(pivot, SPH(0.11, skin, 0.65), 0, -0.64, 0.03);
      pivot.rotation.x = -0.85;
      pivot.rotation.z = side * 0.16;
      body.add(pivot);
      return pivot;
    }
    const armL = makeArm(-1);
    const armR = makeArm(1);
    // Tête
    const head = new THREE.Group();
    head.position.y = 1.3;
    const skull = SPH(0.345, skin, 0.62);
    skull.userData.cast = true;
    head.add(skull);
    for (const side of [-1, 1]) {
      const eye = SPH(0.042, "#1c2430", 0.35);
      eye.castShadow = false;
      add(head, eye, side * 0.125, 0.03, 0.32);
      const cheek = SPH(0.065, "#ff9d8a", 0.9);
      cheek.castShadow = false;
      cheek.scale.z = 0.35;
      cheek.material = cheek.material.clone();
      cheek.material.transparent = true;
      cheek.material.opacity = 0.5;
      add(head, cheek, side * 0.21, -0.09, 0.275);
    }
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.02, 8, 18, Math.PI),
      M("#7a4632", 0.6),
    );
    smile.position.set(0, -0.11, 0.315);
    smile.rotation.z = Math.PI;
    head.add(smile);
    buildHair(head, hairStyle, hairColor);
    // Accessoires
    if (agent.accessory === "lunettes") {
      for (const side of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 22), M("#17303d", 0.35));
        add(head, lens, side * 0.135, 0.03, 0.335);
      }
      add(head, B(0.09, 0.03, 0.03, "#17303d", 0.4), 0, 0.06, 0.335);
    }
    if (agent.accessory === "beret") {
      const beret = CYL(0.35, 0.4, 0.11, "#8e2f45", 22, 0.9);
      add(head, beret, 0.07, 0.36, 0, 0, 0, 0.16);
      add(head, CYL(0.03, 0.03, 0.1, "#8e2f45", 8), 0.07, 0.46, 0);
    }
    if (agent.accessory === "casque" || index % 3 === 0) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.045, 8, 26, Math.PI),
        M("#ffffff", 0.5),
      );
      band.position.y = 0.05;
      band.castShadow = true;
      head.add(band);
      for (const side of [-1, 1]) {
        const cup = CYL(0.14, 0.14, 0.1, agent.color, 18, 0.55);
        add(head, cup, side * 0.37, 0.0, 0, 0, 0, Math.PI / 2);
        const pad = CYL(0.1, 0.1, 0.11, "#ffffff", 16, 0.6);
        add(head, pad, side * 0.37, 0.0, 0, 0, 0, Math.PI / 2);
      }
      if (agent.accessory === "casque") {
        const mic = CYL(0.018, 0.018, 0.36, "#17303d", 6, 0.5);
        add(head, mic, 0.3, -0.17, 0.2, 0.55, 0, 1.05);
        add(head, SPH(0.045, "#17303d", 0.5), 0.16, -0.24, 0.3);
      }
    }
    if (agent.accessory === "telephone") {
      const phone = RB(0.07, 0.36, 0.19, "#17303d", 0.03, 0.4);
      add(head, phone, 0.39, 0.0, 0.06, 0, 0, 0.14);
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14, 0.29),
        new THREE.MeshBasicMaterial({ color: "#9be7ff" }),
      );
      glow.rotation.y = Math.PI / 2;
      add(head, glow, 0.432, 0.0, 0.06);
    }
    body.add(head);
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 2.8, 1.7),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 1.35;
    hit.userData.agentId = agent.id;
    group.add(hit);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 1.1, 5.4, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: "#ffb020", transparent: true, opacity: 0,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      }),
    );
    pillar.position.y = 2.7;
    pillar.renderOrder = 5;
    group.add(pillar);
    office.add(group);
    return {
      id: agent.id, index, group, body, head, armL, armR, legs, ring, pillar,
      deskPos: new THREE.Vector3(desk[0], 0, desk[1]),
      deskRot: desk[2],
      relaxSpot: {
        pos: new THREE.Vector3(relax[0], 0, relax[1]),
        rotY: relax[2], pose: relax[3], seatH: relax[4],
      },
      phase: index * 1.7,
    };
  }
  const rigs = agents.map((agent, i) => buildAgent(agent, i));
  // Quelques plantes d'ambiance supplémentaires
  pottedPlant(-4.7, 6.2, 1.0);
  pottedPlant(4.7, 6.2, 1.0, "#14b8c4");
  pottedPlant(-15.3, 8.6, 1.2);
  planter(-11.5, 9.9, 3.2, 0.85);
  planter(11.5, 9.9, 3.2, 0.85);
  bush(office, -15.6, 0, -8.9, 1.1);
  bush(office, 4.9, 0, -9.8, 0.95);

  // Ombres sélectives : seuls les volumes assez grands projettent, pour
  // garder un rendu fluide même sur téléphone.
  office.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const mat = obj.material;
    if (!mat || mat.transparent || mat.isMeshBasicMaterial) return;
    if (obj.userData.agentId !== undefined) return;
    obj.geometry.computeBoundingSphere();
    const r = obj.geometry.boundingSphere ? obj.geometry.boundingSphere.radius : 0;
    const worldY = new THREE.Vector3();
    obj.getWorldPosition(worldY);
    if ((r > 0.8 || obj.userData.cast) && worldY.y > -0.2) obj.castShadow = true;
  });

  // ---- Modes Jour / Nuit / Néon
  function setMode(next) {
    mode = next;
    const night = mode !== "jour";
    const neon = mode === "neon";
    dayGroup.visible = !night;
    nightGroup.visible = night;
    scene.fog.color.set(neon ? 0x1a0b33 : night ? 0x14224d : 0xbfe3f7);
    hemi.color.set(neon ? 0xff9de2 : night ? 0x8fb8ff : 0xd8f0ff);
    hemi.groundColor.set(neon ? 0x1b2a6b : night ? 0x24304f : 0xffe6c4);
    hemi.intensity = neon ? 0.78 : night ? 0.98 : 0.92;
    sun.color.set(neon ? 0x9be7ff : night ? 0xaec6ff : 0xfff2da);
    sun.intensity = neon ? 1.3 : night ? 1.65 : 2.25;
    fill.color.set(neon ? 0xff5fd2 : night ? 0x6d8fd0 : 0xbfe8ff);
    fill.intensity = neon ? 0.8 : night ? 0.4 : 0.5;
    renderer.toneMappingExposure = neon ? 1.16 : night ? 1.16 : 1.12;
    for (const pl of nightLights) {
      if (night && !pl.parent) scene.add(pl);
      if (!night && pl.parent) scene.remove(pl);
    }
    neonMagenta.intensity = neon ? 90 : night ? 14 : 0;
    neonCyan.intensity = neon ? 90 : night ? 18 : 0;
    for (const pl of warmLights) pl.intensity = night ? 42 : 0;
    for (const [mat, jour, nuit, neonCol] of themed) {
      mat.color.set(neon ? neonCol : night ? nuit : jour);
    }
    for (const led of anim.ledMats) {
      led.opacity = neon ? 1 : night ? 0.95 : 0.65;
      led.color.set(neon ? "#ff5fd2" : "#0fb9d8");
    }
    if (anim.stringMat) anim.stringMat.emissiveIntensity = night ? 1.6 : 0.12;
    if (anim.glassMat) anim.glassMat.opacity = night ? 0.12 : 0.2;
    if (anim.neonSign) anim.neonSign.material.opacity = neon ? 1 : night ? 0.9 : 0;
    if (holoParts) {
      for (const m of holoParts.blendMats) {
        m.blending = night ? THREE.AdditiveBlending : THREE.NormalBlending;
        m.needsUpdate = true;
      }
      holoParts.shell.material.opacity = night ? 0.2 : 0.13;
      holoParts.core.material.opacity = night ? 0.3 : 0.2;
    }
    edgeLightMat.opacity = night ? 0.95 : 0.25;
    for (const glow of thrusterGlowMats) glow.opacity = night ? 1 : 0.8;
    moteMat.opacity = neon ? 0.6 : night ? 0.5 : 0.16;
    moteMat.color.set(neon ? 0xff9de2 : 0xffe3a3);
    for (const a of auroras) a.material.opacity = neon ? 1 : 0.9;
  }
  setMode(mode);

  // ---- Caméra libre à 360° + interactions
  const cam = {
    azimuth: 0.58, polar: 0.94, zoom: 1, tx: 0, tz: 0.4,
    freeTarget: false, lastInteract: performance.now(), lastSelected: null,
  };
  if (container.clientWidth > 0 && container.clientWidth < 600) cam.azimuth = 0.34;
  const normalizeAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const nearestAzimuth = (target) => cam.azimuth + normalizeAngle(target - cam.azimuth);
  function applyCamera() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const aspect = w / h;
    const fitH = aspect < 1
      ? Math.max(25, Math.min(36, 38 / aspect))
      : Math.max(22, Math.min(33, 43 / aspect));
    const viewH = fitH / cam.zoom;
    camera.left = (-viewH * aspect) / 2;
    camera.right = (viewH * aspect) / 2;
    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    camera.updateProjectionMatrix();
    const r = 42;
    camera.position.set(
      cam.tx + r * Math.sin(cam.polar) * Math.sin(cam.azimuth),
      r * Math.cos(cam.polar),
      cam.tz + r * Math.sin(cam.polar) * Math.cos(cam.azimuth),
    );
    camera.lookAt(cam.tx, 0.4, cam.tz);
  }
  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h);
    applyCamera();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  let dragging = false;
  let moved = 0;
  let lastX = 0, lastY = 0, lastMoveAt = 0;
  let velAzimuth = 0, velPolar = 0;
  let spin360 = null;
  let flyover = null;
  const pointers = new Map();
  let pinchDist = 0, pinchAngle = 0;
  const el = renderer.domElement;
  function onDown(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cam.lastInteract = performance.now();
    spin360 = null; flyover = null;
    velAzimuth = 0; velPolar = 0;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      if (a && b) {
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
        pinchAngle = Math.atan2(b.y - a.y, b.x - a.x);
      }
      dragging = false; moved = 99;
      return;
    }
    dragging = true; moved = 0;
    lastX = e.clientX; lastY = e.clientY;
    lastMoveAt = performance.now();
    try { el.setPointerCapture(e.pointerId); } catch { /* capture optionnelle */ }
  }
  function onMove(e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cam.lastInteract = performance.now();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      if (a && b) {
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        if (pinchDist > 0) cam.zoom = THREE.MathUtils.clamp(cam.zoom * (dist / pinchDist), 0.55, 3);
        cam.azimuth -= normalizeAngle(angle - pinchAngle);
        pinchDist = dist; pinchAngle = angle;
        applyCamera();
      }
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
    cam.azimuth += dAzimuth; // 360° libre, jamais borné
    cam.polar = THREE.MathUtils.clamp(cam.polar + dPolar, 0.48, 1.3);
    velAzimuth = velAzimuth * 0.65 + (dAzimuth / dtEvent) * 0.35;
    velPolar = velPolar * 0.65 + (dPolar / dtEvent) * 0.35;
    applyCamera();
  }
  const raycaster = new THREE.Raycaster();
  function onUp(e) {
    const wasPinch = pointers.size > 1;
    pointers.delete(e.pointerId);
    pinchDist = 0;
    dragging = false;
    cam.lastInteract = performance.now();
    if (wasPinch) { velAzimuth = 0; velPolar = 0; return; }
    if (moved > 6) return; // vrai glissement : l'inertie prend le relais
    velAzimuth = 0; velPolar = 0;
    const rect = el.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(office.children, true);
    for (const hit of hits) {
      const id = hit.object.userData.agentId;
      if (typeof id === "number") { onSelect(id); return; }
    }
  }
  function onCancel(e) {
    pointers.delete(e.pointerId);
    pinchDist = 0;
    dragging = false;
    velAzimuth = 0; velPolar = 0;
  }
  function onWheel(e) {
    e.preventDefault();
    cam.lastInteract = performance.now();
    cam.zoom = THREE.MathUtils.clamp(cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.55, 3);
    applyCamera();
  }
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointercancel", onCancel);
  el.addEventListener("wheel", onWheel, { passive: false });

  function camCommand(cmd) {
    cam.lastInteract = performance.now();
    if (cmd === "zoom-in") cam.zoom = THREE.MathUtils.clamp(cam.zoom * 1.25, 0.55, 3);
    if (cmd === "zoom-out") cam.zoom = THREE.MathUtils.clamp(cam.zoom / 1.25, 0.55, 3);
    if (cmd === "flyover") {
      flyover = {
        fromAzimuth: cam.azimuth, fromPolar: cam.polar, fromZoom: cam.zoom,
        fromTx: cam.tx, fromTz: cam.tz,
        start: performance.now(), duration: reduced ? 1500 : 14000,
      };
      spin360 = null; velAzimuth = 0; velPolar = 0;
    }
    if (cmd === "rotate-360") {
      spin360 = { from: cam.azimuth, start: performance.now(), duration: reduced ? 700 : 3000 };
      velAzimuth = 0; velPolar = 0;
    }
    if (cmd === "reset" || cmd === "view-qg") {
      spin360 = null; flyover = null; velAzimuth = 0; velPolar = 0;
      cam.azimuth = nearestAzimuth(0.58); cam.polar = 0.94; cam.zoom = 1;
      cam.tx = 0; cam.tz = 0.4; cam.freeTarget = false;
    }
    const views = {
      "view-salon": { tx: -12.4, tz: -1.5, zoom: 1.9, azimuth: 0.95 },
      "view-cafe": { tx: -8.4, tz: -7.4, zoom: 2.0, azimuth: 0.3 },
      "view-jardin": { tx: 10.8, tz: -4.2, zoom: 1.9, azimuth: 0.15 },
      "view-tech": { tx: 8.5, tz: 3.7, zoom: 1.8, azimuth: -0.45 },
    };
    const view = views[cmd];
    if (view) {
      spin360 = null; flyover = null; velAzimuth = 0; velPolar = 0;
      cam.tx = view.tx; cam.tz = view.tz; cam.zoom = view.zoom;
      cam.azimuth = nearestAzimuth(view.azimuth); cam.polar = 0.98; cam.freeTarget = true;
    }
    applyCamera();
  }

  // ---- Boucle d'animation
  let sceneVisible = true;
  const io = new IntersectionObserver(
    (entries) => { sceneVisible = entries[0]?.isIntersecting ?? true; },
    { threshold: 0.02 },
  );
  io.observe(container);
  const clockT = new THREE.Clock();
  let raf = 0;
  const v = new THREE.Vector3();
  const target = new THREE.Vector3();
  let briefFlashUntil = 0;
  let wasWorking = false;
  const lerpAngle = (a, b, k) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * k;
  };
  function animate() {
    raf = requestAnimationFrame(animate);
    if (!sceneVisible) { clockT.getDelta(); return; }
    const dt = Math.min(clockT.getDelta(), 0.05);
    const t = clockT.elapsedTime;
    const amp = reduced ? 0.25 : 1;
    const states = getStates() || {};
    const selectedId = getSelectedId();

    if (cam.lastSelected !== selectedId) {
      cam.lastSelected = selectedId;
      cam.freeTarget = false;
    }
    if (!cam.freeTarget && !flyover) {
      const focusRig = rigs.find((r) => r.id === selectedId);
      const targetTx = focusRig ? focusRig.group.position.x * 0.5 : 0;
      const targetTz = focusRig ? focusRig.group.position.z * 0.5 + 0.2 : 0.4;
      cam.tx += (targetTx - cam.tx) * 0.06;
      cam.tz += (targetTz - cam.tz) * 0.06;
    }
    if (flyover) {
      const progress = Math.min((performance.now() - flyover.start) / flyover.duration, 1);
      const smooth = progress - Math.sin(progress * Math.PI * 2) / (Math.PI * 2);
      const envelope = Math.sin(progress * Math.PI);
      cam.azimuth = flyover.fromAzimuth + smooth * Math.PI * 2;
      cam.polar = THREE.MathUtils.clamp(
        flyover.fromPolar - 0.18 * envelope + 0.07 * Math.sin(progress * Math.PI * 2), 0.48, 1.3);
      cam.zoom = THREE.MathUtils.clamp(flyover.fromZoom * (1 + 0.35 * envelope), 0.55, 3);
      cam.tx = flyover.fromTx + Math.sin(progress * Math.PI * 2) * 4.2 * envelope;
      cam.tz = flyover.fromTz + Math.cos(progress * Math.PI * 2) * 1.5 * envelope;
      cam.lastInteract = performance.now();
      if (progress >= 1) {
        cam.polar = flyover.fromPolar; cam.zoom = flyover.fromZoom;
        cam.tx = flyover.fromTx; cam.tz = flyover.fromTz;
        flyover = null;
      }
    }
    if (spin360) {
      const progress = Math.min((performance.now() - spin360.start) / spin360.duration, 1);
      const eased = progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;
      cam.azimuth = spin360.from + eased * Math.PI * 2;
      cam.lastInteract = performance.now();
      if (progress >= 1) spin360 = null;
    } else if (!flyover && !dragging && pointers.size === 0 &&
      (Math.abs(velAzimuth) > 0.02 || Math.abs(velPolar) > 0.02)) {
      cam.azimuth += velAzimuth * dt;
      cam.polar = THREE.MathUtils.clamp(cam.polar + velPolar * dt, 0.48, 1.3);
      const decay = Math.exp(-dt * (reduced ? 5 : 2.1));
      velAzimuth *= decay; velPolar *= decay;
      cam.lastInteract = performance.now();
    }
    if (!dragging && !spin360 && !flyover && Math.abs(cam.azimuth) > Math.PI * 40) {
      cam.azimuth = normalizeAngle(cam.azimuth);
    }
    // Murs fantômes quand la caméra passe derrière (tour à 360°)
    const backOpacity = 0.06 + 0.94 * THREE.MathUtils.clamp((Math.cos(cam.azimuth) + 0.25) / 0.5, 0, 1);
    const leftOpacity = 0.06 + 0.94 * THREE.MathUtils.clamp((Math.sin(cam.azimuth) + 0.25) / 0.5, 0, 1);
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
    if (!reduced && !flyover && performance.now() - cam.lastInteract > 8000 && !cam.freeTarget) {
      cam.azimuth += dt * 0.018; // survol très lent, façon vidéo
    }
    applyCamera();

    // Agents
    for (const rig of rigs) {
      const state = states[rig.id] ?? "relax";
      const p = rig.phase;
      const relaxing = state === "relax";
      target.copy(relaxing ? rig.relaxSpot.pos : rig.deskPos);
      const dx = target.x - rig.group.position.x;
      const dz = target.z - rig.group.position.z;
      const dist = Math.hypot(dx, dz);
      const walking = dist > 0.12;
      if (walking) {
        const speed = Math.min(dist, dt * 2.7 * amp + dt * 0.7);
        rig.group.position.x += (dx / dist) * speed;
        rig.group.position.z += (dz / dist) * speed;
        rig.group.rotation.y = lerpAngle(rig.group.rotation.y, Math.atan2(dx, dz), 0.12);
      } else {
        rig.group.position.x = target.x;
        rig.group.position.z = target.z;
        rig.group.rotation.y = lerpAngle(
          rig.group.rotation.y, relaxing ? rig.relaxSpot.rotY : rig.deskRot, 0.08);
      }
      const pose = rig.relaxSpot.pose;
      const seated = !walking && (!relaxing || pose === "sit" || pose === "lie");
      const bodyTargetY = walking ? 1.0
        : relaxing && pose === "lie" ? 0.92
        : seated ? (relaxing ? rig.relaxSpot.seatH + 0.08 : 0.7)
        : 1.0;
      rig.body.position.y += (bodyTargetY - rig.body.position.y) * 0.1;
      rig.body.rotation.x += (((relaxing && pose === "lie" && !walking) ? -0.62 : 0) - rig.body.rotation.x) * 0.08;
      const hipTarget = seated ? -Math.PI / 2.25 : walking ? 0 : -0.06;
      const kneeTarget = seated ? Math.PI / 2.25 : 0.08;
      rig.legs.forEach((leg, li) => {
        if (walking) {
          const swing = Math.sin(t * 9 + p + li * Math.PI) * 0.55 * amp;
          leg.hip.rotation.x = swing;
          leg.knee.rotation.x = Math.max(0, -swing) * 0.9 + 0.08;
        } else {
          leg.hip.rotation.x += (hipTarget - leg.hip.rotation.x) * 0.12;
          leg.knee.rotation.x += (kneeTarget - leg.knee.rotation.x) * 0.12;
        }
      });
      const typingSpeed = state === "working" ? 11 : state === "idle" ? 5 : 0;
      const typingAmp = state === "working" ? 0.15 : state === "idle" ? 0.07 : 0;
      const burst = state === "idle" ? Math.max(0, Math.sin(t * 0.5 + p)) : 1;
      if (walking) {
        const swing = Math.sin(t * 9 + p) * 0.55 * amp;
        rig.armL.rotation.x = swing; rig.armR.rotation.x = -swing;
        rig.armL.rotation.z = -0.14; rig.armR.rotation.z = 0.14;
        rig.head.rotation.y = Math.sin(t * 2 + p) * 0.12 * amp;
        rig.head.rotation.x = 0.02;
      } else if (relaxing) {
        if (pose === "stretch") {
          const lift = (Math.sin(t * 0.9 + p) * 0.5 + 0.5) * amp;
          rig.armL.rotation.z = -0.2 - lift * 2.3;
          rig.armR.rotation.z = 0.2 + lift * 2.3;
          rig.armL.rotation.x = -0.15; rig.armR.rotation.x = -0.15;
          rig.head.rotation.x = -0.18 * lift;
          rig.head.rotation.y = Math.sin(t * 0.6 + p) * 0.2 * amp;
        } else if (pose === "lie") {
          rig.armL.rotation.x = -2.6; rig.armR.rotation.x = -0.3;
          rig.armL.rotation.z = -0.5; rig.armR.rotation.z = 0.35;
          rig.head.rotation.y = Math.sin(t * 0.5 + p) * 0.25 * amp;
          rig.head.rotation.x = 0.15;
        } else if (pose === "sit") {
          rig.armL.rotation.x = -0.38 + Math.sin(t * 1.1 + p) * 0.07 * amp;
          rig.armR.rotation.x = -0.38 + Math.cos(t * 0.9 + p) * 0.07 * amp;
          rig.armL.rotation.z = -0.3; rig.armR.rotation.z = 0.3;
          rig.head.rotation.y = Math.sin(t * 0.55 + p) * 0.45 * amp;
          rig.head.rotation.x = -0.04 + Math.sin(t * 0.8 + p) * 0.04 * amp;
        } else {
          rig.armL.rotation.x = -0.3 + Math.sin(t * 1.7 + p) * 0.24 * amp;
          rig.armR.rotation.x = -0.3 + Math.cos(t * 1.4 + p) * 0.24 * amp;
          rig.armL.rotation.z = -0.2; rig.armR.rotation.z = 0.2;
          rig.head.rotation.y = Math.sin(t * 0.9 + p) * 0.3 * amp;
          rig.head.rotation.x = Math.sin(t * 2.2 + p) * 0.05 * amp;
        }
      } else if (state === "approval") {
        rig.armR.rotation.z = -2.55 + Math.sin(t * 6 + p) * 0.28 * amp;
        rig.armR.rotation.x = -0.25;
        rig.armL.rotation.x = -0.85 + Math.sin(t * 5 + p) * 0.06 * amp;
        rig.armL.rotation.z = -0.16;
        rig.head.rotation.y = Math.sin(t * 1.6 + p) * 0.22 * amp;
        rig.head.rotation.x = -0.08;
      } else if (state === "speaking") {
        rig.armR.rotation.z = 0.16; rig.armL.rotation.z = -0.16;
        rig.armR.rotation.x = -0.9 + Math.sin(t * 3.2 + p) * 0.12 * amp;
        rig.armL.rotation.x = -0.9 + Math.cos(t * 3.2 + p) * 0.12 * amp;
        rig.head.rotation.y = normalizeAngle(cam.azimuth - rig.group.rotation.y) * 0.7;
        rig.head.rotation.x = Math.sin(t * 4 + p) * 0.05 * amp;
      } else if (state === "done") {
        rig.armR.rotation.z = -2.4 + Math.sin(t * 3 + p) * 0.14 * amp;
        rig.armL.rotation.z = 2.4 - Math.cos(t * 3 + p) * 0.14 * amp;
        rig.armR.rotation.x = -0.2; rig.armL.rotation.x = -0.2;
        rig.head.rotation.x = -0.12;
        rig.head.rotation.y = Math.sin(t * 2 + p) * 0.15 * amp;
      } else {
        rig.armR.rotation.z = 0.16; rig.armL.rotation.z = -0.16;
        rig.armL.rotation.x = -0.88 + Math.sin(t * typingSpeed + p) * typingAmp * burst * amp;
        rig.armR.rotation.x = -0.88 + Math.cos(t * typingSpeed + p * 1.3) * typingAmp * burst * amp;
        rig.head.rotation.y = Math.sin(t * 0.7 + p) * (state === "working" ? 0.08 : 0.3) * amp;
        rig.head.rotation.x = state === "working" ? 0.13 : 0.03;
      }
      const bounce = walking
        ? Math.abs(Math.sin(t * 9 + p)) * 0.055
        : state === "done" ? Math.abs(Math.sin(t * 4 + p)) * 0.07
        : Math.sin(t * 2 + p) * 0.014;
      rig.group.position.y = bounce * amp;
      const isSelected = selectedId === rig.id;
      if (state === "approval") {
        rig.ring.material.color.set("#ffb020");
        rig.ring.material.opacity = 0.6 + Math.sin(t * 5 + p) * 0.35;
        const s = 1 + Math.sin(t * 5 + p) * 0.07;
        rig.ring.scale.set(s, s, 1);
      } else if (isSelected) {
        rig.ring.material.opacity = 0.85;
        rig.ring.scale.set(1, 1, 1);
      } else {
        rig.ring.material.opacity = 0;
      }
      const pillarTarget = state === "approval" ? 0.15 + Math.sin(t * 4 + p) * 0.05 : 0;
      rig.pillar.material.opacity += (pillarTarget - rig.pillar.material.opacity) * 0.12;
      rig.pillar.rotation.y = t * 0.7 + p;
      v.set(rig.group.position.x, 3.05 + rig.group.position.y, rig.group.position.z);
      v.project(camera);
      const w = container.clientWidth, h = container.clientHeight;
      const lx = Math.min(Math.max(((v.x + 1) / 2) * w, 46), Math.max(w - 46, 46));
      const ly = ((-v.y + 1) / 2) * h;
      onLabel(rig.id, lx, ly, v.z < 1);
    }

    // Hologramme : cyan le jour, vert à l'arrivée d'un brief, orange si un
    // accord est attendu, violet la nuit, magenta en néon (comme la vidéo).
    const stateValues = Object.values(states);
    const anyApproval = stateValues.includes("approval");
    const anyWorking = stateValues.includes("working") || stateValues.includes("speaking");
    const anyDone = stateValues.includes("done");
    if (anyWorking && !wasWorking) briefFlashUntil = performance.now() + 2600;
    wasWorking = anyWorking;
    const briefFlash = performance.now() < briefFlashUntil;
    const night = mode !== "jour";
    const neon = mode === "neon";
    holoParts.target.set(
      anyDone || briefFlash ? "#2ee66b"
        : anyApproval ? "#ff8a00"
        : neon ? "#ff2fb3"
        : night ? "#a855f7"
        : "#0fb9d8");
    holoParts.color.lerp(holoParts.target, 0.045);
    holoParts.shell.material.color.copy(holoParts.color);
    holoParts.lineMat.color.copy(holoParts.color);
    holoParts.core.material.color.copy(holoParts.color);
    holoParts.beam.material.color.copy(holoParts.color);
    holoParts.nodeMat.color.copy(holoParts.color).lerp(new THREE.Color("#ffffff"), 0.55);
    holoParts.holoLight.color.copy(holoParts.color);
    holoParts.holoLight.intensity = (night ? 44 : 26) + Math.sin(t * 2.2) * 7 * amp + (briefFlash ? 26 : 0);
    holoParts.globe.rotation.y = t * 0.32 * amp;
    holoParts.globe.rotation.z = Math.sin(t * 0.35) * 0.1 * amp;
    holoParts.core.scale.setScalar(1 + Math.sin(t * 2.6) * 0.1 * amp);
    holo.position.y = 4.05 + Math.sin(t * 0.9) * 0.13 * amp;
    holoParts.orbitRing.rotation.z = t * 0.45 * amp;
    holoParts.orbitRing2.rotation.z = -t * 0.32 * amp;

    // Vie de la scène
    for (const cloudG of clouds) {
      cloudG.position.x += dt * 0.35 * amp;
      if (cloudG.position.x > 38) cloudG.position.x = -38;
    }
    mini1.position.y = 3.5 + Math.sin(t * 0.5) * 0.35 * amp;
    mini2.position.y = 5.5 + Math.cos(t * 0.42) * 0.4 * amp;
    office.position.y = Math.sin(t * 0.55) * 0.09 * amp; // l'île flotte doucement
    for (const a of auroras) {
      if (a.material.map) a.material.map.offset.x = t * 0.008 * amp;
    }
    motes.rotation.y = t * 0.014 * amp;
    if (anim.hammockGroup) anim.hammockGroup.rotation.x = Math.sin(t * 1.15) * 0.05 * amp;
    if (pingBall) {
      const rally = (t * 0.85) % 2;
      const k = rally < 1 ? rally : 2 - rally;
      pingBall.position.x = 12.35 + k * 2.5;
      pingBall.position.y = 1.06 + Math.sin(k * Math.PI) * 0.36 * amp;
      pingBall.position.z = 0.6 + Math.sin(t * 1.7) * 0.24;
      pingPaddles.forEach((paddle, i) => {
        paddle.position.z = 0.6 + Math.sin(t * 1.7 + i * 0.7) * 0.28 * amp;
        paddle.position.y = 1.32 + Math.sin(t * 3.4 + i * Math.PI) * 0.07 * amp;
      });
    }
    for (const fish of koi) {
      const a = t * 0.45 * amp + fish.userData.phase;
      const r = fish.userData.radius;
      fish.position.set(12.9 + Math.cos(a) * r * 1.25, 0.4, -2.9 + Math.sin(a) * r * 0.8);
      fish.rotation.y = -a;
    }
    for (const ripple of anim.ripples) {
      const cycle = (t * 0.3 + ripple.userData.phase) % 1;
      const sc = 0.6 + cycle * 2.4;
      ripple.scale.set(sc * 1.25, sc * 0.85, 1);
      ripple.material.opacity = (1 - cycle) * 0.45;
    }
    for (const puff of anim.steam) {
      const cycle = (t * 0.28 + puff.userData.phase) % 1;
      puff.position.y = puff.userData.y + cycle * 0.85;
      puff.position.x = puff.userData.x + Math.sin(t * 2 + cycle * 6) * 0.07;
      const sc = 0.22 + cycle * 0.42;
      puff.scale.set(sc, sc, 1);
      puff.material.opacity = Math.sin(cycle * Math.PI) * 0.3;
    }
    anim.plants.forEach((plantGroup, i) => {
      plantGroup.rotation.z = Math.sin(t * 0.9 + i * 1.3) * 0.014 * amp;
    });
    // Drone en patrouille douce au-dessus du centre
    const droneAngle = t * 0.14 * amp;
    drone.position.set(
      Math.cos(droneAngle) * 9.5,
      6.6 + Math.sin(t * 1.4) * 0.32 * amp,
      -3.2 + Math.sin(droneAngle) * 4.6,
    );
    drone.rotation.y = -droneAngle + Math.PI / 2;
    drone.rotation.z = Math.sin(t * 1.1) * 0.07 * amp;
    for (const rotor of rotors) rotor.rotation.y = t * 42 * amp;
    droneLightMat.color.set(Math.sin(t * 5) > 0 ? "#ff6b5e" : "#5e1a14");
    // Robot aspirateur dans l'allée sud
    const robotCycle = (t * 0.04 * amp) % 2;
    const rk = robotCycle < 1 ? robotCycle : 2 - robotCycle;
    robot.position.x = -12.5 + rk * 25;
    robot.position.z = 5.35 + Math.sin(t * 0.7) * 0.16;
    robot.rotation.y = robotCycle < 1 ? Math.PI / 2 : -Math.PI / 2;
    robotLightMat.color.set(Math.sin(t * 3.2) > 0 ? "#2ec4b6" : "#14524b");
    // Chat orange qui se promène autour de la table centrale
    const catAngle = t * 0.22 * amp;
    const catX = Math.cos(catAngle) * 5.1;
    const catZ = -0.9 + Math.sin(catAngle) * 4.4;
    cat.position.set(catX, Math.abs(Math.sin(t * 7)) * 0.03 * amp, catZ);
    cat.rotation.y = Math.atan2(-Math.sin(catAngle) * 5.1, Math.cos(catAngle) * 4.4);
    catTail.rotation.z = Math.sin(t * 1.8) * 0.3 * amp;
    catLegs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(t * 7 + (i % 2) * Math.PI + Math.floor(i / 2) * 0.6) * 0.4 * amp;
    });
    confetti.visible = anyDone;
    if (anyDone) {
      const pos = confettiGeo.getAttribute("position");
      for (let i = 0; i < confettiCount; i++) {
        let y = pos.getY(i) - confettiVel[i * 2] * dt * (reduced ? 0.4 : 1);
        if (y < 0.1) y = 8.5 + Math.random() * 1.5;
        pos.setY(i, y);
        pos.setX(i, pos.getX(i) + Math.sin(t * 2.4 + confettiVel[i * 2 + 1]) * dt * 0.55);
      }
      pos.needsUpdate = true;
    }
    if (frameCount++ % 3 === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }
  let frameCount = 0;
  animate();

  function dispose() {
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    el.removeEventListener("pointerdown", onDown);
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("pointercancel", onCancel);
    el.removeEventListener("wheel", onWheel);
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
    const seenGeo = new Set();
    const seenMat = new Set();
    scene.traverse((obj) => {
      if (obj.geometry && !seenGeo.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of mats) {
        if (seenMat.has(m)) continue;
        seenMat.add(m);
        if (m.map) m.map.dispose();
        m.dispose();
      }
    });
  }
  return { dispose, camCommand, setMode };
}
