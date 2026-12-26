// The two things the AI may do on the web: search, and read a page.
// Searching uses Tavily's free plan. Reading uses our own code first.
import { fetchPage, checkUrl } from "./fetch-page.mjs";
import { pageText, squash } from "./verify.mjs";

const PAGE_CHARS = 14_000;
const TOPIC = /oauth|redirect uri|client id|client secret|scope|review|approv|verif|publish|production|sandbox|partner|business days|weeks|prohibit|not permitted|must not|quota|rate limit|test user|registration|artificial intelligence|machine learning|\bAI (?:models?|agents?|applications?)\b/gi;

export class SearchLimitError extends Error {}

async function tavily(path, body, signal) {
  const res = await fetch(`https://api.tavily.com/${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.TAVILY_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.any([AbortSignal.timeout(25_000), ...(signal ? [signal] : [])]),
  });
  if (res.status === 401) throw new SearchLimitError("The site’s search key is not working.");
  if (res.status === 432 || res.status === 433) throw new SearchLimitError("The free web search allowance for this month is used up. The ready-made guides still work.");
  if (!res.ok) throw new Error(`search service returned ${res.status}`);
  return res.json();
}

export async function search(query, { signal } = {}) {
  const { results = [] } = await tavily("search", { query, search_depth: "basic", max_results: 7 }, signal);
  return results.map(({ title, url, content }) => ({ title, url, snippet: String(content ?? "").slice(0, 300) }));
}

// Long pages are cut to the opening plus the passages about access and approval.
export function trim(text, max = PAGE_CHARS) {
  if (text.length <= max) return text;
  const opening = 3000, around = 500;
  const spans = [[0, opening]];
  let size = opening;
  for (const m of text.slice(opening).matchAll(TOPIC)) {
    const at = m.index + opening, last = spans.at(-1);
    const from = Math.max(at - around, last[1]), to = Math.min(at + around, text.length);
    if (to <= last[1]) continue;
    if (size + to - from > max) break;
    size += to - from;
    if (from === last[1]) last[1] = to; else spans.push([from, to]);
  }
  return spans.map(([a, b]) => text.slice(a, b)).join("\n[part of the page left out]\n");
}

function links(html, base) {
  const found = new Map();
  for (const [, href, label] of html.matchAll(/<a\b[^>]*?href=["']([^"'#]+)[^>]*>([\s\S]*?)<\/a>/gi)) {
    const text = pageText(label).replace(/\s+/g, " ").trim();
    if (!text || !(TOPIC.lastIndex = 0, TOPIC.test(`${href} ${text}`))) continue;
    try { const u = new URL(href.replace(/&amp;/g, "&"), base); if (u.protocol === "https:") found.set(u.href, text.slice(0, 80)); } catch { /* not a usable link */ }
    if (found.size >= 20) break;
  }
  return [...found].map(([url, text]) => ({ text, url }));
}

// Returns the full text (kept for checking quotes) and a shorter version for the AI.
export async function readPage(url, { signal, fetcher = fetchPage } = {}) {
  checkUrl(url);
  let text = "", more = [];
  try {
    const html = await fetcher(url);
    text = pageText(html.replace(/<(nav|footer|svg)\b[\s\S]*?<\/\1>/gi, " ")).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
    more = links(html, url);
  } catch { /* fall through to the second reader */ }
  if (squash(text).length < 600) {
    // Pages drawn by JavaScript look empty to us. Tavily's page reader can often open them.
    const { results = [] } = await tavily("extract", { urls: [url], format: "text" }, signal);
    text = String(results[0]?.raw_content ?? "");
  }
  if (!text) throw new Error("page has no readable text");
  return { text, short: trim(text), links: more };
}
