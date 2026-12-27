// Turns the agent's draft into a finished guide. Unproven claims lose their
// prominence here, in code, whatever the AI wrote.
import { checkFacts } from "./verify.mjs";
import { lookUp, needText } from "./directory.mjs";

export const slugify = (s) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
export const NO_AI_RULE = "We found no clear rule. Read the developer terms before you build.";
export const NO_WAIT = "No published time found";

export async function finish(draft, { fetcher, pages, directory = lookUp, today = new Date() } = {}) {
  if (draft.outcome === "not_found") return { outcome: "not_found", name: draft.name, message: draft.message };
  const facts = await checkFacts(draft.facts, { fetcher, pages });
  const proven = (i) => Number.isInteger(i) && facts[i]?.check === "found";
  const managed = await directory(draft.name);
  const slug = slugify(draft.name);
  if (!slug) return { outcome: "not_found", name: draft.name, message: "We could not work out which app this is. Try its website address." };
  // Without an approval step, a stated time is about something else, such as setup.
  const noApproval = draft.approval_needed === "no" && !draft.path.some((p) => p.gate);
  const wait = noApproval ? "No approval step found" : draft.wait && proven(draft.wait.fact) ? draft.wait.text : NO_WAIT;
  return {
    outcome: draft.outcome, slug, name: draft.name, website: draft.website, message: draft.message,
    checkedOn: today.toISOString().slice(0, 10), origin: "generated",
    difficulty: draft.difficulty, summary: draft.summary, effort: draft.effort, wait,
    blocker: { text: draft.blocker.text, confirmed: proven(draft.blocker.fact) },
    ai: draft.outcome !== "guide" ? null : !draft.ai_rule ? NO_AI_RULE
      : proven(draft.ai_rule.fact) ? draft.ai_rule.text : `We could not confirm this: ${draft.ai_rule.text}`,
    aiStatus: draft.ai_rule && proven(draft.ai_rule.fact) ? draft.ai_rule.status : "unclear",
    managed: managed.status, need: needText(managed),
    path: draft.path.slice(0, 4), steps: draft.steps, stuck: draft.stuck, facts,
  };
}
