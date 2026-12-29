// ---------------------------------------------------------------------------
// Bureau 3D d'agents IA — version autonome (sans clé API), rendu identique
// à la vidéo de présentation : île flottante dans les nuages, hologramme
// central, café, salon, jardin avec bassin et hamac, nuit néon et aurore.
// La scène 3D vit dans js/officeScene.js, partagée à l'identique avec
// l'espace Muse. 18 agents, stand-up, missions Éclair / Standard /
// Maximum, livrables relus et notés sur 100, caméra libre à 360°
// (glisser au doigt ou à la souris, bouton 360°, pince pour zoomer,
// vues par zone, survol cinématographique).
// Les réponses sont simulées localement : voir simulateResult() et le README
// pour brancher une vraie IA via server.mjs + .env (jamais de clé ici).
// ---------------------------------------------------------------------------
import { createOffice } from "./officeScene.js";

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
let agents = loadAgents();
let tasks = [];
let stats = JSON.parse(localStorage.getItem("bureau-stats") || "null") ||
  { projects: 0, tasksDone: 0, approvals: 0, rejections: 0 };
let mode = "jour"; // "jour" | "nuit" | "neon"
let selectedIndex = null;
let standupTimer = null;
// État visuel de chaque agent, lu par la scène à chaque image.
let rigs = agents.map(() => ({ state: "relax" }));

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
// Scène 3D partagée (js/officeScene.js) + étiquettes des agents
// ---------------------------------------------------------------------------
const container = document.getElementById("scene");
const labelsBox = document.getElementById("labels");
let office = null;
let labelEls = [];

function buildAgents() {
  if (office) office.dispose();
  labelsBox.innerHTML = "";
  labelEls = agents.map((agent, index) => {
    const label = document.createElement("button");
    label.type = "button";
    label.className = "agent-label";
    label.style.borderColor = agent.color;
    label.style.display = "none";
    label.textContent = agent.name;
    label.setAttribute("aria-label", "Voir la fiche de " + agent.name + ", " + agent.role);
    label.addEventListener("click", () => selectAgent(index));
    labelsBox.appendChild(label);
    return label;
  });
  office = createOffice(container, {
    agents: agents.map((agent, index) => ({ ...agent, id: index })),
    mode,
    getStates: () => Object.fromEntries(rigs.map((rig, i) => [i, rig.state])),
    getSelectedId: () => selectedIndex,
    onSelect: (index) => selectAgent(index),
    onLabel: (index, x, y, visible) => {
      const label = labelEls[index];
      if (!label) return;
      const state = rigs[index] ? rigs[index].state : "relax";
      const show = visible &&
        (state === "approval" || state === "speaking" || selectedIndex === index);
      label.style.display = show ? "block" : "none";
      if (!show) return;
      label.className = "agent-label" +
        (state === "approval" ? " approval" : state === "speaking" ? " speaking" : "");
      label.textContent = state === "approval"
        ? agents[index].name + " · À valider"
        : agents[index].name;
      label.style.transform =
        "translate(-50%, -100%) translate(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px)";
    },
  });
}
buildAgents();

function selectAgent(index) {
  selectedIndex = selectedIndex === index ? null : index;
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
  else setHud(agents.length + " agents en détente sur l'île, prêts pour une mission.");
}

// Caméra : 360° libre, zoom, vues par zone, survol (délégués à la scène)
function camCommand(cmd) { if (office) office.camCommand(cmd); }
document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => camCommand(button.dataset.view));
});
document.getElementById("btn-flyover").addEventListener("click", () => camCommand("flyover"));
document.getElementById("btn-360").addEventListener("click", () => camCommand("rotate-360"));
document.getElementById("btn-zoom-in").addEventListener("click", () => camCommand("zoom-in"));
document.getElementById("btn-zoom-out").addEventListener("click", () => camCommand("zoom-out"));
document.getElementById("btn-reset").addEventListener("click", () => camCommand("reset"));

// Modes Jour / Nuit / Néon
function applyMode() {
  document.body.classList.toggle("jour", mode === "jour");
  document.body.classList.toggle("neon", mode === "neon");
  document.getElementById("btn-mode").textContent =
    mode === "jour" ? "Mode nuit" : mode === "nuit" ? "Mode néon" : "Mode jour";
  if (office) office.setMode(mode);
}
document.getElementById("btn-mode").addEventListener("click", () => {
  mode = mode === "jour" ? "nuit" : mode === "nuit" ? "neon" : "jour";
  applyMode();
  toast(mode === "neon" ? "Mode Néon activé." : mode === "nuit" ? "Mode nuit, aurore boréale au-dessus du jardin." : "Mode jour.");
});
applyMode();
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
