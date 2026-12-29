import * as THREE from "three";

// ---------------------------------------------------------------------------
// Ton équipe : modifie les noms, rôles et couleurs ici, ou via le bouton
// "Mon équipe" dans la page (enregistré dans ton navigateur).
// ---------------------------------------------------------------------------
const DEFAULT_AGENTS = [
  { name: "Léa",   role: "Chef de projet",    color: "#ff6b5e", lead: true },
  { name: "Hugo",  role: "Commercial",        color: "#2ec4b6" },
  { name: "Mia",   role: "Marketing",         color: "#ffc53d" },
  { name: "Noah",  role: "Comptable",         color: "#8b7cf6" },
  { name: "Sofia", role: "Support client",    color: "#ef7aa8" },
  { name: "Jules", role: "Développeur",       color: "#4da3ff" },
  { name: "Inès",  role: "Rédactrice",        color: "#ff8a3d" },
  { name: "Karim", role: "Analyste data",     color: "#22b8cf" },
  { name: "Chloé", role: "Designer",          color: "#e5484d" },
  { name: "Adam",  role: "Juridique",         color: "#7bc950" },
  { name: "Lina",  role: "Organisation",      color: "#f2c94c" },
  { name: "Théo",  role: "Veille et recherche", color: "#9b5de5" },
  { name: "Nadia", role: "Dev experte front-end", color: "#00c2a8" },
  { name: "Omar",  role: "Dev expert back-end",   color: "#4361ee" },
  { name: "Emma",  role: "Dev experte DevOps",    color: "#f72585" },
  { name: "Yanis", role: "Expert IA agents LLM",  color: "#7209b7" },
  { name: "Sara",  role: "Experte IA data et ML", color: "#fb8500" },
  { name: "Milo",  role: "Expert IA prompt et éval", color: "#38b000" },
];
// Immense open space : 3 îlots de 6 bureaux + salon, café et jardin devant.
const SLOTS = [
  [-1.55, -6.2], [1.55, -6.2], [-1.55, -2.6], [1.55, -2.6], [-1.55, 1.0], [1.55, 1.0],
  [-12.05, -6.2], [-8.95, -6.2], [-12.05, -2.6], [-8.95, -2.6], [-12.05, 1.0], [-8.95, 1.0],
  [8.95, -6.2], [12.05, -6.2], [8.95, -2.6], [12.05, -2.6], [8.95, 1.0], [12.05, 1.0],
];
const SKIN = ["#f2c49b", "#c68863", "#8d5a3b", "#f7d7b5", "#a06a42"];

let agents = loadAgents();
let tasks = [];
let stats = JSON.parse(localStorage.getItem("bureau-stats") || "null") ||
  { projects: 0, tasksDone: 0, approvals: 0, rejections: 0 };
let mode = "nuit";

