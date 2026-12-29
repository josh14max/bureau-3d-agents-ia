# Bureau 3D d'agents IA

Un bureau en 3D isométrique sur une île flottante dans les nuages, où une
équipe d'agents IA travaille sous tes yeux : tu déposes un brief, les agents
se répartissent les tâches, te demandent ton accord quand il le faut, et
assemblent un document final. Le rendu reprend celui de la vidéo de
présentation : lumière douce et propre, turquoise et corail, hologramme
central, café, salon, jardin, nuit néon et aurore boréale.

Projet personnel de Joseph-Marie, inspiré par la vidéo de Thomas Chauvin
(Blyx) et le projet open source *The Delegation* d'Arturo Paracuellos.
Les personnages et le décor de cette version sont dessinés en code, à ma façon.

## Ce que fait la démo

- Île flottante 3D animée (three.js) : dalle blanche à bande turquoise et
  propulseurs au-dessus des nuages, 3 îlots de 6 bureaux blancs à LED cyan
  autour de la table ronde centrale, café avec comptoir et tabourets corail,
  salon avec canapé turquoise et grand écran à bulles, jardin avec arbre,
  hamac, bassin à carpes et pont, table de ping-pong, drone livreur avec
  colis, robot aspirateur et chat orange qui se promène.
- **Hologramme central** dont la couleur raconte l'état de l'équipe, comme
  dans la vidéo de présentation : cyan le jour, vert quand un
  brief arrive (et quand la mission est terminée),
  orange quand ton accord est attendu, violet la nuit, magenta en mode Néon.
  La nuit, une aurore boréale flotte au-dessus du jardin.
- **Modes Jour / Nuit / Néon** : ciel bleu et nuages, ou nuit profonde avec
  étoiles, lune, aurore boréale au-dessus du jardin, enseigne néon rose et
  lampes chaudes, ou éclairage néon magenta/cyan.
- **Caméra libre à 360°** : glisse au doigt (mobile) ou à la souris (PC)
  pour enchaîner les tours complets avec inertie, bouton **360°** pour un
  tour complet animé, bouton **Survol** pour le survol cinématographique
  de la vidéo (tour complet, plongée et zoom doux), pince ou molette pour
  zoomer, torsion à deux doigts
  pour tourner, et vues par zone (QG, Salon, Café, Jardin, Tech & IA).
  Les murs deviennent fantômes quand tu passes derrière, pour ne jamais
  perdre l'équipe de vue.
- 18 agents spécialisés personnalisables (nom, rôle, couleur), dont
  3 développeurs experts (front-end, back-end, DevOps/cloud) et 3 experts IA
  (agents LLM, data/ML, prompt/évaluation), en plus de l'équipe de base :
  chef de projet, commercial, marketing, comptable, support, développeur,
  rédactrice, analyste data, designer, juridique, organisation, veille.
  Sans mission, ils se détendent au salon, au café ou au jardin ; dès qu'un
  brief arrive, tout le monde retourne à son poste.
- **Stand-up d'équipe** : chaque agent prend la parole à tour de rôle et dit
  où il en est, avec compte rendu affiché.
- **Missions Éclair / Standard / Maximum** (4, 7 ou 11 tâches, contre-analyse
  incluse en Maximum), 6 modèles de briefs prêts à lancer, 3 tâches en
  parallèle, chaque livrable relu par un autre agent et **noté sur 100**
  avant ton accord.
- Dépôt de brief, tableau de tâches : prévues / en cours / en attente de ton
  accord / terminées. Un agent lève la main (pilier de lumière) quand il a
  besoin de toi ; tu approuves ou tu refuses avec une remarque, il recommence.
- Notifications d'avancement, HUD de pilotage, statistiques.
- **Aucune clé API requise** : dans cette démo locale, les réponses des agents
  sont simulées dans le navigateur (fonction `simulateResult` dans `js/app.js`).

## Lancer le projet sur ton ordinateur

Il faut un petit serveur local (les modules JavaScript ne se chargent pas
directement depuis un fichier `file://`). Au choix :

```bash
# Avec Python (déjà installé sur la plupart des PC)
python -m http.server 8000

# Ou avec Node.js
npx serve .
```

Puis ouvre <http://localhost:8000> dans ton navigateur.
Alternative sans terminal : l'extension **Live Server** de VS Code
(clic droit sur `index.html` → « Open with Live Server »).

## Publier sur GitHub

1. Crée un nouveau dépôt sur GitHub, par exemple `bureau-3d-agents-ia`
   (sans README ni .gitignore, ce projet les contient déjà).
2. Dans le dossier du projet, sur ton ordinateur :

```bash
git init
git add .
git commit -m "Bureau 3D d'agents IA : première version"
git branch -M main
git remote add origin https://github.com/TON-PSEUDO/bureau-3d-agents-ia.git
git push -u origin main
```

3. Pour montrer le projet en ligne : dans le dépôt GitHub,
   **Settings → Pages → Deploy from a branch → main / (root)**, puis
   **Save**. Le site sera visible à
   `https://TON-PSEUDO.github.io/bureau-3d-agents-ia/`.

## Structure du projet

