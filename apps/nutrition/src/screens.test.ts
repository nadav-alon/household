import { describe, expect, it } from 'vitest'
import { cssRule } from './test/css-rule'

describe('screens.css', () => {
  it("pads .screen inline with the kit's column padding, so the FAB sits on the content edge", () => {
    // Order matters: the `padding` shorthand would override a `padding-inline` written above it.
    expect(cssRule('.screen')).toMatch(/\bpadding: [^;]+;[\s\S]*padding-inline: var\(--shell-column-padding\);/)
  })
})
