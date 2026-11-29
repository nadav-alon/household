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