function loadAgents() {
  try {
    const saved = JSON.parse(localStorage.getItem("bureau-agents") || "null");
    if (Array.isArray(saved) && saved.length) return saved;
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

// ---------------------------------------------------------------------------
// Scène 3D
// ---------------------------------------------------------------------------
const container = document.getElementById("scene");
const labelsBox = document.getElementById("labels");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const hemi = new THREE.HemisphereLight(0x8b7cf6, 0x2a2145, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xbdb2ff, 1.6);
sun.position.set(9, 14, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -22; sun.shadow.camera.right = 22;
sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22;
scene.add(sun);

function mat(color, roughness) {
  return new THREE.MeshStandardMaterial({ color: color, roughness: roughness ?? 0.8 });
}
function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x || 0, y || 0, z || 0);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

const office = new THREE.Group();
scene.add(office);
const plateau = box(34.8, 0.9, 20.8, "#3a2f63", 0, -0.55, 0);
office.add(plateau);
office.add(box(34, 0.18, 20, "#d9b48a", 0, -0.09, 0));
const backWall = box(34, 3.6, 0.32, "#4a3f7d", 0, 1.8, -9.84);
const leftWall = box(0.32, 3.6, 20, "#4a3f7d", -16.84, 1.8, 0);
office.add(backWall, leftWall);
office.add(box(34, 0.22, 0.44, "#ffb020", 0, 3.68, -9.84));
office.add(box(0.44, 0.22, 20, "#ffb020", -16.84, 3.68, 0));
for (const wx of [-14.4, -9.6, -4.8, 0, 4.8, 9.6, 14.4]) {
  office.add(box(3.6, 2.2, 0.1, "#241d45", wx, 2.15, -9.65));
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(3.36, 1.96),
    new THREE.MeshStandardMaterial({ color: "#2b2a63", emissive: "#3d3a8f", emissiveIntensity: 0.55 })
  );
  glass.position.set(wx, 2.15, -9.59);
  office.add(glass);
}
// Tapis par îlot + table de réunion devant à gauche
for (const [ix, color] of [[0, "#5b4a9e"], [-10.5, "#2f6f6a"], [10.5, "#6d28a8"]]) {
  const carpet = box(6.4, 0.07, 11.4, color, ix, 0.035, -2.6);
  carpet.receiveShadow = true;
  office.add(carpet);
}
const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.05, 36), mat("#5b4a9e", 0.95));
rug.position.set(-10.3, 0.03, 7.1); rug.receiveShadow = true;
office.add(rug);
const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.12, 36), mat("#f3ead9", 0.55));
tableTop.position.set(-10.3, 0.95, 7.5); tableTop.castShadow = true;
office.add(tableTop);
const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.9, 16), mat("#8a6a4a", 0.7));
tableLeg.position.set(-10.3, 0.47, 7.5);
office.add(tableLeg);
// Plantes
for (const [px, pz] of [[-16, -9], [16, -9], [-5.4, -8.6], [5.4, -8.6], [-16, 3.4], [16, 3.2], [7.2, 8.8], [-14.8, 8.9]]) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.5, 16), mat("#c96f4a"));
  pot.position.set(px, 0.25, pz); pot.castShadow = true;
  office.add(pot);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.95, 8), mat(i % 2 ? "#2f9e6e" : "#3cb97f"));
    const a = (i / 6) * Math.PI * 2;
    leaf.position.set(px + Math.cos(a) * 0.16, 0.85, pz + Math.sin(a) * 0.16);
    leaf.rotation.set(Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45);
    office.add(leaf);
  }
}

