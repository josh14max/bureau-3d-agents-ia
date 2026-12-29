// ---------------------------------------------------------------------------
// Connecteurs de données réelles, en LECTURE SEULE par défaut.
// Chaque connecteur renvoie { name, status, readAt, content, error } :
//  - status "ok"    : contenu lu à l'instant (readAt = heure de lecture) ;
//  - status "error" : échec signalé, on ne sert jamais de données périmées
//                     en les faisant passer pour fraîches.
// Ajoute tes propres sources dans SOURCES ci-dessous.
// ---------------------------------------------------------------------------

export const SOURCES = [
  // Exemple 1 : une URL publique (JSON ou texte), lue en GET.
  // { name: "Mes tarifs", kind: "url", target: "https://exemple.fr/tarifs.json" },
  // Exemple 2 : une note de données que tu écris toi-même.
  // { name: "Mon contexte", kind: "note", content: "Clients types : artisans nantais..." },
  // Exemple 3 : une recherche web suivie (passe par ton serveur local,
  // qui détient la clé d'un service de recherche si tu en branches un).
  // { name: "Concurrents", kind: "search", target: "tarifs dépannage plomberie Nantes" },
];

export async function readSource(source) {
  const readAt = new Date().toISOString();
  try {
    if (source.kind === "note") {
      if (!source.content) throw new Error("Note vide.");
      return { name: source.name, status: "ok", readAt, content: source.content };
    }
    if (source.kind === "url") {
      const res = await fetch(source.target, { method: "GET" });
      if (!res.ok) throw new Error("La source a répondu " + res.status + ".");
      const text = (await res.text()).slice(0, 12000);
      return { name: source.name, status: "ok", readAt, content: text };
    }
    if (source.kind === "search") {
      // La recherche passe par server.mjs : aucune clé dans le navigateur.
      const res = await fetch("http://localhost:8787/api/search?q=" + encodeURIComponent(source.target));
      if (!res.ok) throw new Error("Serveur local injoignable ou recherche non configurée.");
      const data = await res.json();
      return { name: source.name, status: "ok", readAt, content: data.content };
    }
    throw new Error("Type de source inconnu : " + source.kind);
  } catch (error) {
    return { name: source.name, status: "error", readAt, content: "", error: String(error.message || error) };
  }
}

export async function readAllSources() {
  return Promise.all(SOURCES.map(readSource));
}

// Transforme les lectures en contexte pour les agents, statut honnête inclus.
export function sourcesToContext(readings) {
  if (!readings.length) return "Aucune source connectée.";
  return readings.map((r) => {
    if (r.status === "error") {
      return "Source " + r.name + " : ÉCHEC DE LECTURE (" + r.error + "). Ne pas inventer son contenu.";
    }
    return "Source " + r.name + " (lue le " + r.readAt + ", lecture seule) :\n" + r.content;
  }).join("\n\n");
}
