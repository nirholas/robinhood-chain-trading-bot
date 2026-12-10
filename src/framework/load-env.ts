import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

/**
 * Read a dotenv file and copy its values into `env`, leaving any variable that
 * is already set untouched (a real environment variable always wins over the
 * file). Returns false when the file does not exist.
 *
 * This is what makes the documented `cp .env.example .env` step take effect for
 * `npm run fleet`, `npm start` and `npx hood-traders`; without it only
 * `docker compose` read the file.
 */
export function loadDotEnv(path: string = '.env', env: NodeJS.ProcessEnv = process.env): boolean {
  if (!existsSync(path)) return false
  const parsed = parseEnv(readFileSync(path, 'utf8'))
  for (const [name, value] of Object.entries(parsed)) {
    if (env[name] === undefined) env[name] = value
  }
  return true
}
