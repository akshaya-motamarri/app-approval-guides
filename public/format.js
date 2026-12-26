// Shared by the website and the server, so people and AI agents read the same words.
export const AI = { allowed: "Yes", limited: "With limits", banned: "No", unclear: "We couldn’t confirm" };
export const LABEL = { tested: "Tested", source: "Has a source", estimate: "Our estimate", unsure: "Not sure" };
export const factLabel = (f) => f.check === "missing" ? "Not confirmed" : f.check === "unreadable" ? "Couldn’t check" : LABEL[f.kind];
export const aiStatus = (g) => (g.aiStatus in AI ? g.aiStatus : "unclear");
export const isStop = (g) => aiStatus(g) === "banned" || g.difficulty === "May be blocked";
// Which stages need approval, or null when we don't know.
export const gatesOf = (path) => path?.length && path.every((p) => typeof p.gate === "boolean") ? path.map((p) => p.gate) : null;

export function verdict(g) {
  const gates = gatesOf(g.path);
  if (aiStatus(g) === "banned") return `The rules appear to ban AI agents. Ask ${g.name} before you build.`;
  if (isStop(g)) return `Check the rules before you build. ${g.blocker.text}.`;
  if (!gates) return "";
  const first = gates.indexOf(true);
  if (first < 0) return "You can launch on your own. We found no approval step.";
  return first === 0 ? "You need approval from the start." : `You can get as far as “${g.path[first - 1].title}” on your own. Going further needs approval.`;
}

export function toMarkdown(g) {
  const made = `Checked ${g.checkedOn}. ${g.origin === "generated" ? "Written by AI and not reviewed by a person." : "Researched with AI, with the main facts checked."}`;
  const facts = ["## How sure are we?", "", ...g.facts.map((f) => `- **${factLabel(f)}:** ${f.text}${f.quote && f.check === "found" ? ` Quote: “${f.quote}”` : ""}${f.url ? ` <${f.url}>` : ""}`)];
  if (g.outcome === "no_oauth") return [`# ${g.name}: no OAuth found`, "", made, "", g.message, "", ...facts, ""].join("\n");
  return [`# Connect your agent to ${g.name}`, "", made, "", verdict(g), "", g.summary, "",
    `- **Are AI agents allowed?** ${AI[aiStatus(g)]}. ${g.ai ?? ""}`, `- **Difficulty:** ${g.difficulty}`, `- **Hands-on work:** ${g.effort} (our estimate)`, `- **Waiting for approval:** ${g.wait}`,
    `- **Biggest problem:** ${g.blocker.text}${g.blocker.confirmed ? "" : " (not confirmed)"}`, `- **Do you need your own app?** ${g.need}`, "",
    "## Path to launch", "", ...g.path.map((p, i) => `${i + 1}. ${p.title}: ${p.note}${p.gate ? " (approval needed)" : ""}`), "",
    "## Steps", "", ...g.steps.map((s, i) => `${i + 1}. [${s.who === "ai" ? "Your agent" : "You"}] ${s.title}. ${s.detail}`), "",
    "## If you get stuck", "", ...g.stuck.map((s) => `- **${s.problem}** ${s.fix}`), "", ...facts, ""].join("\n");
}

export const forAgent = (g) => `Help me set up my own OAuth app for ${g.name}, using the guide below. Do the steps marked [Your agent]. Stop and ask me for every step marked [You]: never sign in, accept terms, pay or submit for me. Keep secrets out of the code. Check anything marked "Not confirmed", "Couldn’t check" or "Not sure" on the official pages first.\n\n${toMarkdown(g)}`;
