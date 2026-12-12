import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { read } from './css.ts'

const pkg = JSON.parse(read('package.json'))

describe('the package ships its test helpers', () => {
  it('exports household-ui/testing/*', () => {
    for (const helper of ['dialog', 'snackbar', 'pendingPop']) {
      expect(pkg.exports[`./testing/${helper}.ts`]).toBe(`./src/testing/${helper}.ts`)
    }
    expect(Object.keys(pkg.exports).filter((key) => key.startsWith('./testing/'))).toHaveLength(3)
  })

  it('includes src/testing in files, leaving out only the repo-internal css helper and tests', () => {
    expect(pkg.files).not.toContain('!src/testing')
    expect(pkg.files).toContain('!src/testing/css.ts')
  })

  it('declares vitest and testing-library as peers, as the helpers import them', () => {
    expect(pkg.peerDependencies).toHaveProperty('vitest')
    expect(pkg.peerDependencies).toHaveProperty('@testing-library/preact')
  })

  it('marks them optional, so an app that never imports testing/* is not made to install them', () => {
    expect(pkg.peerDependenciesMeta.vitest).toEqual({ optional: true })
    expect(pkg.peerDependenciesMeta['@testing-library/preact']).toEqual({ optional: true })
  })
})

describe('the package ships the scanner', () => {
  it('exports household-ui/scan/* as source', () => {
    for (const ext of ['tsx', 'ts', 'css']) {
      expect(pkg.exports[`./scan/*.${ext}`]).toBe(`./src/scan/*.${ext}`)
    }
  })
})

describe('the package ships its fonts', () => {
  it('packs every woff2 file in src/ui/fonts, with its licence', () => {
    const root = join(import.meta.dirname, '..', '..')
    const fonts = readdirSync(join(root, 'src/ui/fonts')).filter((name) => name.endsWith('.woff2'))
    expect(fonts.length).toBeGreaterThan(0)
    const out = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: root, encoding: 'utf8' })
    const packed = (JSON.parse(out)[0].files as { path: string }[]).map((file) => file.path)
    for (const font of fonts) expect(packed, font).toContain(`src/ui/fonts/${font}`)
    expect(packed).toContain('src/ui/fonts/LICENSE.txt')
  })
})
