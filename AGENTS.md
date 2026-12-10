# AGENTS.md

Operating notes for AI coding agents (Claude Code, Codex, Cursor, Copilot and others) working in this repository. Everything here is derived from the files in the tree, so trust it over guesses, and update it when the facts change.

## What this repository is

`robinhood-chain-trading-bot` is the source of `hood-traders`: a TypeScript framework and a runnable fleet of autonomous trading agents for Robinhood Chain (chain ID 4663, testnet 46630). Four strategies (`launch-sniper`, `momentum`, `premium-watch`, optional `llm-strategist`), a fail-closed risk engine, a kill switch, a SQLite decision journal and a live dashboard on port 4670. Paper mode is the default; live mode needs `HOOD_TRADERS_LIVE=1` and `ROBINHOOD_CHAIN_PRIVATE_KEY`.

Repository and npm names differ, and the code behind them differs too. The npm package `hood-traders` at `0.2.0` was built from this repository; `latest` (`0.2.1`) matches the sibling repository `robinhood-chain-traders` (three strategies, no `llm-strategist`). See the README section "Which repository and which npm package". Do not rename or redirect either one.

- Docs site: https://nirholas.github.io/robinhood-chain-trading-bot/ (GitHub Pages, branch `main`, folder `/docs`, no build step)
- Source: https://github.com/nirholas/robinhood-chain-trading-bot
- Language: TypeScript, ESM, Node `^22.20.0 || >=24.5.0`
- License: proprietary, all rights reserved (see `LICENSE`); do not change it

## Repository layout

- `src/main.ts`: entry point. Loads `.env`, builds the fleet, starts the dashboard, handles shutdown.
- `src/framework/`: `agent.ts` (observe, decide, simulate, risk-check, execute, journal), `fleet.ts`, `risk.ts` (RiskEngine, fails closed), `kill.ts` (SIGINT/SIGTERM, KILL file, `POST /api/kill`), `journal.ts` (SQLite), `market.ts` (the only adapter to the `hoodchain` SDK), `config.ts` (env to config), `load-env.ts`, `banner.ts`, `llm.ts` (Anthropic, OpenAI, Groq, OpenRouter clients), `strategy.ts` and `types.ts` (interfaces).
- `src/strategies/`: `launch-sniper.ts`, `momentum.ts`, `premium-watch.ts`, `llm-strategist.ts`.
- `src/server/dashboard.ts`: HTTP server for `dashboard/` and the `/api/*` routes.
- `dashboard/`: static dashboard (HTML, CSS, JS).
- `tests/unit/`: offline unit tests (85 tests). `tests/e2e/live.test.ts`: live-network test. `tests/snapshots/`: recorded real market snapshots used by strategy tests.
- `scripts/`: `capture-snapshot.ts`, `capture-session.mjs`, `testnet-trade.ts` (signs one real testnet swap, needs a funded key), `verify-render.mjs`.
- `docs/`: the GitHub Pages site (plain HTML, `sitemap.xml`, `llms.txt`). `llms.txt` and `llms-full.txt` at the root are for LLM tooling.
- `Dockerfile`, `docker-compose.yml`: container build; the journal lives in a mounted `data/` volume.

## Setup and commands

```bash
npm install
```

| Task | Command |
|---|---|
| unit tests (offline) | `npm test` (runs `vitest run tests/unit`) |
| typecheck | `npm run typecheck` |
| build | `npm run build` (tsup to `dist/`) |
| run the fleet from source | `npm run fleet` |
| run the built fleet | `npm start` |
| dev with reload | `npm run dev` |
| live-network e2e | `npm run test:e2e` |
| refresh market snapshot | `npm run snapshot` |
| Docker | `docker compose up --build` |

There is no lint script. `npm test` and `npm run typecheck` are the checks to run before you consider a change finished. If a command fails on code you did not touch, say so in your report. After `npm install` in a fresh clone, run `npm rebuild better-sqlite3` if the native addon was skipped.

## Rules

- Never run live mode, `npm run testnet-trade`, or anything that signs or sends a transaction unless the owner asked for it. Develop and verify in paper mode.
- Every order must pass `RiskEngine.check`. A strategy proposes intents; it must never reach the wallet, the risk engine or the journal directly.
- Strategy tests use recorded snapshots from `tests/snapshots/`. Do not invent market data.
- `.env` files are gitignored. Never commit keys; read configuration from environment variables.
- Bug fixes start with a failing test beside the existing ones in `tests/unit/`.
- Keep `README.md` accurate: if a change alters behaviour, commands or configuration, update it in the same commit. Keep the generated marker blocks in the README (`three.ws:badges`, `three.ws:growth`, `nirholas:watermark`) untouched.
- Commit messages: `type(scope): what changed and why a reader would care`.
- Do not leave TODO comments, stub functions, placeholder data or commented-out code behind.

## Where to raise things

- Bugs and feature requests: https://github.com/nirholas/robinhood-chain-trading-bot/issues
- Security issues: report privately at https://github.com/nirholas/robinhood-chain-trading-bot/security/advisories/new, never in a public issue.
