import { describe, expect, it } from 'vitest'
import { read } from './css.ts'

const pkg = JSON.parse(read('package.json'))

describe('the package ships its test helpers', () => {
  it('exports household-ui/testing/*', () => {
    expect(pkg.exports['./testing/*.ts']).toBe('./src/testing/*.ts')
  })

  it('includes src/testing in files, leaving out only the repo-internal css helper and tests', () => {
    expect(pkg.files).not.toContain('!src/testing')
    expect(pkg.files).toContain('!src/testing/css.ts')
  })

  it('declares vitest and testing-library as peers, as the helpers import them', () => {
    expect(pkg.peerDependencies).toHaveProperty('vitest')
    expect(pkg.peerDependencies).toHaveProperty('@testing-library/preact')
  })
})
