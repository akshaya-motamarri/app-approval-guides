// Shared by the website and the server, so people and AI agents read the same words.
export const AI = { allowed: "Yes", limited: "With limits", banned: "No", unclear: "We couldn’t confirm" };
export const LABEL = { tested: "Tested", source: "Has a source", estimate: "Our estimate", unsure: "Not sure" };
export const factLabel = (f) => f.check === "missing" ? "Not confirmed" : f.check === "unreadable" ? "Couldn’t check" : LABEL[f.kind];
export const aiStatus = (g) => (g.aiStatus in AI ? g.aiStatus : "unclear");
export const isStop = (g) => aiStatus(g) === "banned" || g.difficulty === "May be blocked";
// Where people begin for each app. Other guides use the first page whose quote we found.
const START = {
  "airtable": "https://airtable.com/create/oauth",
  "asana": "https://app.asana.com/0/my-apps",
  "bigquery": "https://console.cloud.google.com/auth/overview",
  "calendly": "https://developer.calendly.com/",
  "canva": "https://www.canva.com/developers/",
  "discord": "https://discord.com/developers/applications",
  "docusign": "https://developers.docusign.com/",
  "dropbox": "https://www.dropbox.com/developers/apps",
  "ebay": "https://developer.ebay.com/",
  "etsy": "https://www.etsy.com/developers/register",
  "facebook": "https://developers.facebook.com/",
  "figma": "https://www.figma.com/developers/apps",
  "fitbit": "https://console.cloud.google.com/auth/overview",
  "github": "https://github.com/settings/developers",
  "gmail": "https://console.cloud.google.com/auth/overview",
  "google-calendar": "https://console.cloud.google.com/auth/overview",
  "google-drive": "https://console.cloud.google.com/auth/overview",
  "google-photos": "https://console.cloud.google.com/auth/overview",
  "google-sheets": "https://console.cloud.google.com/auth/overview",
  "hubspot": "https://developers.hubspot.com/",
  "instagram": "https://developers.facebook.com/",
  "jira": "https://developer.atlassian.com/console/myapps/",
  "linear": "https://linear.app/settings/api/applications/new",
  "linkedin": "https://www.linkedin.com/developers/apps",
  "microsoft-teams": "https://entra.microsoft.com/",
  "notion": "https://www.notion.so/profile/integrations",
  "onedrive": "https://entra.microsoft.com/",
  "outlook": "https://entra.microsoft.com/",
  "paypal": "https://developer.paypal.com/dashboard/",
  "pinterest": "https://developers.pinterest.com/apps/",
  "posthog-mcp": "https://posthog.com/docs/model-context-protocol",
  "reddit": "https://www.reddit.com/prefs/apps",
  "salesforce": "https://developer.salesforce.com/",
  "shopify": "https://dev.shopify.com/dashboard",
  "slack": "https://api.slack.com/apps",
  "snowflake": "https://docs.snowflake.com/en/user-guide/oauth-custom",
  "spotify": "https://developer.spotify.com/dashboard",
  "strava": "https://www.strava.com/settings/api",
  "swiggy": "https://mcp.swiggy.com/builders/",
  "trello": "https://trello.com/power-ups/admin",
  "typeform": "https://www.typeform.com/developers/",
  "uber": "https://developer.uber.com/dashboard/",
  "whatsapp": "https://developers.facebook.com/",
  "x": "https://developer.x.com/",
  "xero": "https://developer.xero.com/app/manage",
  "youtube": "https://console.cloud.google.com/auth/overview",
  "zerodha": "https://developers.kite.trade/",
  "zomato": "https://github.com/Zomato/mcp-server-manifest",
  "zoom": "https://marketplace.zoom.us/",
};
export const startPage = (g) => START[g.slug] ?? g.facts.find((f) => f.check === "found")?.url ?? null;
export const WHO = (s) => (s.who === "ai" ? "AI can help" : "You do this");
// Do you have to make your own OAuth app? A short answer, and the two choices when Composio has a ready-made app.
export function ownApp(g) {
  const why = `To connect to ${g.name}, your agent needs an OAuth app. That’s a registration that tells ${g.name} who is asking for access.`;
  if (g.managed === "managed") return { why, answer: "Not always. You have two choices.", choices: [
    ["Use Composio’s app", `Composio is a service that connects AI agents to other apps. It has already registered an app for ${g.name}, so you don’t have to.`, "Best if you want to start quickly."],
    ["Make your own app", `You register it yourself by following the steps below. People then see your name when ${g.name} asks them to allow access.`, "Best if you want your own name, extra permissions or your own usage limits."]] };
  if (/automatic registration/.test(g.need ?? "")) return { why, answer: `Yes, but you don’t sign up by hand. ${g.name} registers your app automatically. The steps below show how.` };
  if (g.managed === "own") return { why, answer: "Yes. Composio, a service that connects AI agents to other apps, has no ready-made app for this one. Follow the steps below to make yours." };
  return { why, answer: "Probably. We didn’t find a ready-made app from Composio, a service that connects AI agents to other apps. Plan to follow the steps below." };
}
// Which stages need approval, or null when we don't know.
export const gatesOf = (path) => path?.length && path.every((p) => typeof p.gate === "boolean") ? path.map((p) => p.gate) : null;

