import { AI, aiStatus, isStop, gatesOf, verdict, forAgent, factLabel, startPage, WHO, ownApp } from "/format.js";

const main = document.getElementById("main");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const link = (u) => (/^https:\/\//.test(u ?? "") ? esc(u) : null);
const date = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
let view = 0;

const draw = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  yes: draw('<path d="M4.5 12.5l5 5 10-11"/>'),
  wait: draw('<circle cx="12" cy="12" r="9"/><path d="M12 7v5.5l3.5 2"/>'),
  no: draw('<circle cx="12" cy="12" r="9"/><path d="M5.8 5.8l12.4 12.4"/>'),
  ask: draw('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.6M12 16.8v.1"/>'),
  sun: draw('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  moon: draw('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
  some: draw('<path d="M12 3.5l9.5 16.5h-19zM12 10v4.5M12 17.2v.1"/>'),
};
const AI_ICON = { allowed: ICON.yes, limited: ICON.some, banned: ICON.no, unclear: ICON.ask };

async function api(url, body) {
  let res;
  try { res = await fetch(url, body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
  catch { throw new Error("We could not reach the site. Check your connection, then try again."); }
  const data = await res.json().catch(() => ({ error: "The site sent an unexpected answer." }));
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
}

const search = (value = "", hint = "App name or website") => `<div class="find"><form role="search"><div class="field"><input type="text" name="q" aria-label="App name or website" placeholder="${hint}" value="${esc(value)}" maxlength="120" autocomplete="off" required><kbd aria-hidden="true">/</kbd></div><button class="btn main">Get the guide</button></form><p class="alert" role="alert"></p></div>`;
// Follows the computer's setting until the visitor picks one. The choice stays in this browser.
const isDark = () => (document.documentElement.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
const modeButton = () => { const name = `Switch to ${isDark() ? "light" : "dark"} mode`; return `<button type="button" class="mode" aria-label="${name}" title="${name}">${isDark() ? ICON.sun : ICON.moon}</button>`; };
const redrawMode = () => { const b = document.querySelector(".mode"); if (!b) return; const had = b === document.activeElement; b.outerHTML = modeButton(); if (had) document.querySelector(".mode").focus(); };
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redrawMode);
const top = (withSearch) => `<header class="top wrap"><a class="site" href="/">ApprovalPath</a>${withSearch ? search("", "Find an app") : ""}<a class="all" href="/#guides">All guides</a>${modeButton()}</header>`;
const foot = `<footer class="wrap"><p>AI does the research. Then a separate program looks for each quote on the page it came from. Rules change, so open the source before you rely on it. Your AI agent can read the <a href="/llms.txt">plain text list of guides</a>.</p></footer>`;

function paint(title, html, { home } = {}) {
  document.title = title;
  main.innerHTML = top(!home) + html + foot;
  scrollTo(0, 0);
}
function go(path, replace) {
  history[replace ? "replaceState" : "pushState"](null, "", path);
  route();
  main.focus({ preventScroll: true });
}

// go: do it alone. wait: approval happens here. after: only once approved. stop: check the rules first.
function stages(gates, stop) {
  const first = gates.indexOf(true);
  return gates.map((gate, i) => (stop ? "s" : first < 0 || i < first ? "g" : gate ? "w" : "a"));
}
const chip = (status) => `<span class="chip ${status}">${AI_ICON[status]}<span><span class="about">AI agents: </span>${AI[status]}</span></span>`;

const FILTERS = [
  ["All", () => true],
  ["No approval needed", (g) => g.gates && !g.gates.includes(true) && !isStop(g)],
  ["AI agents allowed", (g) => ["allowed", "limited"].includes(aiStatus(g))],
  ["Composio has a shared app", (g) => g.managed === "managed"],
];

// Groups for the saved guides. A guide that isn't listed here still shows under "All apps".
const TYPES = {
  "Email and calendar": ["gmail", "google-calendar", "outlook", "calendly"],
  "Chat and meetings": ["slack", "microsoft-teams", "zoom", "discord", "whatsapp"],
  "Social media": ["instagram", "facebook", "linkedin", "x", "youtube", "reddit", "pinterest"],
  "Files and notes": ["google-drive", "google-sheets", "onedrive", "dropbox", "notion", "airtable", "docusign"],
  "Developer tools": ["github", "linear", "jira", "posthog-mcp"],
  "Data": ["bigquery", "snowflake", "google-sheets", "airtable", "posthog-mcp"],
  "Project planning": ["asana", "trello", "jira", "linear", "notion"],
  "Sales and business": ["hubspot", "salesforce", "shopify", "xero", "docusign", "typeform", "calendly"],
  "Design": ["figma", "canva"],
  "Shopping and money": ["etsy", "ebay", "shopify", "paypal", "zerodha"],
  "Food and travel": ["swiggy", "zomato", "uber"],
  "Music, photos and health": ["spotify", "google-photos", "fitbit", "strava"],
};

// One picture for every app, because the sign-in works much the same way everywhere.
const oauthFlow = `<div class="flow"><h3>How it works, using Gmail as an example</h3><ol>${[
  ["The person", "Clicks “Connect Gmail” in your agent."],
  ["Google", "Asks: “Allow this app to see your email?”"],
  ["The person", "Clicks Allow."],
  ["Google", "Gives your agent a special key, called a token. It never shares the password."],
  ["Your agent", "Uses their Gmail, but only for what they allowed."],
].map(([who, what], i) => `<li class="${{ Google: "co", "Your agent": "me" }[who] ?? ""}"><small>${i + 1}. ${who}</small><p>${what}</p></li>`).join("")}</ol></div>`;

async function home() {
  const me = ++view;
  paint("ApprovalPath: OAuth app approval guides", `<section class="wrap home"><h1>Get your OAuth app approved, step by step</h1><p class="big">Want people to connect apps like Gmail to your AI agent? The company behind the app may need to approve you first. Type an app to see the steps, the wait and the rules on AI agents.</p>${search()}<p>If we don’t have a guide yet, AI researches the app and writes one, usually in 2 to 5 minutes.</p>
    <details class="learn wide"><summary>New to OAuth? Start here</summary>${oauthFlow}<dl>
    <div><dt>What is OAuth?</dt><dd>It lets people connect their account to your app without giving you their password. They see what your app wants to access, and they can remove that access later.</dd></div>
    <div><dt>Why does my AI agent need it?</dt><dd>Your agent works in other people’s private accounts, such as their Gmail. Google won’t let it in until each person says yes. OAuth is how they say yes.</dd></div>
    <div><dt>Why do I need an OAuth app?</dt><dd>You register your app with the company, such as Google. That tells the company which app is asking and what it wants to access. Sometimes you can use an app that Composio has already registered.</dd></div>
    <div><dt>Why does approval take time?</dt><dd>Some companies check your app before everyone can use it, especially if it reads private data such as emails. Others need no approval at all.</dd></div>
    <div><dt>What is Composio?</dt><dd>A service that connects AI agents to other apps. For some apps it has a shared OAuth app, so you may not need to make your own.</dd></div></dl></details></section>
    <section class="wrap" id="guides"><div class="bar"><div><h2>Or open a saved guide</h2><p class="lead">Each bar is the path from getting started to opening your agent to everyone. Yellow shows where you need approval.</p></div><div class="tabs" id="tabs">${FILTERS.map(([name], i) => `<button type="button" aria-pressed="${!i}">${name}</button>`).join("")}</div></div>
    <label class="type">Type of app <select id="type"><option>All apps</option>${Object.keys(TYPES).map((n) => `<option>${n}</option>`).join("")}</select></label>
    <div class="stick"><div class="key"><span><i class="g"></i>No approval needed</span><span><i class="w"></i>Approval needed</span><span><i class="a"></i>After approval</span><span><i class="s"></i>Check the rules first</span></div>
    <div class="heads" aria-hidden="true"><span>App</span><span>Path to launch</span><span>Are AI agents allowed?</span><span>Biggest problem</span></div></div><div class="apps" id="apps" aria-live="polite"></div></section>`, { home: true });
  const box = document.getElementById("apps");
  try {
    const guides = await api("/api/guides");
    if (me !== view) return;
    guides.sort((a, b) => a.name.localeCompare(b.name));
    const type = document.getElementById("type");
    let current = 0;
    const show = (n) => {
      current = n;
      const list = guides.filter((g) => FILTERS[n][1](g) && (TYPES[type.value]?.includes(g.slug) ?? true));
      box.innerHTML = list.map((g) => `<a href="/g/${esc(g.slug)}"><div><h3>${esc(g.name)}</h3><small>${esc(g.difficulty)}</small></div><div class="mini" aria-hidden="true">${g.gates ? stages(g.gates, isStop(g)).map((s) => `<i class="${s}"></i>`).join("") : ""}</div>${chip(aiStatus(g))}<p>${esc(g.blocker.text)}</p></a>`).join("") || `<p class="none">No guide matches this yet. Search for an app to add one.</p>`;
    };
    const tabs = [...document.querySelectorAll("#tabs button")];
    tabs.forEach((b, n) => { b.onclick = () => { tabs.forEach((x) => x.setAttribute("aria-pressed", x === b)); show(n); }; });
    type.onchange = () => show(current);
    show(0);
    if (location.hash === "#guides") document.getElementById("guides").scrollIntoView();
  } catch (e) { if (me === view) box.innerHTML = `<p class="none">${esc(e.message)}</p>`; }
}

function fact(f) {
  const url = link(f.url), label = factLabel(f), good = f.check === "found";
  const note = f.check === "missing" ? "The AI gave a source, but we did not find its quote on that page." : f.check === "unreadable" ? "The AI gave a source, but our checker could not open the page." : f.quote ? `The page says: “${f.quote}”` : "";
  return `<li><b class="${good ? "yes" : ""}">${good ? ICON.yes : ICON.ask}${label}</b><div>${esc(f.text)}${url ? ` <a href="${url}" target="_blank" rel="noopener noreferrer">See the page</a>` : ""}${note ? `<small>${esc(note)}</small>` : ""}</div></li>`;
}

async function copy(button, text) {
  const old = button.dataset.label ??= button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { button.textContent = "Copying was blocked"; }
  setTimeout(() => { button.textContent = old; }, 2000);
}

async function guide(slug) {
  const me = ++view;
  paint("Loading guide", `<section class="wrap"><p>Loading guide…</p></section>`);
  let g;
  try { g = await api(`/api/guides/${encodeURIComponent(slug)}`); }
  catch (e) {
    if (me === view) paint("Guide not found", `<section class="wrap home"><h1>${e.status === 404 ? "There is no guide here yet" : "We couldn’t open this guide"}</h1><p class="big">${esc(e.message)} You can search for the app instead.</p>${search()}</section>`);
    return;
  }
  if (me !== view) return;
  const sure = g.facts.filter((f) => f.check === "found").length;
  const made = g.origin === "generated" ? "Written by AI and not reviewed by a person." : "Researched with AI, with the main facts checked.";
  const facts = `<section class="wrap"><h2>How sure are we?</h2><p class="lead">For ${sure} of these ${g.facts.length} points, we found the exact quote on the source page. ${made} Checked ${date(g.checkedOn)}.</p><ul class="known">${g.facts.map(fact).join("")}</ul></section>`;
  const plain = `<a class="btn" href="/g/${esc(g.slug)}.md">Plain text</a>`;
  if (g.outcome === "no_oauth") {
    return paint(`${g.name}: no OAuth found`, `<section class="wrap"><h1>We found no OAuth for ${esc(g.name)}</h1><p class="big">${esc(g.message)}</p><div class="acts">${plain}</div></section>${facts}`);
  }
  const status = aiStatus(g), stop = isStop(g), gates = gatesOf(g.path), kinds = gates ? stages(gates, stop) : g.path.map(() => "a");
  const tag = { g: "No approval needed", w: "Approval needed", a: "After approval", s: "Check the rules first" };
  const item = (label, value, note) => `<div><dt>${label}</dt><dd>${esc(value)}${note ? `<small>${note}</small>` : ""}</dd></div>`;
  const page = link(startPage(g)), name = esc(g.name), own = ownApp(g);
  paint(`Connect to ${g.name}`, `<section class="wrap"><h1>Connect your agent to ${name}</h1><p class="big">You’re building an AI agent and want people to use it with their own ${name} account. This guide shows what to set up, whether you need approval, and what to do first.</p>
    <div class="short"><h2>Short answer</h2><p><b>${esc(verdict(g) || g.summary)}</b>${verdict(g) ? ` ${esc(g.summary)}` : ""}</p><a class="btn main" href="#do" id="jump">Go to step 1</a></div>
    <dl class="quick">${item("Difficulty", g.difficulty)}${item("Your work", g.effort, "Our estimate")}${item("Waiting for approval", g.wait)}${item("Biggest problem", g.blocker.text, g.blocker.confirmed ? "" : "Not confirmed by a source")}</dl>
    <div class="rule ${status}">${AI_ICON[status]}<b>Are AI agents allowed? ${AI[status]}</b><p>${esc(g.ai || "We found no clear rule. Read the developer terms before you build.")}</p></div>
    <div class="own"><h2>Do you have to make your own app?</h2><p>${esc(own.why)}</p><p><b>${esc(own.answer)}</b></p>${own.choices ? `<ul class="stuck">${own.choices.map(([t, d, b], i) => `<li><small>Choice ${i + 1}</small><b>${esc(t)}</b><p>${esc(d)}</p><p>${esc(b)}</p></li>`).join("")}</ul>` : ""}</div></section>
    <section class="wrap"><h2>The stages, from start to launch</h2><p class="lead">You go through these in order. ${gates ? `The colours show where you need approval.` : ""} The steps are further down.</p>
    <ol class="path">${g.path.map((p, i) => `<li class="${kinds[i]}"><small>Stage ${i + 1}</small><b>${esc(p.title)}</b><span>${esc(p.note)}</span>${gates ? `<em>${tag[kinds[i]]}</em>` : ""}</li>`).join("")}</ol></section>
    <section class="wrap" id="do"><h2>What to do, step by step</h2><p class="lead">Start at step 1 and tick each step when it’s done.${page ? ` If a page asks you to sign in, use your ${name} account or create one. If you then land somewhere else, open the link again.` : ""}</p><ul class="who-key"><li><span class="who ai">AI can help</span> Ask an AI tool that writes code, such as Claude Code or Cursor, to do most of the work.</li><li><span class="who">You do this</span> A person has to do it, such as signing in, paying or submitting.</li></ul>
    <div class="acts">${page ? `<a class="btn" href="${page}" target="_blank" rel="noopener noreferrer">Open the official page</a>` : ""}<button class="btn main" id="agent">Copy the steps for my AI tool</button><button class="btn" id="share">Copy link</button>${plain}</div>
    <details class="learn"><summary>What do these words mean?</summary><dl>
    <div><dt>OAuth app</dt><dd>Your app’s registration with ${name}. It lets people connect their account without giving you their password.</dd></div>
    <div><dt>Permissions</dt><dd>What your app may see or do in someone’s account. Ask only for what you need.</dd></div>
    <div><dt>Client secret</dt><dd>A password for your app. Keep it private and never put it in your code.</dd></div>
    <div><dt>Return address</dt><dd>The page on your site where people land after they click Allow. It’s also called a redirect URL, redirect URI or callback URL.</dd></div></dl></details>
    <div class="bar"><p id="prog" aria-live="polite"></p><div class="tabs" id="tabs">${["All steps", "AI can help", "You do this"].map((n, i) => `<button type="button" aria-pressed="${!i}">${n}</button>`).join("")}</div></div>
    <ol class="steps" id="steps">${g.steps.map((s, i) => `<li data-who="${s.who === "ai" ? "ai" : "you"}"><label><input type="checkbox" id="s${i}"><span><b>${i + 1}. ${esc(s.title)}</b><small>${esc(s.detail)}</small>${link(s.url) ? `<a href="${link(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open the page for step ${i + 1}: ${esc(s.title)}">Open the page</a>` : ""}</span><span class="who ${s.who === "ai" ? "ai" : ""}">${WHO(s)}</span></label></li>`).join("")}</ol></section>
    ${g.stuck.length ? `<section class="wrap"><h2>Common problems and how to fix them</h2><p class="lead">You may not run into these. Come back here if something goes wrong.</p><dl class="stuck">${g.stuck.map((s) => `<div><dt><small>Problem</small>${esc(s.problem)}</dt><dd><small>How to fix it</small>${esc(s.fix)}</dd></div>`).join("")}</dl></section>` : ""}${facts}`);
  document.getElementById("jump").onclick = (e) => { e.preventDefault(); document.getElementById("do").scrollIntoView(); document.getElementById("s0")?.focus({ preventScroll: true }); };
  document.getElementById("share").onclick = (e) => copy(e.currentTarget, location.origin + location.pathname);
  document.getElementById("agent").onclick = (e) => copy(e.currentTarget, forAgent(g));
  const tabs = [...document.querySelectorAll("#tabs button")];
  tabs.forEach((b, n) => { b.onclick = () => { tabs.forEach((x) => x.setAttribute("aria-pressed", x === b)); for (const li of document.querySelectorAll("#steps li")) li.hidden = n > 0 && li.dataset.who !== ["", "ai", "you"][n]; }; });
  // Ticks are remembered in this browser only.
  const key = `steps:${g.slug}:${g.checkedOn}`, boxes = [...document.querySelectorAll("#steps input")];
  try { JSON.parse(localStorage.getItem(key) ?? "[]").forEach((v, i) => { if (boxes[i]) boxes[i].checked = v; }); } catch { /* storage off */ }
  const count = () => { document.getElementById("prog").textContent = `${boxes.filter((b) => b.checked).length} of ${boxes.length} steps done`; };
  document.getElementById("steps").onchange = () => { count(); try { localStorage.setItem(key, JSON.stringify(boxes.map((b) => b.checked))); } catch { /* storage off */ } };
  count();
}

async function watch(id) {
  const me = ++view;
  paint("Writing your guide", `<section class="wrap home"><h1 id="t">Writing your guide</h1><p class="big" id="note">This usually takes 2 to 5 minutes. You can keep this page open or come back to this address.</p><div id="end"></div><ul class="work" id="work" aria-live="polite"></ul></section>`);
  let shown = 0, misses = 0;
  while (me === view) {
    try {
      const j = await api(`/api/jobs/${encodeURIComponent(id)}`);
      if (me !== view) return;
      misses = 0;
      document.getElementById("t").textContent = `Writing a guide for ${j.query}`;
      const ul = document.getElementById("work");
      for (; shown < j.steps.length; shown++) { ul.lastElementChild?.classList.remove("now"); ul.insertAdjacentHTML("beforeend", `<li class="now">${esc(j.steps[shown])}</li>`); }
      if (j.status === "done") return go(`/g/${j.slug}`, true);
      if (j.status !== "working") return ended(j.status === "not_found" ? "We couldn’t tell which app you mean" : "We couldn’t finish this guide", j.message, j.query, j.resetsAt);
    } catch (e) {
      if (me !== view) return;
      if (e.status === 404 || ++misses >= 5) return ended("We lost track of this research", e.message, "");
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
}
const saved = `<div class="acts">${[["gmail", "Gmail"], ["spotify", "Spotify"], ["shopify", "Shopify"]].map(([slug, name]) => `<a class="btn" href="/g/${slug}">Open the ${name} guide</a>`).join("")}<a class="btn" href="/#guides">See all guides</a></div>`;
function ended(title, message, query, resetsAt) {
  if (resetsAt) {
    const when = new Date(resetsAt).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true });
    title = "We’ve used today’s free AI";
    message = `So we couldn’t finish the guide for “${query}”. New guides should work again after ${when}, your time. Until then, you can open a saved guide.`;
  }
  document.getElementById("t").textContent = title;
  document.title = title;
  document.getElementById("note").textContent = message;
  const work = document.getElementById("work");
  work.querySelector(".now")?.classList.replace("now", "bad");
  if (!work.children.length) work.remove();
  document.getElementById("end").innerHTML = resetsAt ? saved : `${search(query)}<p>Try again, or use the app’s website address. You can also open a saved guide.</p>${saved}`;
}

main.addEventListener("submit", async (e) => {
  e.preventDefault();
  const button = e.target.querySelector("button"), err = e.target.parentElement.querySelector(".alert"), query = e.target.q.value;
  button.disabled = true; err.textContent = "";
  try {
    const r = await api("/api/research", { query });
    go(r.slug ? `/g/${r.slug}` : `/research/${r.job}`);
  } catch (x) {
    button.disabled = false;
    if (e.target.closest(".top")) return problem(x.message, query); // the small search box has no room for a message
    err.textContent = x.message;
  }
});
function problem(message, query) {
  view++;
  paint("We couldn’t start this guide", `<section class="wrap home"><h1>We couldn’t start this guide</h1><p class="big">${esc(message)}</p>${search(query)}${saved}</section>`);
}
document.addEventListener("click", (e) => {
  if (e.target.closest(".mode")) {
    const next = isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* storage off */ }
    return redrawMode();
  }
  const a = e.target.closest('a[href^="/"]');
  if (!a || /\.(md|txt)$/.test(a.pathname) || (a.hash && location.pathname === "/") || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault(); go(a.getAttribute("href"));
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || e.target.closest("input[type=text],textarea")) return;
  const box = main.querySelector("section input[name=q]") ?? main.querySelector("input[name=q]");
  if (box) { e.preventDefault(); box.focus(); box.select(); }
});
addEventListener("popstate", route);
function route() {
  const [, kind, id] = location.pathname.split("/");
  if (kind === "g" && id) guide(decodeURIComponent(id));
  else if (kind === "research" && id) watch(id);
  else home();
}
route();
