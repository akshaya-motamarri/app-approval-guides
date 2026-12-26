// Looks an app up in Composio's public directory. Plain code, no AI.
import { fetchPage } from "./fetch-page.mjs";

export const DIRECTORY_URL = "https://docs.composio.dev/toolkits/managed-auth";
const DAY = 86_400_000;
let cache = null;

export function parseDirectory(md) {
  const apps = [];
  let managed = null;
  for (const line of md.split("\n")) {
    if (line.startsWith("## ")) managed = /managed OAuth available/i.test(line) ? true : /bring your own/i.test(line) ? false : null;
    const m = managed !== null && line.match(/^\| \[(.+?)\]\(.*?\) \| `(.+?)` \|/);
    if (m) apps.push({ name: m[1], slug: m[2], managed });
  }
  return apps;
}

const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function findApp(apps, name) {
  const k = key(name);
  return apps.find((a) => key(a.name) === k || key(a.slug) === k) ?? null;
}

export async function lookUp(name) {
  if (!cache || Date.now() - cache.at > DAY) {
    try {
      const apps = parseDirectory(await fetchPage(`${DIRECTORY_URL}.md`));
      if (apps.length < 100) throw new Error("directory format changed");
      cache = { at: Date.now(), apps };
    } catch (e) {
      console.error("Composio directory unavailable:", e.message);
      if (!cache) return { status: "unknown" };
    }
  }
  const app = findApp(cache.apps, name);
  return app ? { status: app.managed ? "managed" : "own", name: app.name } : { status: "unlisted" };
}

export function needText({ status }) {
  return {
    managed: "Maybe not. Composio already has an app for this that you can use in production. Make your own if you want your name on the Allow screen, extra permissions or your own usage limits.",
    own: "Yes. Composio does not offer a shared app for this, so you must provide your own.",
    unlisted: "Probably. We did not find this app in Composio’s directory of OAuth apps.",
    unknown: "We could not check Composio’s directory just now. Look there before you start.",
  }[status];
}
