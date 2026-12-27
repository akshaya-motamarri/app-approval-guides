# App approval guides: product document (PRD)

Status: online at https://app-approval-guides.onrender.com, 27 December 2026. The library has 49 guides for many kinds of work. We prepared 45 in advance with an AI assistant and had a program check every quote. The live research wrote the other four. Live research works on the public site too: on 27 December it wrote a Databricks guide in almost 8 minutes, then a Webflow guide in 3 min 10 s with the backup AI.

## 1. Problem

A developer building an AI agent wants users to connect an app such as Gmail. First they may need to register an OAuth app with the provider and get it approved.

They can't easily tell whether that takes an hour or several weeks, or whether something will block them completely. The rules are spread over many pages and they change.

**The question we answer: "Can I launch with this app, when, and what could stop me?"**

## 2. Who it is for

| User | What they need |
|---|---|
| **Main:** a developer at a small team building an AI agent | Decide whether to support an app, then get through setup |
| **Second:** a teammate who receives the guide, such as a founder or lawyer | Understand their part without a call |
| **Third:** the developer's coding agent | Clear steps it can carry out |

**Job to be done:** *When I plan to add an app to my agent, I want to know the effort, the wait and the blockers, so I can choose what to build and start the slow parts early.*

These users come from the assignment brief. We have not interviewed developers, so this is an assumption to test.

**What developers can do today**

This comparison is our own judgement. We have not tested it with developers.

| Option | Good for | What is still missing |
|---|---|---|
| Read the official docs | The most reliable and complete answer | The rules are spread over many pages, and blockers are easy to miss |
| Ask a general AI chatbot | Fast, and works for any app | You have to check each claim yourself, and answers can differ each time |
| Use Composio's shared app | The quickest start, with no registration | Not offered for every app. People don't see your own app's name |
| **Our guide** | One page with the blockers first, checked quotes and a link to share | It can be wrong or out of date, so it links to the official pages |

We don't replace the official docs. We help developers find the part that matters before they build.

## 3. What we learned from research

We started with official pages for five apps and re-checked the key claims against the live pages. We later added 40 more the same way.

| App | What we found | What it means for the product |
|---|---|---|
| Gmail | Composio already offers a shared app. Your own app can need a review of about 6 weeks and a yearly security assessment. | Ask "do you need this at all?" first |
| Spotify | The policy restricts AI agents and assistants. How far the rule goes is unclear. | Check for policy blockers before listing steps |
| Shopify | The one-store or many-stores choice can't be changed later. | Warn about permanent choices early |
| DocuSign | Manual review usually takes 24–48 hours, but public apps must join a partner program. | A short review does not mean a short path |
| PostHog MCP | No manual registration. You host a small file. | Some apps need a very different, much shorter guide |

**Main insight:** the hard part is often not the form. It is a rule or choice that developers discover too late.

## 4. Goals and non-goals

**Goals**
1. A developer understands the difficulty, wait and biggest blocker from the top of the guide.
2. Every important claim shows whether it was tested, sourced, estimated or unknown.
3. An unfamiliar app gets a useful, shareable guide while the developer waits.

**Not doing now**
- A guide for every app. The brief asks for a few varied ones, and live research covers the rest.
- User accounts, payments or saved workspaces.
- Submitting applications for the developer. That needs their identity, legal acceptance and credentials.

## 5. What we will build, in order

| Priority | Feature | Why |
|---|---|---|
| **Must** | Live research for any app name or website | The reviewers will test it, and it is the riskiest part |
| **Must** | Guide with verdict, path, steps, blockers and evidence | This is the core value |
| **Must** | A permanent link for each guide | Guides must be shareable |
| **Must** | Honest results for "no OAuth", "not found" and "unclear" | A confident wrong answer costs weeks |
| **Should** | "Copy for my coding agent", and a plain text version of every guide | Agents can do part of the setup, so our guides should work for agents too |
| **Should** | "Are AI agents allowed?" Yes, with limits, no, or we couldn't confirm | Our users build agents, so a ban can end the project |
| **Should** | Filters on the home page | Finding an app you can launch now gets harder as the library grows |
| **Should** | Draft email to the provider when a fact is missing | Gives a next step at a dead end |
| **Later** | Re-check guides on a schedule and report changes | Provider rules change often |
| **Later** | Developers report their real waiting times | The best source for facts providers don't publish |

**User flow**

```mermaid
flowchart TD
  A["Type an app name, or pick a saved guide"] --> B{"Do we have a guide?"}
  B -->|Yes| F["Read the guide: AI rule, path, steps"]
  B -->|No| C["AI researches the app, usually 2 to 5 minutes"]
  C --> D["Code checks each quote against its page"]
  D -->|Guide ready| F
  D -->|No guide| E["Honest message with what to try next"]
  F --> G["Copy to a coding agent"]
  F --> H["Tick off steps"]
  F --> I["Share the link"]
```

