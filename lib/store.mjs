import { readFile, writeFile, readdir, rename, mkdir } from "node:fs/promises";
import path from "node:path";

export function createStore(dir) {
  const file = (slug) => path.join(dir, `${slug}.json`);
  const valid = (slug) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
  return {
    async get(slug) {
      if (!valid(slug)) return null;
      try { return JSON.parse(await readFile(file(slug), "utf8")); }
      catch (e) { if (e.code === "ENOENT") return null; throw e; }
    },
    async save(guide) {
      if (!valid(guide.slug)) throw new Error("bad guide name");
      await mkdir(dir, { recursive: true });
      const tmp = `${file(guide.slug)}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(guide, null, 2) + "\n");
      await rename(tmp, file(guide.slug));
    },
    async list() {
      const names = (await readdir(dir)).filter((n) => n.endsWith(".json"));
      return Promise.all(names.map(async (n) => JSON.parse(await readFile(path.join(dir, n), "utf8"))));
    },
  };
}

// Free hosts wipe new files when they sleep. With Upstash keys set, new guides are kept there instead.
// Guides that ship with the code still come from files, and still work if Upstash is down.
export function withUpstash(files, { url, token, fetcher = fetch }) {
  const redis = async (...command) => {
    const res = await fetcher(url, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(command), signal: AbortSignal.timeout(8000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(`storage error ${res.status}`);
    return data.result;
  };
  const quiet = (promise, fallback) => promise.catch((e) => { console.error("Upstash:", e.message); return fallback; });
  return {
    async get(slug) {
      const shipped = await files.get(slug);
      if (shipped?.origin === "reviewed") return shipped;
      const saved = await quiet(redis("HGET", "guides", slug), null);
      return saved ? JSON.parse(saved) : shipped;
    },
    async save(guide) {
      await files.save(guide); // still readable now, even if Upstash is down
      await quiet(redis("HSET", "guides", guide.slug, JSON.stringify(guide)));
    },
    async list() {
      const [shipped, saved] = await Promise.all([files.list(), quiet(redis("HVALS", "guides"), [])]);
      const all = new Map(shipped.map((g) => [g.slug, g]));
      for (const g of saved.map((s) => JSON.parse(s))) if (all.get(g.slug)?.origin !== "reviewed") all.set(g.slug, g);
      return [...all.values()];
    },
  };
}
