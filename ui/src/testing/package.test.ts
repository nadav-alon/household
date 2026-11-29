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
