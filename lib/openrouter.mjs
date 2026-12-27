// The backup AI, used when Google's free models are busy. OpenRouter speaks a different
// format from Gemini, so this file translates both ways and the research code stays the same.
const URL_ = "https://openrouter.ai/api/v1/chat/completions";

function toMessages(body) {
  const system = `${body.system_instruction}\n\nWhen you have finished researching, reply with one JSON object and nothing else. It must fit this JSON Schema:\n${JSON.stringify(body.response_format.schema)}`;
  const messages = [{ role: "system", content: system }];
  for (const x of body.input) {
    if (x.type === "user_input") messages.push({ role: "user", content: x.content.map((c) => c.text).join("\n") });
    if (x.type === "assistant") messages.push(x.message);
    if (x.type === "function_result") messages.push({ role: "tool", tool_call_id: x.call_id, content: x.result[0].text });
  }
  return messages;
}

// Some models wrap the JSON in a code block or add a sentence around it.
const onlyJson = (text) => { const a = text.indexOf("{"), b = text.lastIndexOf("}"); return a >= 0 && b > a ? text.slice(a, b + 1) : text; };
const parse = (s) => { try { return JSON.parse(s || "{}"); } catch { return {}; } };

export function openRouter({ key = process.env.OPENROUTER_API_KEY, fetcher = fetch } = {}) {
  const create = async (body, { signal } = {}) => {
    const final = body.generation_config.tool_choice === "none";
    const res = await fetcher(URL_, {
      method: "POST", signal,
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: body.model, messages: toMessages(body), tool_choice: final ? "none" : "auto",
        tools: body.tools.map(({ type, ...f }) => ({ type, function: f })),
        ...(final && { response_format: { type: "json_schema", json_schema: { name: "guide", strict: true, schema: body.response_format.schema } } }),
      }),
    });
    const text = await res.text();
    const reply = parse(text), choice = reply.choices?.[0];
    // A failure can also arrive inside a reply that says 200.
    const problem = reply.error ?? choice?.error;
    if (!res.ok || problem || !choice?.message) {
      const status = res.ok ? Number(problem?.code) || 502 : res.status;
      throw Object.assign(new Error(`OpenRouter ${status}`), { statusCode: status, body: text.trim().slice(0, 2000) });
    }
    const { role = "assistant", content, tool_calls, reasoning_details } = choice.message;
    const message = { role, content: content ?? "", ...(tool_calls?.length && { tool_calls }), ...(reasoning_details && { reasoning_details }) };
    return {
      output_text: onlyJson(content ?? ""),
      steps: [{ type: "assistant", message }, ...(tool_calls ?? []).map((c) => ({ type: "function_call", id: c.id, name: c.function.name, arguments: parse(c.function.arguments) }))],
      usage: { total_input_tokens: reply.usage?.prompt_tokens, total_output_tokens: reply.usage?.completion_tokens },
    };
  };
  return { interactions: { create } };
}
