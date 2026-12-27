import test from "node:test";
import assert from "node:assert/strict";
import { hasQuote, pageText, checkFacts } from "../lib/verify.mjs";
import { isPublicAddress, checkUrl, fetchPage } from "../lib/fetch-page.mjs";
import { parseDirectory, findApp } from "../lib/directory.mjs";
import { finish, NO_WAIT, NO_AI_RULE } from "../lib/guide.mjs";

const filler = "<p>" + "Ordinary documentation text. ".repeat(60) + "</p>";
const page = `<script>secret phrase in a script tag</script><p>Reviews take <b>10&nbsp;business</b> days &amp; aren&rsquo;t guaranteed.</p>${filler}`;
export const draft = (over = {}) => ({
  outcome: "guide", name: "Acme", website: "https://acme.example/", message: "", difficulty: "Medium", summary: "s", effort: "A day",
  wait: { text: "10 business days", fact: 0 }, approval_needed: "yes", blocker: { text: "Review", fact: 0 },
  path: [1, 2, 3, 4].map((n) => ({ title: `p${n}`, note: "n" })), steps: [{ title: "Do", detail: "d", who: "you" }], stuck: [{ problem: "p", fix: "f" }],
  facts: [{ kind: "source", text: "Takes 10 days", url: "https://acme.example/review", quote: "Reviews take 10 business days" }], ...over,
});
const directory = async () => ({ status: "own" });

test("quotes match despite tags, entities and punctuation", () => {
  assert.ok(hasQuote(pageText(page), "Reviews take 10 business days & aren't guaranteed"));
  assert.ok(!hasQuote(pageText(page), "Reviews take 2 business days"));
  assert.ok(!hasQuote(pageText(page), "secret phrase in a script tag"));
  assert.ok(!hasQuote(pageText(page), "days"), "very short quotes prove nothing");
});

test("a proven wait is shown; an invented one is removed", async () => {
  const good = await finish(draft(), { fetcher: async () => page, directory });
  assert.equal(good.wait, "10 business days");
  assert.equal(good.blocker.confirmed, true);
  const facts = [{ ...draft().facts[0], quote: "Approval takes exactly 3 days" }];
  const bad = await finish(draft({ facts, wait: { text: "3 days", fact: 0 } }), { fetcher: async () => page, directory });
  assert.equal(bad.wait, NO_WAIT);
  assert.equal(bad.blocker.confirmed, false);
  assert.equal(bad.facts[0].kind, "unsure");
  assert.equal(bad.facts[0].check, "missing");
});

test("a setup time is not shown as an approval wait", async () => {
  const g = await finish(draft({ approval_needed: "no", path: [{ title: "Create the app", note: "", gate: false }] }), { fetcher: async () => page, directory });
  assert.equal(g.wait, "No approval step found");
});

test("a wait backed by an estimate or a missing fact is removed", async () => {
  const facts = [{ kind: "estimate", text: "About 3 days", url: null, quote: null }];
  for (const fact of [0, 7, -1]) assert.equal((await finish(draft({ facts, wait: { text: "3 days", fact } }), { directory })).wait, NO_WAIT);
});

test("unreachable and JavaScript-only pages are 'unreadable', not 'missing'", async () => {
  const f = draft().facts;
  assert.equal((await checkFacts(f, { fetcher: async () => { throw new Error("down"); } }))[0].check, "unreadable");
  assert.equal((await checkFacts(f, { fetcher: async () => "<div id=root></div>" }))[0].check, "unreadable");
});

test("dangerous links are dropped", async () => {
  const [f] = await checkFacts([{ kind: "unsure", text: "x", url: "javascript:alert(1)", quote: null }]);
  assert.equal(f.url, null);
});

test("private and local addresses are refused", async () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.1.1", "172.20.0.1", "100.64.0.1", "0.0.0.0", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1", "2002:7f00:1::"]) assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ["8.8.8.8", "2606:4700::1111"]) assert.equal(isPublicAddress(ip), true, ip);
  for (const u of ["http://example.com", "https://127.0.0.1/", "https://[::1]/", "https://2130706433/", "https://a:b@example.com", "https://example.com:8080"]) assert.throws(() => checkUrl(u), u);
  await assert.rejects(fetchPage("https://localhost/"), /not public|ECONNREFUSED/);
});

test("Composio directory is parsed and matched exactly", () => {
  const apps = parseDirectory("| [Skip](/x) | `SKIP` |\n## Composio-managed OAuth available (1)\n| [Gmail](/toolkits/gmail.md) | `GMAIL` |\n## Bring your own OAuth app (1)\n| [PostHog MCP](/t.md) | `POSTHOG_MCP` |\n## Next");
  assert.equal(apps.length, 2);
  assert.equal(findApp(apps, "g mail").managed, true);
  assert.equal(findApp(apps, "PostHog MCP").managed, false);
  assert.equal(findApp(apps, "PostHog"), null);
});

test("a rule about AI is shown as fact only when its quote is found", async () => {
  const fetcher = async () => page;
  const made = (over) => finish(draft(over), { fetcher, directory });
  const ai = async (over) => (await made(over)).ai;
  assert.equal((await made({ ai_rule: { status: "banned", text: "No AI.", fact: 0 } })).aiStatus, "banned");
  assert.equal((await made({ ai_rule: { status: "allowed", text: "Fine.", fact: 9 } })).aiStatus, "unclear", "an unproven rule is never shown as allowed");
  assert.equal(await ai({ ai_rule: { text: "No training.", fact: 0 } }), "No training.");
  assert.match(await ai({ ai_rule: { text: "No training.", fact: 9 } }), /could not confirm/);
  assert.equal(await ai({ ai_rule: null }), NO_AI_RULE);
});