## 6. User stories and acceptance criteria

Ticked means we checked it on 26 December 2026, using the saved guides, automated tests and runs on our own computer. On 27 December the public site also finished two live guides.

**Story 1: Decide.** As a developer planning an integration, I want the difficulty, wait and biggest blocker first, so that I can decide whether to support the app.
- [x] The verdict appears before the steps.
- [x] The guide says whether Composio already offers a shared app.
- [x] A policy that could block the product appears in the verdict, not only in the details.

**Story 2: Trust.** As a developer, I want to see where each claim comes from, so that I know what to rely on.
- [x] Every sourced claim links to a page and has a quote that was found on that page.
- [x] If no waiting time is found, the guide says so and gives no number.
- [x] Our own estimates are labelled as estimates.

**Story 3: Ask about any app.** As a developer, I want to enter an app that isn't in the library, so that I am not stuck.
- [x] A name or a website both work.
- [x] Progress is visible while the agent works.
- [x] An app with no OAuth gets a clear answer, not an invented OAuth guide.
- [x] A made-up or unclear name is reported as not found.
- [x] If research fails, the page says what happened and offers another try.

**Story 4: Share.** As a developer, I want to send the guide to a teammate, so that they can do their part.
- [x] Each guide has its own link that opens without new research.
- [ ] The guide makes sense without extra explanation. *Needs a test with real readers.*

**Story 5: Divide the work.** As a developer, I want to know what an agent can do and what I must do, so that nothing waits on the wrong one.
- [x] Every step is marked "You do this" or "AI can help".
- [x] Sign-ins, legal terms and payments are always marked "You do this".

## 7. How live research should work

1. Identify the right company and its official website.
2. Check Composio's directory: is there already a shared app?
3. Find how sign-in works: OAuth, automatic registration, or neither.
4. Look for policy blockers, then setup, review rules and waiting times.
5. Check each quoted claim against the page it came from. Drop or mark any that don't match.
6. Publish the guide, including what was not found.

## 8. How we will know it works

These targets are proposals. The results come from small tests on 26 and 27 December 2026.

| Measure | Target | Result so far |
|---|---|---|
| **Main:** guides where a developer completes the first step | Set after first real use | Not measured |
| Sourced claims that match their source, checked by hand | 95% or more | Not measured by hand. In our last full check, a program found 201 of 206 quotes on their pages. It couldn't read the pages for the other 5 |
| Invented waiting times | 0 | None found. The site removes a waiting time if its quote isn't found |
| Unfamiliar apps that get a useful guide or an honest "can't tell" | 9 of 10 test apps | **Not reached yet.** 6 of 8 names finished on 26 December. Todoist and Databricks stopped at the free daily limit, and finished when we tried again on 27 December. A ninth name, Webflow, finished on the public site that day |
| Time to generate a guide | Under 3 minutes | **Missed on five runs.** Most took about 2 minutes. Webflow took 3 min 10 s on the public site, Todoist took 3 min 24 s, Xero once took 4 min 33 s, Typeform took about 5 minutes and Databricks on the public site took 7 min 45 s. The site says "usually in 2 to 5 minutes" |

## 9. Risks

| Risk | What we do |
|---|---|
| The AI states something false | Check claims against sources and show uncertainty |
| A source is out of date | Show the date checked. Prefer the newest official page |
| Two official pages disagree | Show both, as we do for Gmail's review time |
| A web page tries to give the AI instructions | Treat page text as information only |
| Free AI and search allowances run out | Daily limit, saved guides, several free models from different companies and a clear message |
| A free AI model makes more mistakes | Check quotes with separate code, and test on unfamiliar apps before launch |

## 10. Key decisions

| Decision | Reason | What we gave up |
|---|---|---|
| Put the verdict before the steps | Developers must decide before they follow steps | Steps are lower on the page |
| Draw the path in stages: green to go ahead, yellow where approval is needed, red if the rules may ban AI agents | "How far can I get on my own?" is the question behind every guide | The point where approval starts is our reading of the sources, not a quoted fact |
| Ask early "Do you have to make your own app?" | It can save weeks of work | Some visitors will leave early, which is fine |
| Label our time estimates as ours | Providers don't publish hands-on time | The page looks less certain |
| Use free AI and search services | The project has no budget, and anyone can run it at no cost | Daily limits, possibly slower or weaker answers, and Google may use what we send to improve its products |
| Host free on Render and keep new guides in Upstash | Shared links must keep working after the free host restarts | One more account, and a slow first visit after a quiet spell |
| Start with five varied apps, then grow to 49 | Five very different apps tested the design. More saved guides then meant faster answers and less use of the free allowance | More guides to keep up to date |