let rigs = [];
function buildAgents() {
  for (const rig of rigs) { office.remove(rig.group); rig.label.remove(); }
  rigs = agents.map((agent, index) => {
    const slot = SLOTS[index] || [0, 0];
    const group = new THREE.Group();
    group.position.set(slot[0], 0, slot[1]);
    // Bureau + écran
    group.add(box(2.1, 0.12, 0.95, "#f3ead9", 0, 0.92, 0.55));
    group.add(box(0.1, 0.9, 0.8, "#8a6a4a", -0.92, 0.45, 0.55));
    group.add(box(0.1, 0.9, 0.8, "#8a6a4a", 0.92, 0.45, 0.55));
    group.add(box(1.25, 0.82, 0.07, "#241d45", 0, 1.46, 0.73));
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.13, 0.7),
      new THREE.MeshBasicMaterial({ color: agent.color })
    );
    screen.position.set(0, 1.46, 0.775);
    group.add(screen);
    group.add(box(0.95, 0.05, 0.34, "#3d3468", 0, 1.0, 0.27));
    // Chaise
    group.add(box(0.78, 0.12, 0.72, agent.color, 0, 0.62, -0.55));
    group.add(box(0.78, 0.95, 0.12, agent.color, 0, 1.15, -0.89));
    // Bonhomme
    const body = new THREE.Group();
    body.position.set(0, 0.68, -0.5);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.42, 6, 16), mat(agent.color, 0.65));
    torso.position.y = 0.52; torso.castShadow = true;
    body.add(torso);
    const head = new THREE.Group();
    head.position.y = 1.28;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 18), mat(SKIN[index % SKIN.length], 0.6));
    skull.castShadow = true;
    head.add(skull);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.355, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mat("#2a1e14", 0.85)
    );
    hair.position.y = 0.045; hair.rotation.x = -0.18;
    head.add(hair);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), mat("#1c1730", 0.3));
      eye.position.set(side * 0.12, 0.02, 0.315);
      head.add(eye);
    }
    body.add(head);
    const arms = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.38, 0.82, 0.02);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.42, 4, 10), mat(agent.color, 0.65));
      arm.position.y = -0.3; arm.castShadow = true;
      pivot.add(arm);
      pivot.rotation.x = -0.85;
      pivot.rotation.z = side * 0.18;
      body.add(pivot);
      return pivot;
    });
    group.add(body);
    office.add(group);

    const label = document.createElement("button");
    label.type = "button";
    label.className = "agent-label";
    label.style.borderColor = agent.color;
    label.textContent = agent.name + " · " + agent.role;
    label.addEventListener("click", () => toast(agent.name + " — " + agent.role));
    labelsBox.appendChild(label);

    return {
      agent: agent, group: group, head: head, armL: arms[0], armR: arms[1],
      label: label, phase: index * 1.7, state: "idle",
      anchor: new THREE.Vector3(slot[0], 2.85, slot[1] - 0.5),
    };
  });
}
buildAgents();

const cam = { azimuth: 0.32, polar: 0.98, zoom: 1 };
function applyCamera() {
  const w = container.clientWidth || 1;
  const h = container.clientHeight || 1;
  const aspect = w / h;
  const fitH = Math.max(19, Math.min(34, 38 / aspect));
  const viewH = fitH / cam.zoom;
  camera.left = (-viewH * aspect) / 2;
  camera.right = (viewH * aspect) / 2;
  camera.top = viewH / 2;
  camera.bottom = -viewH / 2;
  camera.updateProjectionMatrix();
  const r = 30;
  camera.position.set(
    r * Math.sin(cam.polar) * Math.sin(cam.azimuth),
    r * Math.cos(cam.polar),
    r * Math.sin(cam.polar) * Math.cos(cam.azimuth)
  );
  camera.lookAt(0, 0.6, 0);
}
function resize() {
  renderer.setSize(container.clientWidth, container.clientHeight);
  applyCamera();
}
new ResizeObserver(resize).observe(container);
resize();

let dragging = false, lastX = 0, lastY = 0;
renderer.domElement.addEventListener("pointerdown", (e) => {
  dragging = true; lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  cam.azimuth = THREE.MathUtils.clamp(cam.azimuth - (e.clientX - lastX) * 0.005, -0.95, 0.95);
  cam.polar = THREE.MathUtils.clamp(cam.polar - (e.clientY - lastY) * 0.004, 0.68, 1.18);
  lastX = e.clientX; lastY = e.clientY;
  applyCamera();
});
window.addEventListener("pointerup", () => { dragging = false; });

