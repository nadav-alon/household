import { existsSync, readFileSync } from 'node:fs'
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

  it('points only at repo paths that exist', () => {
    const paths = [...read('AGENTS.md').matchAll(/`([^`\s]+)`/g)]
      .map((match) => match[1])
      .filter((token) => !token.startsWith('/') && (token.includes('/') || token.endsWith('.md')))
    expect(paths).not.toHaveLength(0)
    for (const path of paths) expect(existsSync(join(root, path)), path).toBe(true)
  })
})

const adrs = ['0001-own-repo-not-a-data-platform-subpath', '0002-ship-as-source']

describe('ADRs', () => {
  it.each(adrs)('%s names the three consumer apps', (name) => {
    for (const app of consumers) expect(read(`docs/adr/${name}.md`)).toContain(app)
  })
})

describe('ADR 0001', () => {
  it('is marked superseded by the workspace', () => {
    const status = read('docs/adr/0001-own-repo-not-a-data-platform-subpath.md').split('## Status')[1]
    expect(status).toMatch(/^\s*Superseded/)
  })
})
