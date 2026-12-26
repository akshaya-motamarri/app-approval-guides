// Plain code, no AI: is each quoted sentence really on the page it is credited to?
import { fetchPage } from "./fetch-page.mjs";

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', ndash: "-", mdash: "-", hellip: "..." };

export function pageText(html) {
  return html
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => {
      const c = parseInt(n, x ? 16 : 10);
      return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : m;
    })
    .replace(/&([a-z]+);/gi, (m, n) => entities[n.toLowerCase()] ?? m);
}

// Ignore spacing, case, markdown marks and curly versus straight punctuation.
export const squash = (s) => s.normalize("NFKC").toLowerCase()
  .replace(/[‘’‛]/g, "'").replace(/[“”]/g, '"').replace(/[‐-―]/g, "-")
  .replace(/[\s*_`\u200b\u00ad]+/g, "");

export function hasQuote(text, quote) {
  const q = squash(quote);
  return q.length >= 12 && squash(text).includes(q);
}

// Returns "found", "missing" or "unreadable".
export async function checkQuote({ url, quote }, { fetcher = fetchPage, seen = new Map(), pages } = {}) {
  // The text the AI's own reading tool received (not text the AI wrote), if we have it.
  if (pages?.has(url) && hasQuote(pages.get(url), quote)) return "found";
  let html;
  try {
    if (!seen.has(url)) seen.set(url, fetcher(url));
    html = await seen.get(url);
  } catch {
    return "unreadable";
  }
  const text = pageText(html);
  if (hasQuote(text, quote) || hasQuote(html, quote)) return "found";
  // Pages drawn by JavaScript arrive almost empty: that is not proof of a bad quote.
  return squash(text).length < 600 ? "unreadable" : "missing";
}

export async function checkFacts(facts, options = {}) {
  const seen = new Map();
  return Promise.all(facts.map(async (f) => {
    if (!["source", "tested"].includes(f.kind)) return { ...f, url: safeLink(f.url), quote: f.quote || null };
    if (!f.url || !f.quote) return { ...f, url: safeLink(f.url), kind: "unsure", check: "missing" };
    const check = await checkQuote(f, { ...options, seen });
    return { ...f, url: safeLink(f.url), check, kind: check === "found" ? f.kind : "unsure" };
  }));
}

function safeLink(url) {
  try { return new URL(url).protocol === "https:" ? url : null; } catch { return null; }
}