const clock = new THREE.Clock();
const v = new THREE.Vector3();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  for (const rig of rigs) {
    const p = rig.phase;
    if (rig.state === "approval") {
      rig.armR.rotation.z = -2.55 + Math.sin(t * 6 + p) * 0.28;
      rig.armR.rotation.x = -0.25;
      rig.head.rotation.y = Math.sin(t * 1.6 + p) * 0.22;
    } else if (rig.state === "working") {
      rig.armR.rotation.z = 0.18;
      rig.armL.rotation.x = -0.85 + Math.sin(t * 11 + p) * 0.16;
      rig.armR.rotation.x = -0.85 + Math.cos(t * 11 + p) * 0.16;
      rig.head.rotation.x = 0.14;
    } else {
      rig.armR.rotation.z = 0.18;
      const burst = Math.max(0, Math.sin(t * 0.5 + p));
      rig.armL.rotation.x = -0.85 + Math.sin(t * 5 + p) * 0.07 * burst;
      rig.armR.rotation.x = -0.85 + Math.cos(t * 5 + p) * 0.07 * burst;
      rig.head.rotation.y = Math.sin(t * 0.7 + p) * 0.3;
      rig.head.rotation.x = 0.03;
    }
    rig.group.position.y = Math.sin(t * 2 + p) * 0.015;
    v.copy(rig.anchor);
    v.project(camera);
    const x = ((v.x + 1) / 2) * container.clientWidth;
    const y = ((-v.y + 1) / 2) * container.clientHeight;
    rig.label.style.transform =
      "translate(-50%, -100%) translate(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px)";
    rig.label.classList.toggle("approval", rig.state === "approval");
    rig.label.textContent = rig.state === "approval"
      ? rig.agent.name + " · A besoin de toi"
      : rig.agent.name + " · " + rig.agent.role;
  }
  renderer.render(scene, camera);
}
animate();

// ---------------------------------------------------------------------------
// Mode jour / nuit
// ---------------------------------------------------------------------------
document.getElementById("btn-mode").addEventListener("click", (e) => {
  mode = mode === "nuit" ? "jour" : "nuit";
  document.body.classList.toggle("jour", mode === "jour");
  e.target.textContent = mode === "nuit" ? "Mode jour" : "Mode nuit";
  const jour = mode === "jour";
  hemi.color.set(jour ? 0xcfe6ff : 0x8b7cf6);
  hemi.groundColor.set(jour ? 0xffe3c2 : 0x2a2145);
  hemi.intensity = jour ? 1.15 : 0.9;
  sun.color.set(jour ? 0xfff1d6 : 0xbdb2ff);
  sun.intensity = jour ? 2.4 : 1.6;
  backWall.material = mat(jour ? "#f3ead9" : "#4a3f7d", 0.9);
  leftWall.material = mat(jour ? "#f3ead9" : "#4a3f7d", 0.9);
  plateau.material = mat(jour ? "#7a6cc9" : "#3a2f63", 0.85);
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
  toast("Équipe enregistrée.");
});

// ---------------------------------------------------------------------------
// Workflow simulé : brief -> tâches -> approbations -> document final
// Remplace simulateResult() par un appel à ton backend IA quand tu seras prêt
// (jamais de clé API directement dans ce fichier : voir le README).
// ---------------------------------------------------------------------------
const TASK_TEMPLATES = [
  { roleIndex: 2, title: "Idées et angles", text: "Trois angles possibles, du plus sûr au plus audacieux, avec une phrase pour chacun." },
  { roleIndex: 1, title: "Message principal", text: "Le message central, formulé simplement, avec l'argument qui donne envie d'agir." },
  { roleIndex: 3, title: "Chiffres et budget", text: "Les chiffres utiles du projet. Tout chiffre manquant est marqué « à compléter »." },
  { roleIndex: 4, title: "Réponses aux questions fréquentes", text: "Les questions que les clients poseront, avec une réponse courte pour chacune." },
  { roleIndex: 0, title: "Plan d'action", text: "Les prochaines étapes, dans l'ordre, avec qui fait quoi." },
];
const COLUMNS = [
  ["scheduled", "Prévues"], ["in_progress", "En cours"],
  ["on_hold", "En attente de ton accord"], ["done", "Terminées"],
];

function renderStats() {
  document.getElementById("stats").innerHTML =
    "<li>Projets lancés : <strong>" + stats.projects + "</strong></li>" +
    "<li>Tâches terminées : <strong>" + stats.tasksDone + "</strong></li>" +
    "<li>Propositions approuvées : <strong>" + stats.approvals + "</strong></li>" +
    "<li>Corrections demandées : <strong>" + stats.rejections + "</strong></li>";
}
renderStats();

