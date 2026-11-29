import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

describe('README', () => {
  it('installs the version in package.json', () => {
    const { version } = JSON.parse(read('package.json')) as { version: string }
    expect(read('README.md')).toContain(`npm i github:nadav-alon/household-ui#v${version}`)
  })
})

const consumers = ['home-catalogue', 'recipes', 'nutrition']

describe('AGENTS.md', () => {
  it('names the three consumer apps', () => {
    for (const app of consumers) expect(read('AGENTS.md')).toContain(app)
  })

  it('does not point at a CONTEXT.md, which the repo does not have', () => {
    expect(read('AGENTS.md')).not.toContain('CONTEXT.md')
  })
})

describe('ADRs', () => {
  it.each(['0001-own-repo-not-a-data-platform-subpath', '0002-ship-as-source'])('%s counts three consumers', (name) => {
    const text = read(`docs/adr/${name}.md`)
    expect(text).not.toMatch(/\b(two|both) consumers?\b|\bboth apps\b/i)
  })

  it('ADR 0001 names the three consumer apps', () => {
    for (const app of consumers) expect(read('docs/adr/0001-own-repo-not-a-data-platform-subpath.md')).toContain(app)
  })
})