## 11. Corrections and gaps so far

- **Corrected:** the first sample said Gmail could take "weeks". Google estimates 6 weeks for reading email and 10 business days for sending only.
- **Tested live on 26 December 2026:** Strava, Calendly, Xero, Craigslist and a made-up company.
  - Successful runs took about 1 min 40 s to 2 min 25 s, except the second Xero run, which took 4 min 33 s because we had to wait for a free AI slot. That one missed the 3 minute target.
  - Craigslist correctly got "no OAuth", and the made-up company correctly got "not found".
  - Every quote in the finished guides was found on its page. We also used an AI assistant to compare the main claims for Strava, Calendly and Xero with the official pages.
- **Corrected after that check:** the first Xero guide missed that Xero bans using its data to train AI. Every new guide now has to answer "What are the rules on AI?"
- **Added after that check:** AI rules for the five ready-made guides. Shopify's ban on AI training has exceptions that a short quote alone would have hidden. DocuSign's developer terms could not be opened.
- **Still wrong sometimes:** both Xero guides said no waiting time was found. Xero gives 5 to 10 working days to review its security assessment, on a page the second run did not open.
- **Typeform, tested the same day:** the first run hung because a free AI model never answered. We now give up on a silent model after 90 seconds and try the next. The second run finished in about 5 minutes, over the 3 minute target.
- **Corrected in that guide:** the AI rule it found covers Typeform's own AI features, not agents that connect to it. We changed the answer to "We couldn't confirm". A matching quote does not mean the AI chose the right rule.
- **Not finished live yet:** the newest instruction, which asks the AI to sort each app into allowed, limited or banned. We tried it on Todoist, but the day's free allowance ran out and the backup models were busy. We set that label ourselves in the nine saved guides that have one.
- **Learned:** the main free AI model allows 20 requests a day. The site now switches between four free models.
- **Live test on 27 December, failed:** we searched Databricks on the public site. All four free Google models were busy, and the visitor waited about 6 minutes for an error. Four models from one company can fail together, so we added free backup models from other companies through OpenRouter. The site also moves on from a busy model much sooner.
- **Backup tested on our computer the same day:** the Nemotron model wrote the Databricks guide by itself in about 2 minutes, and all 6 quotes were found. It then went silent on Todoist, and two other backups were busy. With Google and the backups together, Todoist finished in 3 min 24 s, over the 3 minute target, with all 7 quotes found. Backups make a failure less likely. They do not rule it out.
- **Second live test on 27 December, finished but slow:** the public site wrote the Databricks guide in 7 min 45 s, just inside its 8 minute limit, and all 5 quotes were found. The log showed that Google's fourth model wrote it. The backup never ran, because its key had not been saved on the hosting site. We now try the first backup second instead of third. The guide also showed a 30 minute setup time as "Waiting for approval", so code now says "No approval step found" when there is no approval step.
- **Third live test on 27 December, passed:** we searched Webflow, a new app, on the public site. Google was busy, so the backup model Nemotron took over after about 40 seconds. The guide took 3 min 10 s and all 6 quotes were found. It found the real blocker: people outside your workspace can't install the app until Webflow approves it.
- **Corrected:** older Spotify advice requires 250,000 monthly users. Spotify removed that rule in December 2026.
- **Not verified:** how far Spotify's AI agent rule reaches, Shopify's review time, and the cost of Google's security assessment and DocuSign's partner program.
- **Fixed after using our own site as a first-time visitor:**
  - The stages and the steps looked alike. We added a short answer, clear headings and plain labels.
  - Steps didn't say where to go. Most steps in the 45 prepared guides now link to an official page.
  - Links opened sign-in pages without warning. Guides now say what to do when that happens.
  - An animation for dark mode made the site feel slow, so we removed it.
- **Tested for real:** on 26 December 2026 we followed the GitHub guide, registered a practice OAuth app and connected our own account. This showed that the guide's register link opened the wrong page, so we fixed it. We also read PostHog's public login settings.
- **Not attempted:** registering with any other provider, or going through a provider's review.

## 12. How we built it

```mermaid
flowchart TD
  A["Read the brief"] --> B["Make a sample"] --> C["Research Composio and apps"] --> D["Write this PRD"]
  D --> E["Build the site, live AI and checker"] --> F["Test real apps"] --> G["Fix what failed"]
  G --> H["Improve the design"] --> I["Go online"]
```

Testing changed the product. It led to the AI rule in every guide, the 90 second limit on a silent AI model, the switch between free models and the links in the steps.
