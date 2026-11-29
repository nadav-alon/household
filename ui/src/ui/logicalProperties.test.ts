import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { read } from '../testing/css.ts'

/** Physical-direction properties, and `text-align`/`float` values; each has a logical equivalent. */
const physicalInline =
  /(?:^|[;{\s])((?:[a-z]+-)*(?:left|right)(?:-[a-z]+)*(?=\s*:)|(?:text-align|float)\s*:\s*(?:left|right)\b)/gm

const stylesheets = ['src/ui', 'src/shell'].flatMap((dir) =>
  readdirSync(dir)
    .filter((file) => file.endsWith('.css'))
    .map((file) => `${dir}/${file}`),
)

describe('component CSS', () => {
  it.each(stylesheets)('%s declares no physical inline property', (stylesheet) => {
    const css = read(stylesheet).replace(/\/\*[\s\S]*?\*\//g, '')
    expect([...css.matchAll(physicalInline)].map((match) => match[1])).toEqual([])
  })

  it('catches a physical declaration', () => {
    const found = (css: string) => [...css.matchAll(physicalInline)].map((match) => match[1])
    expect(found('.a { margin-left: 1px; right: 0; text-align: left }')).toEqual(['margin-left', 'right', 'text-align: left'])
    expect(found('.a { margin-inline-start: 1px; inset-inline-end: 0; text-align: start }')).toEqual([])
  })
})
