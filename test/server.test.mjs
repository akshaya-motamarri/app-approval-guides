import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createApp } from "../server.mjs";
import { createStore } from "../lib/store.mjs";
import { ResearchError } from "../lib/agent.mjs";

async function start(t, options = {}) {
  const store = createStore(await mkdtemp(path.join(tmpdir(), "guides-")));
  await store.save({ slug: "gmail", name: "Gmail", website: "https://mail.google.com", outcome: "guide", origin: "reviewed", blocker: {}, summary: "checked by a person" });
  const app = createApp({ store, ready: () => true, run: async (q) => ({ draft: { name: q }, usage: {} }), complete: async (d) => ({ outcome: "guide", slug: d.name.toLowerCase(), name: d.name, origin: "generated" }), ...options });
  await new Promise((r) => app.listen(0, "127.0.0.1", r));
  t.after(() => app.close());
  const base = `http://127.0.0.1:${app.address().port}`;
  const get = async (u) => { const r = await fetch(base + u); return { status: r.status, body: await r.json() }; };
  const ask = async (query, raw) => { const r = await fetch(`${base}/api/research`, { method: "POST", body: raw ?? JSON.stringify({ query }) }); return { status: r.status, body: await r.json() }; };
  const wait = async (id) => { for (let i = 0; i < 100; i++) { const { body } = await get(`/api/jobs/${id}`); if (body.status !== "working") return body; await new Promise((r) => setTimeout(r, 10)); } throw new Error("never finished"); };
  return { base, get, ask, wait, store };
}

test("a known app opens at once, by name or address", async (t) => {
  const s = await start(t);
  for (const q of ["Gmail", " gmail ", "https://mail.google.com/"]) assert.equal((await s.ask(q)).body.slug, "gmail");
});

test("nicknames and one-letter names open saved guides", async (t) => {
  const s = await start(t);
  await s.store.save({ slug: "x", name: "X", website: "https://x.com", outcome: "guide", origin: "reviewed", blocker: {} });
  for (const q of ["X", "Twitter", "x.com"]) assert.equal((await s.ask(q)).body.slug, "x");
  assert.equal((await s.ask("q")).status, 400);
});

test("a new app is researched, saved and shareable", async (t) => {
  const s = await start(t);
  const { status, body } = await s.ask("Acme");
  assert.equal(status, 202);
  assert.equal((await s.wait(body.job)).slug, "acme");
  assert.equal((await s.get("/api/guides/acme")).body.name, "Acme");
  assert.equal((await s.ask("acme")).body.slug, "acme");
});

test("AI output never overwrites a reviewed guide", async (t) => {
  const s = await start(t, { complete: async () => ({ outcome: "guide", slug: "gmail", name: "Gmail", origin: "generated" }) });
  await s.wait((await s.ask("Google email")).body.job);
  assert.equal((await s.store.get("gmail")).summary, "checked by a person");
});

test("unknown apps and failures are explained", async (t) => {
  const none = await start(t, { complete: async () => ({ outcome: "not_found", message: "No such app." }) });
  assert.deepEqual((({ status, message }) => ({ status, message }))(await none.wait((await none.ask("Qwxz")).body.job)), { status: "not_found", message: "No such app." });
  const broken = await start(t, { run: async () => { throw new ResearchError("The AI could not finish the guide."); } });
  assert.equal((await broken.wait((await broken.ask("Acme")).body.job)).status, "failed");
  const slow = await start(t, { timeLimit: 20, run: (q, { signal }) => new Promise((_, no) => signal.addEventListener("abort", () => no(new Error("abort")))) });
  assert.match((await slow.wait((await slow.ask("Acme")).body.job)).message, /too long/);
});

test("limits, bad input and missing key", async (t) => {
  const s = await start(t, { dailyLimit: 1 });
  for (const q of ["", "a", "x".repeat(121), 5]) assert.equal((await s.ask(q)).status, 400);
  assert.equal((await s.ask(null, "{bad")).status, 400);
  assert.equal((await s.ask("One")).status, 202);
  assert.equal((await s.ask("Two")).status, 429);
  assert.equal((await (await start(t, { ready: () => false })).ask("Acme")).status, 503);
});

test("two people asking for the same app share one run", async (t) => {
  let runs = 0;
  const s = await start(t, { run: async (q) => { runs++; await new Promise((r) => setTimeout(r, 50)); return { draft: { name: q }, usage: {} }; } });
  const [a, b] = [await s.ask("Acme"), await s.ask("ACME")];
  assert.equal(a.body.job, b.body.job);
  await s.wait(a.body.job);
  assert.equal(runs, 1);
});