```
bureau-3d-agents-ia/
├── index.html      Page principale
├── css/
│   └── style.css   Styles (mode nuit et mode jour)
├── js/
│   ├── app.js         Agents, missions, stand-up, statistiques
│   ├── officeScene.js Scène 3D complète (île, hologramme, caméra 360°)
│   └── connectors.js  Connecteurs de données réelles (lecture seule)
├── server.mjs         Petit serveur local : détient tes clés API (.env)
├── .env.example       Modèle de configuration (jamais de vraie clé dedans)
├── README.md          Ce fichier
└── .gitignore         Exclut .env : tes clés ne partent jamais sur GitHub
```

## Personnaliser

- **Ton équipe** : bouton « Mon équipe » dans la page, ou directement le
  tableau `DEFAULT_AGENTS` au début de `js/app.js`.
- **Les tâches types** : tableau `TASK_TEMPLATES` dans `js/app.js`.
- **Le décor** : fonctions de construction de la scène dans
  `js/officeScene.js` (île flottante, café, salon, jardin, hologramme...).
  C'est le même fichier que celui de l'espace Muse : les deux rendus sont
  strictement identiques.

## Brancher de vraies données (connecteurs)

Le fichier `js/connectors.js` contient l'architecture de connecteurs,
**en lecture seule par défaut** : les agents lisent, ils n'écrivent jamais
dans tes sources. Trois types de sources, à déclarer dans le tableau
`SOURCES` :

- **`url`** : une URL publique (JSON ou texte) lue en GET. Exemple : tes
  tarifs publiés, une page de prix, un flux de données ouvertes.
- **`note`** : des données que tu écris toi-même (tes chiffres, tes clients
  types, ton contexte). L'agent s'en sert telles quelles, sans les déformer.
- **`search`** : une recherche web suivie. Elle passe par ton serveur local
  (`server.mjs`) pour qu'aucune clé ne traîne dans le navigateur.

Chaque lecture renvoie un statut honnête : `ok` avec l'heure de lecture,
ou `error` avec la raison. En cas d'échec, on signale l'échec au lieu de
servir des données périmées comme si elles étaient fraîches. La fonction
`sourcesToContext()` transforme les lectures en contexte à donner aux agents,
qui doivent citer la source quand ils s'en servent.

Pour brancher un outil à toi (Gmail, GitHub, ton agenda...) : écris un
connecteur qui lit via l'API officielle de l'outil, avec un jeton en
**lecture seule** stocké dans `.env` et lu par `server.mjs` — jamais dans
le navigateur. Commence toujours en lecture seule ; n'ajoute l'écriture
qu'avec une approbation humaine avant chaque action, comme dans le bureau.

## Brancher une vraie IA avec ta clé API (en local, sans l'exposer)

La démo simule les réponses. Pour de vrais agents sur ton PC :

1. Crée un compte chez le fournisseur de ton choix et génère une clé API :
   Claude (console.anthropic.com), OpenAI (platform.openai.com) ou
   Mistral (console.mistral.ai). Commence avec un petit budget et une
   limite de dépense dans la console du fournisseur.
2. Copie `.env.example` en `.env` et colle ta clé dedans :

   ```bash
   cp .env.example .env
   # puis édite .env : ANTHROPIC_API_KEY=ta-clé (une seule suffit)
   ```

3. Lance le petit serveur local fourni, qui lit `.env` et appelle le modèle
   à la place du navigateur :

   ```bash
   node --env-file=.env server.mjs
   ```

4. Dans `js/app.js`, remplace `simulateResult()` par un appel à ton serveur :

   ```js
   async function realResult(agent, task, brief, sourcesContext) {
     const res = await fetch("http://localhost:8787/api/agent", {
       method: "POST",
       headers: { "content-type": "application/json" },
       body: JSON.stringify({
         system: "Tu es " + agent.name + ", " + agent.role +
           ". Tu réponds en français, tu n'inventes aucun chiffre : " +
           "s'il en manque un, écris « à compléter ».",
         prompt: "Brief : " + brief + "\n\n" + sourcesContext +
           "\n\nTa tâche : " + task.title,
       }),
     });
     const data = await res.json();
     if (!res.ok) throw new Error(data.error || "Le serveur local a échoué.");
     return data.text;
   }
   ```

### Règles de sécurité pour tes clés (à ne jamais enfreindre)

- **Jamais de clé dans le code** (`js/app.js`, HTML...), ni dans un commit,
  ni dans une capture d'écran. Une clé dans le navigateur est une clé publique.
- La clé vit uniquement dans `.env`, exclu de Git par `.gitignore`
  (vérifie avec `git status` avant chaque commit : `.env` ne doit pas apparaître).
- `.env.example` ne contient que des noms de variables, jamais de vraies valeurs.
- Si une clé fuite (commit, capture, message) : **révoque-la immédiatement**
  dans la console du fournisseur et génères-en une nouvelle. La supprimer
  du commit ne suffit pas, l'historique Git la conserve.
- Sur GitHub, active **Settings → Code security → Secret scanning** sur ton
  dépôt : GitHub te préviendra si une clé connue apparaît dans le code.
- Pour publier le site (GitHub Pages), la démo reste simulée : un site
  statique ne peut pas garder de secret. Les vrais agents tournent en local
  via `server.mjs`, ou plus tard sur un hébergeur avec variables
  d'environnement côté serveur.

## Idées pour aller plus loin

- Historique des projets et export du document final en Markdown/PDF.
- Connecteurs Gmail / GitHub / agenda en lecture seule via server.mjs.
- Sons d'ambiance et cycle jour/nuit automatique selon l'heure.
- Vraie recherche web par tâche, avec sources citées sous chaque livrable.
