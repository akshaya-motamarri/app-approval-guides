# ApprovalPath

OAuth app approval guides for people building AI agents.

**Try it:** https://app-approval-guides.onrender.com (free hosting, so the first visit can take about a minute)

Helps a developer answer one question before connecting an app to their AI agent: **can I launch with this app, when, and what could stop me?**

Look up an app to get a guide with a verdict, the rules on AI agents, a path to launch, steps marked "You do this" or "AI can help", and the evidence behind it. If the app isn't in the library, an AI agent researches it and writes a guide with its own link.

## Run it

You need Node 22 or newer.

```bash
npm install
cp .env.example .env    # then add your two free keys to .env
npm start               # http://localhost:3000
```

The 49 saved guides work without keys. We prepared 45 in advance with an AI assistant (Claude), which read official pages. A program then checked every quote. The site’s own live AI wrote the other four. Live research needs two, and both services have a free plan:

- `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey)
- `TAVILY_API_KEY` from [Tavily](https://app.tavily.com)

Optional: `OPENROUTER_API_KEY` from [OpenRouter](https://openrouter.ai/keys) adds the free backup AI.

```bash
npm test                # automated tests, no key or cost
npm run verify          # re-checks every quote in every guide against its live page
```

## Put it online

`render.yaml` holds the settings for a free [Render](https://render.com) site. In Render, create a Blueprint from this repo and paste the secrets when it asks. To keep new guides after a restart, add the two optional [Upstash](https://upstash.com) values from `.env.example`.

## How it works

1. **Research.** An AI model, usually Google Gemini, decides what to look up. Tavily searches, and our code opens the pages (`lib/web.mjs`). The model then answers in a fixed format (`lib/agent.mjs`). If Google is busy, a free backup model on OpenRouter can take over (`lib/openrouter.mjs`).
2. **Check.** Plain code, not AI, looks for each exact quote in the text of its cited page (`lib/verify.mjs`). A claim whose quote isn't found is shown as "Not confirmed". A waiting time without a confirmed quote is removed.
3. **Directory lookup.** Plain code checks whether Composio already offers a shared app (`lib/directory.mjs`).
4. **Save.** The guide is stored as a file and gets its own link (`data/guides`).

**For AI agents:** add `.md` to any guide link for plain text, or read `/llms.txt` for the full list. The website and the plain text share the same wording (`public/format.js`).

## Key decisions

- **Verdict before steps.** People decide whether to support an app before they follow instructions.
- **The AI rule sits above the path.** A ban can end a project, so it comes first. Each guide answers "Are AI agents allowed?" with Yes, With limits, No, or We couldn't confirm.
- **Colour means one thing.** Green: go ahead. Yellow: approval. Red: check the rules. Icons and words repeat it.
- **Light and dark.** The site follows the computer's setting, and one button switches it.
- **"Do you have to make your own app?"** is in every guide. The answer can save weeks.
- **The AI doesn't check its own work.** A separate program compares quotes with pages.
- **Free services only.** Anyone can run this at no cost. The trade-off is daily limits.
- **Unknown is an answer.** We never fill in a waiting time the provider hasn't published.
- **Reviewed guides are protected.** AI output can't replace them.

The product thinking, user flow and build flow are in [PRODUCT.md](PRODUCT.md).

## Limitations

- **Live research has had a small real test:** seven finished runs on six names on 26 December 2026. Five more stopped at the free daily limit, which led to the fix below. On 27 December the public site first failed because Google's free models were busy, then finished a Databricks guide in almost 8 minutes. After we added the backup AI, it wrote a Webflow guide in 3 min 10 s. See [PRODUCT.md](PRODUCT.md), section 11.
- A matching quote proves the words are on the page. It doesn't prove the AI understood them correctly, and it can't notice something the AI missed.
- Some pages need JavaScript to load. If neither the AI's reading tool nor our checker returns their text, claims from them show as "Couldn't check".
- We tested one guide for real: GitHub, on 26 December 2026. We registered a practice OAuth app and connected our own account. We haven't registered with any other provider or been through a provider's review.
- The 45 prepared guides were researched on 26 December 2026. Rules change, so each guide shows its date and links to its sources.
- A person has not read every guide line by line.
- Free hosts wipe new files when they sleep. Upstash keeps new guides, but research in progress is lost and usage limits reset. The first visit after a quiet spell can take about a minute.
- Free plans have limits. Gemini's main model allowed 20 requests a day in our test, and a guide used 5 to 7. When one model runs out or is busy, the next takes over: four from Google and, with an OpenRouter key, three backups that share 50 requests a day. Free models can still all be busy at once. Saved guides always open.
- On free plans, Google and the backup models' providers may keep what we send or use it to improve their products. We send only what the visitor typed and public web pages.