test("odd paths are safe", async (t) => {
  const s = await start(t);
  for (const u of ["/api/guides/..%2f..%2fpackage", "/api/guides/nope", "/.env", "/server.mjs", "/api/jobs/x"]) assert.equal((await s.get(u)).status, 404, u);
});

test("AI agents can read a guide as plain text", async (t) => {
  const s = await start(t);
  const g = { slug: "acme", name: "Acme", outcome: "guide", origin: "generated", checkedOn: "2026-12-26", difficulty: "Medium", summary: "Sum.", effort: "A day", wait: "5 days", blocker: { text: "Review", confirmed: false }, need: "Yes.", ai: "No training.", aiStatus: "limited",
    path: [{ title: "Test", note: "Alone", gate: false }, { title: "Launch", note: "Reviewed", gate: true }], steps: [{ title: "Write code", detail: "Do it.", who: "ai" }, { title: "Submit", detail: "Send it.", who: "you" }], stuck: [], facts: [{ kind: "unsure", text: "A claim", url: "https://acme.example", quote: "made up", check: "missing" }] };
  await s.store.save(g);
  const r = await fetch(`${s.base}/g/acme.md`), text = await r.text();
  assert.match(r.headers.get("content-type"), /text\/markdown/);
  for (const part of ["You can do the first stage on your own. Stage 2, “Launch”, needs approval.", "Are AI agents allowed?** With limits", "1. [AI can help] Write code", "2. [You do this] Submit", "Launch: Reviewed (approval needed)", "Review (not confirmed)", "**Not confirmed:** A claim"]) assert.ok(text.includes(part), part);
  assert.ok(!text.includes("made up"), "a quote we did not find is not repeated");
  assert.match(await (await fetch(`${s.base}/llms.txt`)).text(), /\[Acme\]\(\/g\/acme\.md\)/);
  assert.equal((await fetch(`${s.base}/g/nope.md`)).status, 404);
});

test("new guides survive a restart when Upstash is set, and its failure does not break the site", async (t) => {
  const { createStore, withUpstash } = await import("../lib/store.mjs");
  const { mkdtemp } = await import("node:fs/promises"), { tmpdir } = await import("node:os"), { join } = await import("node:path");
  const db = new Map();
  let down = false;
  const fetcher = async (url, { headers, body }) => {
    assert.equal(headers.authorization, "Bearer t");
    if (down) return new Response(JSON.stringify({ error: "down" }), { status: 500 });
    const [cmd, , slug, value] = JSON.parse(body);
    if (cmd === "HSET") db.set(slug, value);
    return Response.json({ result: cmd === "HSET" ? 1 : cmd === "HGET" ? db.get(slug) ?? null : [...db.values()] });
  };
  const fresh = async () => { const files = createStore(await mkdtemp(join(tmpdir(), "guides-"))); await files.save({ slug: "gmail", origin: "reviewed", name: "Gmail" }); return withUpstash(files, { url: "https://db.example", token: "t", fetcher }); };
  await (await fresh()).save({ slug: "acme", origin: "generated", name: "Acme" });
  db.set("gmail", JSON.stringify({ slug: "gmail", origin: "generated", name: "Wrong" }));
  const restarted = await fresh();
  assert.equal((await restarted.get("acme")).name, "Acme");
  assert.equal((await restarted.get("gmail")).name, "Gmail", "a checked guide is never replaced");
  assert.deepEqual((await restarted.list()).map((g) => g.name).sort(), ["Acme", "Gmail"]);
  down = true;
  assert.equal((await restarted.get("gmail")).name, "Gmail");
  assert.deepEqual((await restarted.list()).map((g) => g.name), ["Gmail"]);
  await restarted.save({ slug: "beta", origin: "generated", name: "Beta" });
  assert.equal((await restarted.get("beta")).name, "Beta");
});

test("link checkers can use HEAD", async (t) => {
  const s = await start(t);
  assert.equal((await fetch(s.base, { method: "HEAD" })).status, 200);
});

test("quotation marks and spaces pasted around keys are ignored", async () => {
  const { cleanKeys } = await import("../server.mjs");
  const env = { GEMINI_API_KEY: ' "abc" ', TAVILY_API_KEY: "plain", UPSTASH_REDIS_REST_URL: "'https://db.example'\n", OTHER: '"kept"' };
  cleanKeys(env);
  assert.deepEqual(env, { GEMINI_API_KEY: "abc", TAVILY_API_KEY: "plain", UPSTASH_REDIS_REST_URL: "https://db.example", OTHER: '"kept"' });
});
