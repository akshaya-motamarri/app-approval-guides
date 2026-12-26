// Re-checks every quote in every saved guide against the live page.
import { fileURLToPath } from "node:url";
import { createStore } from "../lib/store.mjs";
import { checkQuote } from "../lib/verify.mjs";
const store = createStore(fileURLToPath(new URL("../data/guides", import.meta.url)));
const seen = new Map(), count = { found: 0, missing: 0, unreadable: 0 };
const rows = (await store.list()).flatMap((g) => g.facts.filter((f) => f.quote).map((f) => ({ g: g.slug, f })));
for (const r of await Promise.all(rows.map(async (r) => ({ ...r, c: await checkQuote(r.f, { seen }) })))) {
  count[r.c]++;
  console.log(r.c.padEnd(10), r.g.padEnd(12), r.f.quote.slice(0, 70));
}
console.log(count);
process.exitCode = count.missing ? 1 : 0;
