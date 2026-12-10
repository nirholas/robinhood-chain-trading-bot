# hood-traders: autonomous trading agents for Robinhood Chain

<!-- three.ws:badges -->
[![GitHub stars](https://img.shields.io/github/stars/nirholas/robinhood-chain-trading-bot?style=flat&logo=github)](https://github.com/nirholas/robinhood-chain-trading-bot/stargazers) [![Last commit](https://img.shields.io/github/last-commit/nirholas/robinhood-chain-trading-bot?style=flat)](https://github.com/nirholas/robinhood-chain-trading-bot/commits) [![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat)](https://github.com/nirholas/robinhood-chain-trading-bot/pulls) [![AI agent friendly](https://img.shields.io/badge/AI%20agents-AGENTS.md%20%2B%20llms.txt-6d5dfc?style=flat)](https://github.com/nirholas/robinhood-chain-trading-bot/blob/HEAD/AGENTS.md)
<!-- /three.ws:badges -->

**hood-traders** is a TypeScript framework and a runnable fleet of autonomous trading agents for Robinhood Chain (chain ID 4663). It trades memecoins launched on NOXA and The Odyssey, watches Stock Token premium and discount against Chainlink, and runs every order through a fail-closed risk engine, a kill switch and a SQLite decision journal with a live dashboard. This repository is `robinhood-chain-trading-bot`; the npm package of the same code family is `hood-traders`.

> ## Risk disclaimer
> This software can autonomously sign and broadcast **real transactions with real funds** when
> run in live mode. Trading is risky. Strategies here are honestly documented, not guaranteed:
> **most new memecoin launches go to zero**, thin Stock Token pools can move against you, and
> software has bugs. Read the [strategy failure modes](#strategies) before funding a wallet.
> **Paper mode is the default and does not touch real funds.** Live mode requires you to set
> `HOOD_TRADERS_LIVE=1` **and** provide a funded private key, so it is never enabled by accident. There
> are no guarantees, no warranty, and no recovery for funds lost to a bug, a bad market, or a
> misconfigured risk cap. Start in paper mode. Use a wallet you can afford to lose. You are
> responsible for every transaction this software signs on your behalf.

Requires Node `^22.20.0 || >=24.5.0`. Built on the published [`hoodchain`](https://www.npmjs.com/package/hoodchain) npm package (Robinhood Chain TypeScript SDK for Stock Tokens, Chainlink quotes, Uniswap v3 swaps, USDG and launchpad watchers), which `npm install` resolves from the registry.

## Which repository and which npm package

Two repositories and one npm package name are involved, and they do not all contain the same code. This is what the registry and the git history show (checked 2026-12-10):

- **This repository, `robinhood-chain-trading-bot`**, has four strategies including the optional `llm-strategist`, the `.env` loader, and the later fix that does not book a live swap whose transaction reverted. It was split out of a monorepo `hood-traders/` directory on 2026-07-21.
- **[`robinhood-chain-traders`](https://github.com/nirholas/robinhood-chain-traders)** is a sibling repository for the same project name with three strategies (no `llm-strategist`).
- **npm [`hood-traders`](https://www.npmjs.com/package/hood-traders)**: version `0.2.0` was built from this repository's `src/`. The current `latest`, `0.2.1`, matches the `robinhood-chain-traders` code instead, so `npx hood-traders` today runs three strategies and does not include `llm-strategist`. The `0.2.0` package metadata names a repository `nirholas/hood-traders`, which does not exist.

If you want the code documented on this page, clone this repository (the Quickstart below does). This page does not say which repository is canonical; that is the owner's decision.

## What it does

- **Framework** (`src/framework/`): agent = strategy + wallet + risk budget + journal. Every tick
  runs observe, decide, simulate (a real Uniswap v3 `eth_call`), risk-check (fail-closed),
  execute, journal.
- **Four strategies** (`src/strategies/`): `launch-sniper`, `momentum`, `premium-watch`, and
  `llm-strategist`, each with an honestly documented edge hypothesis and failure modes (see
  [Strategies](#strategies)). `llm-strategist` is optional and bring-your-own-key: point it at
  Claude, OpenAI, Groq, or OpenRouter and it judges launches the other strategies discover, using
  the same real on-chain signals, subject to the exact same risk engine as everything else.
- **Live dashboard** (`dashboard/`): fleet overview, per-agent equity curve, open positions, the
  full decision journal (why each trade fired, or didn't), and a kill button.
- **Risk layer** (`src/framework/risk.ts`): per-agent position cap, daily spend cap, fleet-wide
  daily spend cap, slippage bound, and cooldown, every one enforced *before* execution, not
  advisory.
- **Kill switch** (`src/framework/kill.ts`): SIGINT/SIGTERM, a `KILL` file, or `POST /api/kill`.
  Any of the three halts new orders across the whole fleet immediately. It never force-sells; it
  only stops taking on new risk.

## What it does not do

- It does not hold or manage funds for you: live mode signs with the private key you put in `ROBINHOOD_CHAIN_PRIVATE_KEY`, and nothing here custodies it.
- It does not short or borrow. Strategies only buy and later sell what they bought.
- It does not trade Stock Tokens unless you set `HOOD_STOCK_TOKEN_ELIGIBLE=true` and enable trading in `premium-watch`; the default is alerts only.
- It does not force-sell when the kill switch trips, and it does not keep the process from running: the dashboard stays up after a halt.
- It does not guarantee a profit. The journal records refusals and losses the same way it records wins.

## Quickstart: paper mode in 5 minutes

Paper mode simulates fills against **live** market data (real Chainlink prices, real Uniswap v3
quotes). It is a real simulation, not fake data. No wallet, no key, no config needed.

```bash
git clone https://github.com/nirholas/robinhood-chain-trading-bot.git
cd robinhood-chain-trading-bot
npm install
npm run build
npm run fleet
```

Open **http://localhost:4670**. The dashboard is live: fleet equity, per-agent P&L, open
positions, and the decision journal. The journal is a SQLite file at `./data/hood-traders.db` (override with `HOOD_TRADERS_DB`).

`npm run fleet` runs `src/main.ts` through `tsx`; `npm start` runs the built `dist/main.js`. Both read a `.env` file from the working directory first (real environment variables win over the file).

Or with Docker (same result, zero local Node/npm needed):

```bash
cd robinhood-chain-trading-bot
docker compose up --build
```

## Going live

Live mode signs and broadcasts real transactions. It requires **both**:

```bash
cp .env.example .env
# edit .env:
HOOD_TRADERS_LIVE=1
ROBINHOOD_CHAIN_PRIVATE_KEY=0x...   # env var only, never hardcode a key
```

Missing either one keeps the fleet in paper mode, so there is no accidental-live path. Every risk
cap in `.env.example` applies identically in live mode; they are not paper-mode-only guardrails.

**Stock Token trading** additionally requires `HOOD_STOCK_TOKEN_ELIGIBLE=true`, an explicit
affirmation that you are not a US/Canada/UK/Switzerland person, per the legal restriction on
these tokenized debt securities (issuer: Robinhood Assets (Jersey) Ltd). Without it,
`premium-watch` stays alerts-only and any Stock Token swap attempt throws
`StockTokenEligibilityError`. Memecoin trading (`launch-sniper`, `momentum`) is never gated.

## Architecture

See [`docs/architecture.html`](docs/architecture.html) for the full observe, decide, simulate,
risk-check, execute, journal diagram, and how the four strategies plug into it. Short version:

```
Market (hoodchain SDK, live RPC)
   |
   v
Strategy.tick(ctx) --> Decision { intents[], alerts[] }
   |
   v
Agent: for each intent
   1. simulate  - real QuoterV2 eth_call, no state change
   2. price     - USD notional from the simulated fill
   3. risk gate - RiskEngine.check(...) - fails CLOSED
   4. execute   - paper: record the simulated fill
                  live:  buildSwapTx, approve, sendTransaction, wait for receipt
   5. journal   - every trade AND every refusal, into SQLite
```

A strategy can never bypass the risk gate. It proposes intents, the agent enforces every cap
before anything executes, paper or live.

## Strategies

Full docs with live examples: [`docs/strategies.html`](docs/strategies.html). Summary:

| Strategy | Tick interval | Edge hypothesis (short) | Primary failure mode |
|---|---|---|---|
| `launch-sniper` | 4 s | Opening-minutes volatility on new launches is real; discipline (round-trip + deployer-concentration filters, mechanical exits) harvests a slice of it. | Most new launches go to zero. The stop loss fires often; this is negative-carry unless winners cover losers. |
| `momentum` | 15 s | Tokens that survive to graduation and then break out on price reflect real demand, not launch-day noise. | Breakouts on thin pools are trivially fakeable by one wallet; price-only signal has no depth check. |
| `premium-watch` | 30 s | Stock Token pools are thin and drift from the Chainlink oracle; buying the discount captures reversion. **Alerts-only by default**: trading requires explicit eligibility + opt-in. | A premium/discount can be *correct* (DEX reacting to news the 24h-or-shorter Chainlink heartbeat hasn't caught yet); fading it loses on purpose. No shorting primitive exists. |
| `llm-strategist` | 20 s | An LLM (bring your own key) weighs the same round-trip-retention and deployer-concentration signals `launch-sniper` checks mechanically, holistically instead of against fixed cutoffs, and only trades above a confidence threshold. **Disabled unless configured**, see below. | LLM confidence is not calibrated probability; a confidently wrong verdict trades identically to a confidently right one. On-chain data reaching the prompt is attacker-controlled, so the brief is numbers-only by design. One provider, no fallback. |

Every strategy exposes its `meta.edge` / `meta.failureModes` at runtime (`strategy.meta`), so the
dashboard and docs pull the live values, not a stale copy.

### `llm-strategist` setup

Disabled by default: the fleet runs the other three strategies with zero LLM config. To enable it,
set exactly one provider in `.env`:

```sh
# any ONE of:
HOOD_LLM_PROVIDER=anthropic   HOOD_LLM_API_KEY=sk-ant-...
HOOD_LLM_PROVIDER=openai      HOOD_LLM_API_KEY=sk-...
HOOD_LLM_PROVIDER=groq        HOOD_LLM_API_KEY=gsk_...
HOOD_LLM_PROVIDER=openrouter  HOOD_LLM_API_KEY=sk-or-...
```

`HOOD_LLM_MODEL` is optional. Defaults are `claude-haiku-4-5-20251001` (anthropic), `gpt-4o-mini` (openai), `llama-3.3-70b-versatile` (groq) and `openrouter/auto` (openrouter), listed in
[`src/framework/llm.ts`](src/framework/llm.ts); set it if a default ever goes stale or you want a
stronger or cheaper model. `HOOD_LLM_MIN_CONFIDENCE` (default `0.6`) is the minimum LLM-stated
confidence required to actually place a trade; everything below that is logged to the decision
journal as an alert, not a trade. Every LLM API call costs money regardless of verdict; a launch
storm inflates spend with nothing to show for it if you set the confidence bar too low.

## Configuration

All of `.env.example` is optional for paper mode. Key knobs:

| Var | Default | Meaning |
|---|---|---|
| `HOOD_NETWORK` | `mainnet` | `mainnet` (4663) or `testnet` (46630) |
| `HOOD_RPC_URL` | *(viem's public RPC)* | Optional paid RPC (Alchemy recommended for live trading) |
| `HOOD_TRADERS_LIVE` | `0` | Must be `1` (+ a valid key) to trade real funds |
| `HOOD_STOCK_TOKEN_ELIGIBLE` | `false` | Non-US-person affirmation gating Stock Token acquisition |
| `FLEET_MAX_DAILY_SPEND_USDG` | `250` | Hard ceiling across the whole fleet, USD/day |
| `AGENT_MAX_POSITION_USDG` | `50` | Per-agent, per-token position cap |
| `AGENT_MAX_DAILY_SPEND_USDG` | `100` | Per-agent daily spend cap |
| `AGENT_MAX_SLIPPAGE_BPS` | `100` | Per-agent slippage bound (1%) |
| `AGENT_COOLDOWN_SECONDS` | `60` | Minimum gap between an agent's trades |
| `KILL_FILE` | `./KILL` | Drop a file here to halt the fleet immediately |
| `DASHBOARD_PORT` | `4670` | Dashboard + API port |
| `HOOD_TRADERS_DB` | `./data/hood-traders.db` | SQLite decision journal path |
| `HOOD_LLM_PROVIDER` | *(unset)* | `anthropic`\|`openai`\|`groq`\|`openrouter`; enables `llm-strategist` when set with `HOOD_LLM_API_KEY` |
| `HOOD_LLM_API_KEY` | *(unset)* | Your own key for the chosen provider |
| `HOOD_LLM_MODEL` | *(per-provider default)* | Override the model id |
| `HOOD_LLM_MIN_CONFIDENCE` | `0.6` | Minimum LLM confidence to trade, else it's alert-only |
| `HOOD_LLM_TIMEOUT_MS` | `9000` | Per-call timeout before the judge is treated as failed |

## Kill switch

Three independent triggers, all wired the same way. Any one halts new orders across every agent:

```bash
# 1. Ctrl-C the process (SIGINT), or `docker compose stop` (SIGTERM)

# 2. Drop the kill file
touch KILL          # local
touch data/KILL      # docker (mounted volume)

# 3. HTTP
curl -X POST http://localhost:4670/api/kill
```

The kill switch **never force-sells**: it stops new risk, it doesn't unwind existing positions.
Deciding whether to exit into whatever caused the panic is an explicit operator call.

## Development

```bash
npm run typecheck     # tsc --noEmit
npm test               # unit tests: risk, kill switch, journal, config, dashboard, strategies, agent (85 tests)
npm run test:e2e       # live-network E2E, see below
npm run snapshot        # capture a fresh live market snapshot into tests/snapshots/
npm run dev              # tsx watch: fleet + dashboard with hot reload
```

Unit tests never hit the network: strategy logic is tested against **real recorded market
snapshots** (`tests/snapshots/`, captured with `npm run snapshot`) fed through a scriptable fake
market, and risk/kill/journal tests are pure logic. `npm run test:e2e` is the one suite that talks
to live RPCs.

## Deploy

The fleet (the trading process + its dashboard) is a **long-running container**: it needs an
always-on host, not a serverless function. The docs site under [`docs/`](docs/) is a separate,
plain static site served by GitHub Pages at <https://nirholas.github.io/robinhood-chain-trading-bot/>
(branch `main`, folder `/docs`, no build step).

```bash
docker build -t hood-traders .
docker run -p 4670:4670 -v hood-traders-data:/app/data hood-traders

# Cloud Run
gcloud run deploy hood-traders \
  --source . \
  --region us-central1 \
  --port 4670 \
  --set-env-vars HOOD_NETWORK=mainnet,FLEET_MAX_DAILY_SPEND_USDG=250 \
  --min-instances 1 --max-instances 1   # single instance: the journal is a local SQLite file
```

For live trading on Cloud Run, set `HOOD_TRADERS_LIVE` and `ROBINHOOD_CHAIN_PRIVATE_KEY` via
`--set-secrets` (Secret Manager), never `--set-env-vars`, and mount a persistent volume (Cloud Run
+ a GCS FUSE mount, or migrate the journal to Cloud SQL) so the decision journal survives
restarts. Any other always-on container host (Fly.io, Railway, a VPS) works the same way: build
the image, run it, keep the data volume.

## FAQ

### What is hood-traders?

A TypeScript framework plus a runnable fleet of autonomous trading agents for Robinhood Chain (chain ID 4663; testnet 46630). The default fleet runs `launch-sniper`, `momentum` and `premium-watch`, plus `llm-strategist` when an LLM provider is configured. Each agent is a strategy, a wallet, a risk budget and a journal.

### Does it trade real money by default?

No. The default is paper mode: fills are simulated against live Chainlink prices and live Uniswap v3 quotes, and nothing is signed. Live mode needs `HOOD_TRADERS_LIVE=1` and a valid `ROBINHOOD_CHAIN_PRIVATE_KEY` (a 32-byte hex key). If either is missing, `loadFleetConfig` returns paper mode instead of erroring.

### Can I run it without a wallet?

Yes. Paper mode needs no wallet, no key and no config. `npm run fleet` starts the agents and the dashboard on port 4670 against the public Robinhood Chain RPC.

### What risk limits does it enforce, and what are the defaults?

Per agent: a position cap of 50 USDG per token, a daily spend cap of 100 USDG, a slippage bound of 100 bps and a 60 second cooldown. Fleet-wide: 250 USDG of spend per UTC day. The risk engine checks every order after simulation and before execution, and refuses on any check it cannot satisfy. All values are set with the variables in the Configuration table.

### How do I stop it?

Press Ctrl-C (SIGINT) or send SIGTERM, create the `KILL` file (path set by `KILL_FILE`), or `POST /api/kill` to the dashboard port. Any one halts new orders for every agent. It does not sell existing positions.

### Where does it store data?

In a SQLite file, `./data/hood-traders.db` by default (`HOOD_TRADERS_DB` overrides it). It holds every trade and every refusal with the reason. With Docker Compose the folder is a mounted volume.

### Which LLM providers does `llm-strategist` support?

Anthropic, OpenAI, Groq and OpenRouter, selected with `HOOD_LLM_PROVIDER` and `HOOD_LLM_API_KEY`. It only judges new launches that the launch watcher finds, it sees numbers only (launchpad, buy-then-sell retention, deployer supply share), and it trades only when its stated confidence is at least `HOOD_LLM_MIN_CONFIDENCE` (default 0.6).

### Does it run on testnet?

Yes, set `HOOD_NETWORK=testnet` to use chain 46630 and the community testnet Uniswap deployment shipped in `hoodchain`. `npm run testnet-trade` runs one real signed swap through the pipeline and needs a funded testnet key from the Robinhood faucet, so run it only on purpose.

### How do I add my own strategy?

Implement the `Strategy` interface in `src/framework/strategy.ts` (`id`, `title`, `quote`, `meta`, and an async `tick(ctx)` that returns intents and alerts), then add it to the agent list in `src/main.ts` with a tick interval. The agent owns simulation, the risk gate, execution and the journal, so a strategy cannot bypass a cap.

### Is `npx hood-traders` the same code as this repository?

Not entirely. See "Which repository and which npm package" above: version 0.2.0 came from this repository, but the current `latest` (0.2.1) matches the sibling `robinhood-chain-traders` code with three strategies.

## License

All rights reserved. See [LICENSE](LICENSE).

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nirholas/robinhood-chain-trading-bot&type=Date)](https://www.star-history.com/#nirholas/robinhood-chain-trading-bot&Date)

<!-- three.ws:growth -->
## Support the project

If robinhood-chain-trading-bot saves you time, **[star it on GitHub](https://github.com/nirholas/robinhood-chain-trading-bot)**. Stars are how other developers and AI agents find the repositories worth trusting, and they cost you one click.

Know someone who would use it? [Post on X](https://twitter.com/intent/tweet?text=robinhood-chain-trading-bot%3A%20Open-source%20autonomous%20trading%20bot%20for%20Robinhood%20Chain&url=https%3A%2F%2Fgithub.com%2Fnirholas%2Frobinhood-chain-trading-bot) · [Share on Bluesky](https://bsky.app/intent/compose?text=robinhood-chain-trading-bot%3A%20Open-source%20autonomous%20trading%20bot%20for%20Robinhood%20Chain%20https%3A%2F%2Fgithub.com%2Fnirholas%2Frobinhood-chain-trading-bot) · [Share on LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fgithub.com%2Fnirholas%2Frobinhood-chain-trading-bot) · [Submit to Hacker News](https://news.ycombinator.com/submitlink?u=https%3A%2F%2Fgithub.com%2Fnirholas%2Frobinhood-chain-trading-bot&t=robinhood-chain-trading-bot%3A%20Open-source%20autonomous%20trading%20bot%20for%20Robinhood%20Chain) · [Share on Reddit](https://www.reddit.com/submit?url=https%3A%2F%2Fgithub.com%2Fnirholas%2Frobinhood-chain-trading-bot&title=robinhood-chain-trading-bot%3A%20Open-source%20autonomous%20trading%20bot%20for%20Robinhood%20Chain)

## Built for AI agents too

Coding agents and LLM tooling can read this repo directly: [AGENTS.md](./AGENTS.md), [llms.txt](./llms.txt), [llms-full.txt](./llms-full.txt). Point an agent at `https://github.com/nirholas/robinhood-chain-trading-bot` and it has the context it needs.

## More from the same author

- [All repositories by nirholas](https://github.com/nirholas/nirholas#readme): the full catalog, grouped by topic
- [three.ws](https://three.ws): the platform for 3D AI agents with Solana wallets, a skill marketplace and x402 payments
- Questions or ideas: [open an issue](https://github.com/nirholas/robinhood-chain-trading-bot/issues) or [start a discussion](https://github.com/nirholas/robinhood-chain-trading-bot/discussions)

## Contributors

[![Contributors](https://contrib.rocks/image?repo=nirholas/robinhood-chain-trading-bot)](https://github.com/nirholas/robinhood-chain-trading-bot/graphs/contributors)

<!-- /three.ws:growth -->

<!-- nirholas:watermark -->

---

<p align="center">
  Built by <a href="https://github.com/nirholas"><b>nirholas</b></a> · <a href="https://x.com/nichxbt">@nichxbt</a> · <a href="https://github.com/nirholas">github.com/nirholas</a>
</p>

<!-- /nirholas:watermark -->
