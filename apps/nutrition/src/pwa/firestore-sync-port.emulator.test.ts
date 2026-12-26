// @vitest-environment node
import { doc, setDoc } from 'firebase/firestore'
import { afterAll, expect, it } from 'vitest'
import { memberEmulator } from '../test/emulator.ts'
import { firestoreSyncPort } from './firestore-sync-port.ts'

const emulator = memberEmulator()

afterAll(() => emulator.close())

it('waits for a write made offline until the server has it', async () => {
  const { db, goOffline, comeOnline } = await emulator.offline()
  await goOffline()
  void setDoc(doc(db, 'members/member'), { email: 'member@example.com', addedAt: new Date(0) }).catch(() => {})
  let synced = false
  const wait = firestoreSyncPort(db).waitForPendingWrites().then(() => (synced = true))

  await new Promise((resolve) => setTimeout(resolve, 200))
  expect(synced).toBe(false)

  await comeOnline()
  await wait
  expect(synced).toBe(true)
})
