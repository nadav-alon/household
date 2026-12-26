import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('screens.css', () => {
  it("pads .screen inline with the kit's column padding, so the FAB sits on the content edge", () => {
    const css = readFileSync('src/screens.css', 'utf8')
    const rule = css.match(/\n\.screen \{([^}]*)\}/)?.[1] ?? ''
    expect(rule).toContain('padding-inline: var(--shell-column-padding);')
  })
})
