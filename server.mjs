// ---------------------------------------------------------------------------
// Petit serveur local : il détient tes clés API (fichier .env, jamais commité)
// et appelle le modèle à la place du navigateur.
// Lancer :  node --env-file=.env server.mjs
// Puis, dans js/app.js, remplace simulateResult() par un fetch vers
// http://localhost:8787/api/agent (voir README, section "Brancher une vraie IA").
// ---------------------------------------------------------------------------
import http from "node:http";

const PORT = Number(process.env.PORT || 8787);

async function callModel(system, prompt) {
  if (process.env.ANTHROPIC_API_KEY) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5",
        max_tokens: 2000,
        system,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) throw new Error("Anthropic a répondu " + res.status + " : " + (await res.text()).slice(0, 300));
    const data = await res.json();
    return data.content.map((block) => block.text || "").join("");
  }
  if (process.env.OPENAI_API_KEY) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + process.env.OPENAI_API_KEY,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-5-mini",
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) throw new Error("OpenAI a répondu " + res.status + " : " + (await res.text()).slice(0, 300));
    const data = await res.json();
    return data.choices[0].message.content;
  }
  if (process.env.MISTRAL_API_KEY) {
    const res = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + process.env.MISTRAL_API_KEY,
      },
      body: JSON.stringify({
        model: process.env.MISTRAL_MODEL || "mistral-large-latest",
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) throw new Error("Mistral a répondu " + res.status + " : " + (await res.text()).slice(0, 300));
    const data = await res.json();
    return data.choices[0].message.content;
  }
  throw new Error("Aucune clé API dans .env : remplis ANTHROPIC_API_KEY, OPENAI_API_KEY ou MISTRAL_API_KEY.");
}

const server = http.createServer(async (req, res) => {
  res.setHeader("access-control-allow-origin", "http://localhost:8000");
  res.setHeader("access-control-allow-headers", "content-type");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  try {
    if (req.method === "POST" && req.url === "/api/agent") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const { system = "", prompt = "" } = JSON.parse(body || "{}");
      const text = await callModel(system, prompt);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ text }));
      return;
    }
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Route inconnue. POST /api/agent attendu." }));
  } catch (error) {
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: String(error.message || error) }));
  }
});

server.listen(PORT, () => {
  console.log("Serveur agents sur http://localhost:" + PORT + " (clé lue depuis .env, jamais exposée au navigateur)");
});
