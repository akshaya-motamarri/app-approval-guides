import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { research, ResearchError } from "./lib/agent.mjs";
import { finish, slugify } from "./lib/guide.mjs";
import { createStore, withUpstash } from "./lib/store.mjs";
import { AI, aiStatus, gatesOf, toMarkdown, verdict } from "./public/format.js";

const here = path.dirname(fileURLToPath(import.meta.url));

// Hosting sites keep quotation marks and spaces that were pasted around a value. Remove them.
export function cleanKeys(env) {
  for (const name of ["GEMINI_API_KEY", "TAVILY_API_KEY", "OPENROUTER_API_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"])
    if (env[name]) env[name] = env[name].trim().replace(/^(["'])(.*)\1$/, "$2").trim();
}
function defaultStore() {
  const files = createStore(path.join(here, "data/guides"));
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? withUpstash(files, { url, token }) : files;
}
const hasKeys = () => Boolean(process.env.GEMINI_API_KEY && process.env.TAVILY_API_KEY);

// Other names people type for apps we already have.
const NICKNAMES = {
  "google-mail": "gmail", gcal: "google-calendar", gdrive: "google-drive", gsheets: "google-sheets", "google-bigquery": "bigquery",
  twitter: "x", "x-twitter": "x", "twitter-x": "x", insta: "instagram", ig: "instagram", fb: "facebook", "whatsapp-business": "whatsapp", yt: "youtube",
  "swiggy-instamart": "swiggy", instamart: "swiggy", kite: "zerodha", "zerodha-kite": "zerodha", "google-health": "fitbit", gphotos: "google-photos",
  teams: "microsoft-teams", "ms-teams": "microsoft-teams", "microsoft-outlook": "outlook", "microsoft-onedrive": "onedrive", "atlassian-jira": "jira",
};

export function createApp({
  store = defaultStore(),
  run = research, complete = finish,
  ready = hasKeys,
  dailyLimit = Number(process.env.MAX_RESEARCH_PER_DAY ?? 20) || 0,
  timeLimit = 8 * 60_000,
} = {}) {
  const jobs = new Map();
  let day = "", used = 0;

  const send = (res, status, body) => {
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
    res.end(JSON.stringify(body));
  };
  const card = (g) => ({ slug: g.slug, name: g.name, difficulty: g.difficulty, blocker: g.blocker, origin: g.origin, managed: g.managed, aiStatus: aiStatus(g), gates: gatesOf(g.path) });

  // Names, nicknames, slugs and website addresses all find an existing guide.
  async function existing(query) {
    const bare = (s) => s.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "");
    const typed = slugify(query), wanted = NICKNAMES[typed] ?? typed;
    return (await store.list()).find((g) => g.slug === wanted || (g.website && bare(g.website) === bare(query)));
  }

  async function work(job, query) {
    const signal = AbortSignal.timeout(timeLimit);
    try {
      const { draft, usage, pages } = await run(query, { signal, onStep: (s) => { if (job.steps.at(-1) !== s) job.steps.push(s); } });
      job.steps.push("Checking every quote against its page");
      const guide = await complete(draft, { pages });
      console.log(JSON.stringify({ event: "research", outcome: guide.outcome, seconds: Math.round((Date.now() - job.at) / 1000), usage }));
      if (guide.outcome === "not_found") return Object.assign(job, { status: "not_found", message: guide.message });
      const old = await store.get(guide.slug);
      // Never replace a guide a person has checked.
      if (old?.origin !== "reviewed") await store.save(guide);
      Object.assign(job, { status: "done", slug: guide.slug });
    } catch (e) {
      console.error("research failed:", e.message);
      const message = signal.aborted ? "The research took too long, so we stopped it."
        : e instanceof ResearchError ? e.message
        : "Something went wrong while researching.";
      Object.assign(job, { status: "failed", message, resetsAt: e.resetsAt });
    } finally {
      setTimeout(() => jobs.delete(job.id), 30 * 60_000).unref();
    }
  }

  async function readBody(req) {
    let s = "";
    for await (const c of req) { s += c; if (s.length > 2000) throw new SyntaxError("too long"); }
    return JSON.parse(s);
  }

  async function handle(req, res) {
    const { pathname } = new URL(req.url, "http://localhost");
    if (req.method === "POST" && pathname === "/api/research") {
      let query;
      try { query = (await readBody(req)).query; } catch { return send(res, 400, { error: "That request could not be read." }); }
      query = typeof query === "string" ? query.replace(/\s+/g, " ").trim() : "";
      const bad = () => send(res, 400, { error: "Enter an app name or website, up to 120 characters." });
      if (!query || query.length > 120) return bad();
      const found = await existing(query);
      if (found) return send(res, 200, { slug: found.slug });
      if (query.length < 2) return bad();
      const same = [...jobs.values()].find((j) => j.status === "working" && j.key === query.toLowerCase());
      if (same) return send(res, 202, { job: same.id });
      if (!ready()) return send(res, 503, { error: "Live research is not set up on this site yet. The saved guides still work." });
      if ([...jobs.values()].filter((j) => j.status === "working").length >= 3) return send(res, 429, { error: "Three guides are being written right now. Try again in a minute." });
      const today = new Date().toISOString().slice(0, 10);
      if (day !== today) { day = today; used = 0; }
      if (used >= dailyLimit) return send(res, 429, { error: "Today’s limit for new guides has been reached. The saved guides still work." });
      used++;
      const job = { id: randomUUID(), key: query.toLowerCase(), query, status: "working", steps: ["Finding the official website"], at: Date.now() };
      jobs.set(job.id, job);
      work(job, query);
      return send(res, 202, { job: job.id });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "Not allowed." });
    if (pathname === "/api/guides") return send(res, 200, (await store.list()).filter((g) => g.outcome === "guide").map(card));
    let m = pathname.match(/^\/api\/guides\/([^/]+)$/);
    if (m) { const g = await store.get(m[1]); return g ? send(res, 200, g) : send(res, 404, { error: "There is no guide here yet." }); }
    m = pathname.match(/^\/api\/jobs\/([^/]+)$/);
    if (m) {
      const j = jobs.get(m[1]);
      return j ? send(res, 200, { query: j.query, status: j.status, steps: j.steps, slug: j.slug, message: j.message, resetsAt: j.resetsAt }) : send(res, 404, { error: "This research is no longer available. Start it again." });
    }
    // Plain text versions, for AI agents.
    const text = (type, body) => { res.writeHead(200, { "content-type": `text/${type}; charset=utf-8`, "x-content-type-options": "nosniff" }); res.end(body); };
    m = pathname.match(/^\/g\/([^/]+)\.md$/);
    if (m) { const g = await store.get(m[1]); return g ? text("markdown", toMarkdown(g)) : send(res, 404, { error: "There is no guide here yet." }); }
    if (pathname === "/llms.txt") {
      const all = (await store.list()).filter((g) => g.outcome === "guide");
      return text("plain", `# ApprovalPath: OAuth app approval guides\n\n> How to get your own OAuth app approved, app by app: what you can do alone, where approval is needed, and what the rules say about AI agents.\n\n## Guides\n\n${all.map((g) => `- [${g.name}](/g/${g.slug}.md): ${verdict(g)} Are AI agents allowed? ${AI[aiStatus(g)]}.`).join("\n")}\n`);
    }
    if (pathname === "/" || /^\/(g|research)\/[^/]+$/.test(pathname)) {
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
        "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      });
      return res.end(await readFile(path.join(here, "public/index.html")));
    }
    const asset = { "/app.js": "text/javascript", "/format.js": "text/javascript", "/theme.js": "text/javascript", "/style.css": "text/css" }[pathname];
    if (asset) { res.writeHead(200, { "content-type": `${asset}; charset=utf-8`, "x-content-type-options": "nosniff" }); return res.end(await readFile(path.join(here, "public", pathname.slice(1)))); }
    send(res, 404, { error: "Not found." });
  }

  return http.createServer((req, res) => handle(req, res).catch((e) => {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: "Something went wrong." }); else res.end();
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.loadEnvFile(path.join(here, ".env")); } catch { /* no .env file: use the environment */ }
  cleanKeys(process.env);
  const port = Number(process.env.PORT ?? 3000);
  createApp().listen(port, () => console.log(`Open http://localhost:${port}  (live research ${hasKeys() ? "on" : "off: add both keys to .env"})`));
}
