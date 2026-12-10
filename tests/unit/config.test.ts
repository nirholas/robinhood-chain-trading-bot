import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { loadFleetConfig, loadLlmConfig, loadLlmMinConfidence } from '../../src/framework/config.js'
import { loadDotEnv } from '../../src/framework/load-env.js'

const KEY = `0x${'1'.repeat(64)}`

describe('loadFleetConfig', () => {
  const saved = { ...process.env }

  beforeEach(() => {
    for (const name of [
      'HOOD_TRADERS_LIVE',
      'ROBINHOOD_CHAIN_PRIVATE_KEY',
      'HOOD_STOCK_TOKEN_ELIGIBLE',
      'FLEET_MAX_DAILY_SPEND_USDG',
      'DASHBOARD_PORT',
      'AGENT_MAX_POSITION_USDG',
    ]) {
      delete process.env[name]
    }
  })

  afterEach(() => {
    for (const name of Object.keys(process.env)) delete process.env[name]
    Object.assign(process.env, saved)
  })

  it('reads every setting from the env object it is given, not only from process.env', () => {
    const config = loadFleetConfig({
      HOOD_TRADERS_LIVE: '1',
      ROBINHOOD_CHAIN_PRIVATE_KEY: KEY,
      HOOD_STOCK_TOKEN_ELIGIBLE: 'true',
      FLEET_MAX_DAILY_SPEND_USDG: '75',
      DASHBOARD_PORT: '4999',
      AGENT_MAX_POSITION_USDG: '12',
    })
    expect(config.mode).toBe('live')
    expect(config.stockTokenEligible).toBe(true)
    expect(config.fleetMaxDailySpendUsdg).toBe(75)
    expect(config.dashboardPort).toBe(4999)
    expect(config.defaultLimits.maxPositionUsdg).toBe(12)
  })

  it('stays in paper mode with no env at all', () => {
    const config = loadFleetConfig({})
    expect(config.mode).toBe('paper')
    expect(config.fleetMaxDailySpendUsdg).toBe(250)
    expect(config.dashboardPort).toBe(4670)
  })
})

describe('LLM settings', () => {
  const saved = { ...process.env }

  beforeEach(() => {
    delete process.env.HOOD_LLM_TIMEOUT_MS
    delete process.env.HOOD_LLM_MIN_CONFIDENCE
  })

  afterEach(() => {
    for (const name of Object.keys(process.env)) delete process.env[name]
    Object.assign(process.env, saved)
  })

  it('reads the timeout and minimum confidence from the env object it is given', () => {
    const env = {
      HOOD_LLM_PROVIDER: 'openai',
      HOOD_LLM_API_KEY: 'test-key',
      HOOD_LLM_TIMEOUT_MS: '1234',
      HOOD_LLM_MIN_CONFIDENCE: '0.8',
    }
    expect(loadLlmConfig(env)?.timeoutMs).toBe(1234)
    expect(loadLlmMinConfidence(env)).toBe(0.8)
  })

  it('falls back to 9000 ms and 0.6 when the env object does not set them', () => {
    expect(loadLlmConfig({ HOOD_LLM_PROVIDER: 'groq', HOOD_LLM_API_KEY: 'test-key' })?.timeoutMs).toBe(9000)
    expect(loadLlmMinConfidence({})).toBe(0.6)
  })
})

describe('loadDotEnv', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'hood-traders-env-'))
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('fills in values from the .env file so the documented cp .env.example .env step takes effect', () => {
    const file = join(dir, '.env')
    writeFileSync(file, 'HOOD_NETWORK=testnet\nDASHBOARD_PORT=4999\n')
    const env: NodeJS.ProcessEnv = {}
    expect(loadDotEnv(file, env)).toBe(true)
    expect(loadFleetConfig(env).network).toBe('testnet')
    expect(loadFleetConfig(env).dashboardPort).toBe(4999)
  })

  it('lets a variable already in the environment win over the file', () => {
    const file = join(dir, '.env')
    writeFileSync(file, 'HOOD_NETWORK=testnet\n')
    const env: NodeJS.ProcessEnv = { HOOD_NETWORK: 'mainnet' }
    loadDotEnv(file, env)
    expect(env.HOOD_NETWORK).toBe('mainnet')
  })

  it('does nothing when there is no .env file', () => {
    const env: NodeJS.ProcessEnv = {}
    expect(loadDotEnv(join(dir, 'missing.env'), env)).toBe(false)
    expect(env).toEqual({})
  })
})
