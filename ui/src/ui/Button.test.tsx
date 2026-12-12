import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { Button } from './Button.tsx'
import { declaration, mediaBlock, outsideMediaBlock, read, repoRoot, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

const TEXT_DESTRUCTIVE = '.ui-button--text:is(.ui-button--destructive, .ui-dialog-actions__destructive *)'
const FILLED_TONAL_DISABLED = '.ui-button--filled:disabled,\n.ui-button--tonal:disabled'
const ALL_DISABLED = '.ui-button:disabled'
const HIT_AREA = '.ui-button::after'
const HIT_AREA_DECLARATIONS = {
  content: "''",
  position: 'absolute',
  top: '50%',
  'inset-inline': 'min(0px, (100% - 3rem) / 2)',
  height: 'max(100%, 3rem)',
  transform: 'translateY(-50%)',
}
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

describe('Button', () => {
  it('renders a native button that does not submit by default', () => {
    render(<Button>Save</Button>)
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button.tagName).toBe('BUTTON')
    expect(button).toHaveAttribute('type', 'button')
  })

  it('is filled unless told otherwise, and offers tonal and text', () => {
    const { rerender } = render(<Button>Save</Button>)
    expect(screen.getByRole('button')).toHaveClass('ui-button', 'ui-button--filled')
    rerender(<Button variant="tonal">Save</Button>)
    expect(screen.getByRole('button')).toHaveClass('ui-button--tonal')
    rerender(<Button variant="text">Save</Button>)
    expect(screen.getByRole('button')).toHaveClass('ui-button--text')
  })

  it('colours a destructive text Button from the error token, including on hover', () => {
    render(
      <Button variant="text" destructive>
        Delete
      </Button>,
    )
    expect(screen.getByRole('button')).toHaveClass('ui-button--text', 'ui-button--destructive')
    expect(screen.getByRole('button')).toHaveClass('ui-state-layer')
    expect(declaration('src/ui/Button.css', TEXT_DESTRUCTIVE, 'color')).toBe('var(--md-sys-color-error)')
  })

  it('applies the destructive tone only to the text variant, never to filled or tonal', () => {
    const css = readFileSync('src/ui/Button.css', 'utf8')
    const selectors = [...css.matchAll(/([^{}]+){/g)].map((match) => match[1].trim())
    const destructive = selectors.filter((selector) => selector.includes('.ui-button--destructive'))
    expect(destructive.length).toBeGreaterThan(0)
    for (const selector of destructive) expect(selector).toContain(TEXT_DESTRUCTIVE)
  })

  it('keeps native click and disabled behaviour', () => {
    const onClick = vi.fn()
    const { rerender } = render(<Button onClick={onClick}>Save</Button>)
    fireEvent.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledOnce()
    rerender(<Button disabled onClick={onClick}>Save</Button>)
    expect(screen.getByRole('button')).toBeDisabled()
  })

  it.each(['filled', 'tonal', 'text'] as const)('gives a %s Button the shared state layer', (variant) => {
    render(<Button variant={variant}>Save</Button>)
    expect(screen.getByRole('button')).toHaveClass('ui-state-layer')
  })

  it('shows the hover layer at 8% of the content colour on an enabled element only, and only where hover exists', () => {
    expect(mediaBlock('src/ui/stateLayer.css', '(hover: hover)')).toMatch(
      /\.ui-state-layer:hover:not\(:disabled, \[aria-disabled="true"\]\)\s*{[^}]*--ui-state-layer-opacity:\s*8%/,
    )
    expect(outsideMediaBlock('src/ui/stateLayer.css', '(hover: hover)')).not.toMatch(/:hover/)
  })

  it('shows the pressed layer at 10% on an enabled element, after hover so it wins, and with or without hover', () => {
    expect(outsideMediaBlock('src/ui/stateLayer.css', '(hover: hover)')).toMatch(
      /\.ui-state-layer:active:not\(:disabled, \[aria-disabled="true"\]\)\s*{[^}]*--ui-state-layer-opacity:\s*10%/,
    )
    const css = read('src/ui/stateLayer.css')
    expect(css.indexOf(':active')).toBeGreaterThan(css.indexOf(':hover'))
  })

  it('paints the layer from one currentColor recipe driven by the opacity property', () => {
    const css = read('src/ui/stateLayer.css')
    expect(css.match(/background-image:/g)).toHaveLength(1)
    expect(css).toMatch(/color-mix\(in srgb, currentColor var\(--ui-state-layer-opacity, 0%\), transparent\)/)
  })

  it('draws no state layer on a disabled or aria-disabled element, for any variant', () => {
    const css = read('src/ui/stateLayer.css')
    expect(css.match(/^\s*\.ui-state-layer[^{]*/gm)!.map((selector) => selector.trim())).toEqual([
      '.ui-state-layer:not(:disabled, [aria-disabled="true"])',
      '.ui-state-layer:hover:not(:disabled, [aria-disabled="true"])',
      '.ui-state-layer:active:not(:disabled, [aria-disabled="true"])',
    ])
  })

  it('keeps the recipe in stateLayer.css: Button.css has no hover rule and sets no background-image', () => {
    expect(read('src/ui/Button.css')).not.toMatch(/:hover|background-image/)
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage('src/ui/Button.css')
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

describe('Button disabled', () => {
  it('gives a text button no container: it is transparent and the all-variants disabled rule paints none', () => {
    expect(declaration('src/ui/Button.css', '.ui-button--text', 'background')).toBe('transparent')
    expect(declaration('src/ui/Button.css', ALL_DISABLED, 'background')).toBeUndefined()
  })

  it('gives filled and tonal buttons the 12% on-surface container', () => {
    expect(declaration('src/ui/Button.css', FILLED_TONAL_DISABLED, 'background')).toBe(
      'color-mix(in srgb, var(--md-sys-color-on-surface) 12%, transparent)',
    )
  })

  it('lets the disabled label win over the destructive text label: its rule comes later at equal specificity', () => {
    const css = read('src/ui/Button.css')
    expect(css.indexOf(TEXT_DESTRUCTIVE)).toBeGreaterThan(-1)
    expect(css.indexOf(`\n${ALL_DISABLED} {`)).toBeGreaterThan(css.indexOf(TEXT_DESTRUCTIVE))
  })

  it('sets the label of every variant at 38% on-surface', () => {
    expect(declaration('src/ui/Button.css', ALL_DISABLED, 'color')).toBe(
      'color-mix(in srgb, var(--md-sys-color-on-surface) 38%, transparent)',
    )
  })
})

describe('Button touch target', () => {
  it('keeps the container at 2.5rem tall', () => {
    expect(declaration('src/ui/Button.css', '.ui-button', 'min-height')).toBe('2.5rem')
  })

  it('extends the hit area to at least 3rem each way, centred on the container', () => {
    expect(declaration('src/ui/Button.css', '.ui-button', 'position')).toBe('relative')
    for (const [property, value] of Object.entries(HIT_AREA_DECLARATIONS)) {
      expect(declaration('src/ui/Button.css', HIT_AREA, property), property).toBe(value)
    }
  })

  it('paints nothing and takes no space: the hit area holds exactly its declarations', () => {
    const body = read('src/ui/Button.css').match(new RegExp(`${escapeRegExp(HIT_AREA)}\\s*{([^}]*)}`))?.[1] ?? ''
    const properties = [...body.matchAll(/(?:^|[;\s])([a-z-]+)\s*:/g)].map((m) => m[1])
    expect(properties.sort()).toEqual(Object.keys(HIT_AREA_DECLARATIONS).sort())
  })

  it('has no rule in any stylesheet under src reaching another ::after on a button', () => {
    const stylesheets = readdirSync(join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' }).filter((path) => path.endsWith('.css'))
    for (const stylesheet of stylesheets) {
      const selectors = [...read(`src/${stylesheet}`).matchAll(/([^{}]*)\{/g)].map((m) => m[1]!.trim())
      const reaching = selectors.filter((selector) => /\.ui-button\b[^,]*::?after/.test(selector))
      expect(reaching, stylesheet).toEqual(stylesheet === 'ui/Button.css' ? [HIT_AREA] : [])
    }
  })
})

describe('Button label type', () => {
  it('is set in label-large', () => {
    expect(typeDeclarations('src/ui/Button.css', '.ui-button')).toEqual(typeRoleDeclarations('label-large'))
  })
})
