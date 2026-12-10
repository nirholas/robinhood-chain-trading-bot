import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { liveModeWarning } from '../../src/framework/banner.js'
import type { Fleet } from '../../src/framework/fleet.js'
import { createDashboardServer } from '../../src/server/dashboard.js'

describe('live mode kill instruction', () => {
  const servers: ReturnType<typeof createDashboardServer>[] = []

  afterEach(async () => {
    await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))))
    servers.length = 0
  })

  it('names an HTTP route the dashboard really serves, and that route trips the kill switch', async () => {
    const tripKill = vi.fn()
    const server = createDashboardServer({ tripKill } as unknown as Fleet, '/nonexistent')
    servers.push(server)
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo

    const route = /POST (\/\S+) to halt/.exec(liveModeWarning())?.[1]
    expect(route).toBeDefined()

    const res = await fetch(`http://127.0.0.1:${port}${route}`, { method: 'POST' })
    expect(res.status).toBe(200)
    expect(tripKill).toHaveBeenCalledTimes(1)
  })
})
