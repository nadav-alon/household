import { createServer, type Server } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { AUTH_EMULATOR_PORT, chooseEmulatorPorts, FIRESTORE_EMULATOR_PORT, HUB_EMULATOR_PORT } from './ports.ts'

const held: Server[] = []
afterEach(() => Promise.all(held.splice(0).map((s) => new Promise((r) => s.close(r)))))

function hold(port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer()
    s.once('error', reject)
    s.listen(port, '127.0.0.1', () => {
      held.push(s)
      resolve((s.address() as { port: number }).port)
    })
  })
}

describe('chooseEmulatorPorts', () => {
  it('keeps ports given in the environment', async () => {
    const env = { DATA_PLATFORM_AUTH_PORT: '1111', DATA_PLATFORM_FIRESTORE_PORT: '2222', DATA_PLATFORM_HUB_PORT: '3333' }
    expect(await chooseEmulatorPorts(env)).toEqual(env)
  })

  it('takes other ports for those another session holds, all distinct', async () => {
    const taken = await Promise.all([hold(AUTH_EMULATOR_PORT), hold(FIRESTORE_EMULATOR_PORT), hold(HUB_EMULATOR_PORT)].map((p) => p.catch(() => 0)))
    const chosen = await chooseEmulatorPorts({})
    const ports = Object.values(chosen).map(Number)
    expect(new Set(ports).size).toBe(3)
    for (const [i, usual] of [AUTH_EMULATOR_PORT, FIRESTORE_EMULATOR_PORT, HUB_EMULATOR_PORT].entries()) {
      if (taken[i] !== 0) expect(ports).not.toContain(usual)
    }
  })

  it('keeps a lone given port off the others, all distinct', async () => {
    const chosen = await chooseEmulatorPorts({ DATA_PLATFORM_HUB_PORT: String(AUTH_EMULATOR_PORT) })
    expect(chosen.DATA_PLATFORM_HUB_PORT).toBe(String(AUTH_EMULATOR_PORT))
    expect(new Set(Object.values(chosen)).size).toBe(3)
  })

  it('rejects given ports that repeat or are not port numbers', async () => {
    await expect(chooseEmulatorPorts({ DATA_PLATFORM_AUTH_PORT: '1234', DATA_PLATFORM_FIRESTORE_PORT: '1234' })).rejects.toThrow(/repeats/)
    await expect(chooseEmulatorPorts({ DATA_PLATFORM_AUTH_PORT: 'abc' })).rejects.toThrow(/not a port/)
  })
})

describe('the emulator ports', () => {
  it("are the ones this app's firebase.json gives the emulators `npm test` starts", () => {
    const { emulators } = JSON.parse(readFileSync('firebase.json', 'utf8'))
    expect([emulators.auth.port, emulators.firestore.port, emulators.hub.port]).toEqual([AUTH_EMULATOR_PORT, FIRESTORE_EMULATOR_PORT, HUB_EMULATOR_PORT])
  })
})