function setAgentState(agentIndex, state) {
  if (rigs[agentIndex]) rigs[agentIndex].state = state;
}

function renderBoard() {
  const board = document.getElementById("board");
  board.innerHTML = "";
  for (const [status, label] of COLUMNS) {
    const col = document.createElement("div");
    col.className = "column";
    col.innerHTML = "<h3>" + label + "</h3>";
    for (const task of tasks.filter((t) => t.status === status)) {
      const agent = agents[task.agentIndex];
      const card = document.createElement("div");
      card.className = "task";
      let html = '<span class="who" style="color:' + esc(agent.color) + '">' +
        esc(agent.name) + " · " + esc(agent.role) + "</span><p><strong>" + esc(task.title) + "</strong></p>";
      if (task.result) html += '<p class="result">' + esc(task.result) + "</p>";
      if (task.feedback) html += '<p class="result">Ta remarque : ' + esc(task.feedback) + "</p>";
      card.innerHTML = html;
      if (status === "on_hold") {
        const actions = document.createElement("div");
        actions.className = "actions";
        const approve = document.createElement("button");
        approve.textContent = "Approuver";
        approve.className = "primary";
        approve.addEventListener("click", () => approveTask(task));
        const reject = document.createElement("button");
        reject.textContent = "Refuser avec une remarque";
        reject.addEventListener("click", () => {
          const feedback = prompt("Qu'est-ce qui doit changer ?");
          if (feedback) rejectTask(task, feedback);
        });
        actions.append(approve, reject);
        card.appendChild(actions);
      }
      col.appendChild(card);
    }
    board.appendChild(col);
  }
  const done = tasks.filter((t) => t.status === "done").length;
  document.getElementById("progress-bar").style.width =
    (tasks.length ? (done / tasks.length) * 100 : 0) + "%";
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

let currentBrief = "";
function runQueue() {
  const next = tasks.find((t) => t.status === "scheduled");
  if (!next) {
    if (tasks.length && tasks.every((t) => t.status === "done")) finishProject();
    return;
  }
  next.status = "in_progress";
  setAgentState(next.agentIndex, "working");
  toast(agents[next.agentIndex].name + " commence « " + next.title + " ».");
  renderBoard();
  setTimeout(() => {
    next.result = simulateResult(next, currentBrief);
    next.feedback = null;
    next.status = "on_hold";
    setAgentState(next.agentIndex, "approval");
    toast(agents[next.agentIndex].name + " a besoin de toi : « " + next.title + " » attend ton accord.");
    renderBoard();
    runQueue();
  }, 2600 + Math.random() * 2200);
}
function approveTask(task) {
  task.status = "done";
  stats.approvals += 1;
  stats.tasksDone += 1;
  saveStats(); renderStats();
  setAgentState(task.agentIndex, "idle");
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
    return "## " + t.title + " — " + agent.name + " (" + agent.role + ")\n" + t.result;
  }).join("\n\n");
  document.getElementById("output").textContent = output;
  document.getElementById("output-wrap").hidden = false;
  toast("Document final prêt.");
}

document.getElementById("btn-brief").addEventListener("click", () => {
  const brief = document.getElementById("brief").value.trim();
  if (brief.length < 10) { toast("Écris un brief un peu plus détaillé."); return; }
  currentBrief = brief;
  tasks = TASK_TEMPLATES.map((template) => ({
    title: template.title,
    agentIndex: Math.min(template.roleIndex, agents.length - 1),
    template: template,
    status: "scheduled",
    result: null,
    feedback: null,
  }));
  stats.projects += 1;
  saveStats(); renderStats();
  document.getElementById("project-title").textContent = "Projet en cours";
  document.getElementById("board-panel").hidden = false;
  document.getElementById("output-wrap").hidden = true;
  toast("Brief déposé : l'équipe se répartit le travail.");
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
});
