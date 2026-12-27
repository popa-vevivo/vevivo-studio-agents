# Vevivo Studio Agents

Two tools for a web studio's project intake. One prepares public project leads for review. The other turns a client conversation into a brief and an estimate.

[Run the demo](#quick-demo) · [How it works](#how-it-works) · [Studio integration](https://github.com/popa-vevivo/Vevivo-Studio)

## Quick Demo

Use **Node.js 24 or newer**. The demo runs locally with fictional data and sample prices.

```bash
git clone https://github.com/popa-vevivo/vevivo-studio-agents.git
cd vevivo-studio-agents
npm run demo
```

| Demo | Result |
| --- | --- |
| A coffee shop asks for a landing page, a menu, and a contact form | The assistant asks for a deadline and produces a preliminary estimate of **480,000 UZS** using the demo price list. |
| A public listing appears with two URLs, one with a tracking parameter | The lead tool returns **one listing** with the canonical URL and a draft reply for review. |

## How It Works

**Lead discovery.** A scheduled ChatGPT task checks original public listings and publication dates. The lead module normalizes URLs, removes duplicates, and groups suitable leads by project type. Published budget and urgency stay attached to the original details. It prepares drafts for the studio to review.

**Client intake.** A local classifier identifies the website format. The assistant collects requirements, answers questions about scope and pricing, and recalculates the estimate after revisions. It can request an exact page count, such as when a client enters “5–7 pages,” or flag the conversation for a team member. Intake supports English, Russian, and Uzbek.

| File | Purpose |
| --- | --- |
| [`src/intake.mjs`](src/intake.mjs) | Intake dialogue, price calculation, and serializable conversation state |
| [`src/leads.mjs`](src/leads.mjs) | Source URL normalization, date checks, lead ranking, and digest formatting |
| [`search-task.md`](search-task.md) | Prompt for the scheduled lead discovery task |

The live [Vevivo Studio integration](https://github.com/popa-vevivo/Vevivo-Studio) stores conversation history in D1. A client can begin a brief on the website and resume it in Telegram through a one-time link. The Telegram bot sends lead digests and brief notifications to the studio owner.

## Tests

```bash
npm test
```

The suite checks intake across languages, pricing changes after a scope edit, page-count validation, escalation to a team member, and lead filtering and deduplication.