export function verdict(g) {
  const gates = gatesOf(g.path);
  if (aiStatus(g) === "banned") return `The rules appear to ban AI agents. Ask ${g.name} before you build.`;
  if (isStop(g)) return `Check the rules before you build. ${g.blocker.text}.`;
  if (!gates) return "";
  const first = gates.indexOf(true);
  if (first < 0) return "You can launch on your own. We found no approval step.";
  return first === 0 ? "You need approval from the start." : `You can do the first ${first === 1 ? "stage" : `${first} stages`} on your own. Stage ${first + 1}, “${g.path[first].title}”, needs approval.`;
}

const ownText = (g) => { const o = ownApp(g); return [o.why, "", `**${o.answer}**`, ...(o.choices ? ["", ...o.choices.map(([t, d, b]) => `- **${t}:** ${d} ${b}`)] : [])].join("\n"); };

export function toMarkdown(g) {
  const made = `Checked ${g.checkedOn}. ${g.origin === "generated" ? "Written by AI and not reviewed by a person." : "Researched with AI, with the main facts checked."}`;
  const facts = ["## How sure are we?", "", ...g.facts.map((f) => `- **${factLabel(f)}:** ${f.text}${f.quote && f.check === "found" ? ` Quote: “${f.quote}”` : ""}${f.url ? ` <${f.url}>` : ""}`)];
  if (g.outcome === "no_oauth") return [`# ${g.name}: no OAuth found`, "", made, "", g.message, "", ...facts, ""].join("\n");
  return [`# Connect your agent to ${g.name}`, "", made, "", verdict(g), "", g.summary, "",
    `- **Are AI agents allowed?** ${AI[aiStatus(g)]}. ${g.ai ?? ""}`, `- **Difficulty:** ${g.difficulty}`, `- **Hands-on work:** ${g.effort} (our estimate)`, `- **Waiting for approval:** ${g.wait}`,
    `- **Biggest problem:** ${g.blocker.text}${g.blocker.confirmed ? "" : " (not confirmed)"}`, "", "## Do you have to make your own app?", "", ownText(g), "",
    "## The stages, from start to launch", "", ...g.path.map((p, i) => `${i + 1}. ${p.title}: ${p.note}${p.gate ? " (approval needed)" : ""}`), "",
    "## What to do, step by step", "", ...(startPage(g) ? [`Official page: <${startPage(g)}>`, ""] : []), ...g.steps.map((s, i) => `${i + 1}. [${WHO(s)}] ${s.title}. ${s.detail}${s.url ? ` <${s.url}>` : ""}`), "",
    "## Common problems and how to fix them", "", ...g.stuck.map((s) => `- **Problem:** ${s.problem.replace(/[.]$/, "")}. **Fix:** ${s.fix}`), "", ...facts, ""].join("\n");
}

export const forAgent = (g) => `Help me set up my own OAuth app for ${g.name}, using the guide below. Do the steps marked [AI can help]. Stop and ask me for every step marked [You do this]: never sign in, accept terms, pay or submit for me. Keep secrets out of the code. Check anything marked "Not confirmed", "Couldn’t check" or "Not sure" on the official pages first.\n\n${toMarkdown(g)}`;
