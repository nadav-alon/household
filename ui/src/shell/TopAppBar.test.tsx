import { afterEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/preact'
import { TopAppBar, TopAppBarActions, TopAppBarBack, TopAppBarNavigation } from './TopAppBar.tsx'
import { declaration, escape, mediaBlock, outsideMediaBlock, read, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

const css = 'src/shell/TopAppBar.css'

describe('TopAppBar', () => {
  it('shows the title as the page heading inside a banner', () => {
    render(<TopAppBar title="Items" />)
    const banner = screen.getByRole('banner')
    expect(within(banner).getByRole('heading', { level: 1, name: 'Items' })).toBeInTheDocument()
  })

  it('puts what a screen gives TopAppBarActions into the bar, not where the screen renders it', () => {
    render(
      <TopAppBar title="Items">
        <section data-testid="screen">
          <TopAppBarActions>
            <button type="button">Filter</button>
          </TopAppBarActions>
        </section>
      </TopAppBar>,
    )
    expect(within(screen.getByRole('banner')).getByRole('button', { name: 'Filter' })).toBeInTheDocument()
    expect(within(screen.getByTestId('screen')).queryByRole('button')).toBeNull()
  })

  it('removes a screen’s actions when the screen goes away', () => {
    const { rerender } = render(
      <TopAppBar title="Items">
        <TopAppBarActions>
          <button type="button">Filter</button>
        </TopAppBarActions>
      </TopAppBar>,
    )
    rerender(<TopAppBar title="Items">{null}</TopAppBar>)
    expect(screen.queryByRole('button', { name: 'Filter' })).toBeNull()
  })

  it('puts what a screen gives TopAppBarNavigation before the title', () => {
    render(
      <TopAppBar title="Items">
        <TopAppBarNavigation>
          <button type="button">Back</button>
        </TopAppBarNavigation>
      </TopAppBar>,
    )
    const banner = screen.getByRole('banner')
    const back = within(banner).getByRole('button', { name: 'Back' })
    const heading = within(banner).getByRole('heading', { level: 1 })
    expect(back.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('leaves the navigation slot empty and styles an empty one `display: none` when a screen puts nothing in it', () => {
    render(<TopAppBar title="Items" />)
    const slot = screen.getByRole('banner').querySelector('.shell-top-bar__navigation')
    expect(slot).toBeEmptyDOMElement()
    expect(read(css)).toMatch(/__navigation:empty\s*\{\s*display:\s*none/)
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage(css)
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

describe('TopAppBar padding', () => {
  const withNavigation = '.shell-top-bar:has(.shell-top-bar__navigation:not(:empty))'
  const withActions = '.shell-top-bar:has(.shell-top-bar__actions:not(:empty))'

  it('spans the window: no padding declaration reads --shell-content-width', () => {
    for (const selector of ['.shell-top-bar', withNavigation, withActions]) {
      for (const property of ['padding-inline-start', 'padding-inline-end']) {
        expect(declaration(css, selector, property) ?? '').not.toContain('--shell-content-width')
      }
    }
  })

  it('starts the title 16dp from the start edge, and the navigation slot 4dp from it when the slot has content', () => {
    expect(declaration(css, '.shell-top-bar', 'padding-inline-start')).toContain('var(--shell-top-bar-padding-start)')
    expect(declaration(css, withNavigation, 'padding-inline-start')).toContain(
      'var(--shell-top-bar-padding-start-with-navigation)',
    )
    expect(read('src/ui/tokens.css')).toContain('--shell-top-bar-padding-start: var(--md-sys-spacing-4);')
    expect(read('src/ui/tokens.css')).toContain('--shell-top-bar-padding-start-with-navigation: var(--md-sys-spacing-1);')
  })

  it('ends 16dp from the end edge below 840px, and an icon or text actions slot 4dp from it when the slot has content', () => {
    const base = outsideMediaBlock(css, '(min-width: 840px)')
    expect(base).toMatch(/\.shell-top-bar\s*{[^}]*--shell-top-bar-padding-end:\s*var\(--md-sys-spacing-4\)/)
    expect(base).toMatch(/__actions:not\(:empty\)\)\s*{[^}]*--shell-top-bar-padding-end:\s*var\(--md-sys-spacing-1\)/)
  })
})

describe('TopAppBar margins in the expanded window class', () => {
  const expanded = '(min-width: 840px)'

  it('moves the start inset to 24dp from 840px, the navigation slot 12dp in so its icon sits on the margin', () => {
    const tokens = mediaBlock('src/ui/tokens.css', expanded)
    expect(tokens).toContain('--shell-top-bar-padding-start: var(--md-sys-spacing-6);')
    expect(tokens).toContain('--shell-top-bar-padding-start-with-navigation: var(--md-sys-spacing-3);')
    expect(outsideMediaBlock('src/ui/tokens.css', expanded)).toContain(
      '--shell-top-bar-padding-start: var(--md-sys-spacing-4);',
    )
  })

  it('ends 24dp from the end edge from 840px, an icon or text actions slot 12dp in', () => {
    const block = mediaBlock(css, expanded)
    expect(block).toMatch(/\.shell-top-bar\s*{[^}]*--shell-top-bar-padding-end:\s*var\(--md-sys-spacing-6\)/)
    expect(block).toMatch(/__actions:not\(:empty\)\)\s*{[^}]*--shell-top-bar-padding-end:\s*var\(--md-sys-spacing-3\)/)
  })
})

describe('TopAppBar with a contained last action', () => {
  const contained = escape('.shell-top-bar:has(.shell-top-bar__actions > :last-child:is(.ui-button--filled, .ui-button--tonal))')

  it('gives a filled or tonal last action the full window margin: 16dp, 24dp from 840px', () => {
    expect(outsideMediaBlock(css, '(min-width: 840px)')).toMatch(
      new RegExp(`${contained}\\s*{[^}]*--shell-top-bar-padding-end:\\s*var\\(--md-sys-spacing-4\\)`),
    )
    expect(mediaBlock(css, '(min-width: 840px)')).toMatch(
      new RegExp(`${contained}\\s*{[^}]*--shell-top-bar-padding-end:\\s*var\\(--md-sys-spacing-6\\)`),
    )
  })
})

describe('TopAppBar title type', () => {
  it('is set in title-large', () => {
    expect(typeDeclarations(css, '.shell-top-bar__title')).toEqual(typeRoleDeclarations('title-large'))
  })
})

describe('TopAppBarBack', () => {
  it('puts a button named "Back" in the leading slot, before the title', () => {
    render(
      <TopAppBar title="Items">
        <TopAppBarBack onBack={() => {}} />
      </TopAppBar>,
    )
    const banner = screen.getByRole('banner')
    const back = within(banner).getByRole('button', { name: 'Back' })
    expect(banner.querySelector('.shell-top-bar__navigation')).toContainElement(back)
    expect(back.querySelector('svg')).not.toBeNull()
    expect(back).toHaveAttribute('data-top-bar-back')
  })

  it('takes its name from `label`', () => {
    render(
      <TopAppBar title="Items">
        <TopAppBarBack onBack={() => {}} label="Up" />
      </TopAppBar>,
    )
    expect(screen.getByRole('button', { name: 'Up' })).toBeInTheDocument()
  })

  it('calls the handler once when pressed, with no arguments', () => {
    const calls: unknown[][] = []
    render(
      <TopAppBar title="Items">
        <TopAppBarBack onBack={(...args: unknown[]) => void calls.push(args)} />
      </TopAppBar>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(calls).toEqual([[]])
  })

  it('mirrors the arrow under rtl', () => {
    expect(declaration(css, '.shell-top-bar__navigation [data-top-bar-back]:dir(rtl) svg', 'transform')).toBe('scaleX(-1)')
  })
})

describe('TopAppBar on scroll', () => {
  const scrolled = '.shell-top-bar[data-scrolled]'

  const original = Object.getOwnPropertyDescriptor(window, 'scrollY')

  function setPageScroll(y: number) {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
    act(() => {
      fireEvent.scroll(window)
    })
  }

  afterEach(() => {
    if (original) Object.defineProperty(window, 'scrollY', original)
    else delete (window as { scrollY?: number }).scrollY
  })

  it('is surface at the top of the page and surface-container once scrolled away from it', () => {
    expect(declaration(css, '.shell-top-bar', 'background')).toBe('var(--md-sys-color-surface)')
    expect(declaration(css, scrolled, 'background')).toBe('var(--md-sys-color-surface-container)')
  })

  it('marks the bar scrolled while the page is scrolled, and unmarks it back at the top', () => {
    render(<TopAppBar title="Items" />)
    const banner = screen.getByRole('banner')
    expect(banner).not.toHaveAttribute('data-scrolled')
    setPageScroll(21)
    expect(banner).toHaveAttribute('data-scrolled')
    setPageScroll(0)
    expect(banner).not.toHaveAttribute('data-scrolled')
  })

  it('is marked scrolled on first render when the page already is', () => {
    setPageScroll(40)
    render(<TopAppBar title="Items" />)
    expect(screen.getByRole('banner')).toHaveAttribute('data-scrolled')
  })

  it('casts no shadow in either state', () => {
    expect(declaration(css, '.shell-top-bar', 'box-shadow') ?? 'none').toBe('none')
    expect(declaration(css, scrolled, 'box-shadow') ?? 'none').toBe('none')
  })
})

describe('TopAppBar contentWidth', () => {
  const bar = '.shell-top-bar[data-content-width]'

  it('spans the window by default', () => {
    render(<TopAppBar title="Items" />)
    expect(screen.getByRole('banner')).not.toHaveAttribute('data-content-width')
  })

  it('marks the bar when asked to follow the content column', () => {
    render(<TopAppBar title="Items" contentWidth />)
    expect(screen.getByRole('banner')).toHaveAttribute('data-content-width')
  })

  it('writes each end padding once, so a rule that sets the end padding cannot leave contentWidth behind', () => {
    expect(declaration(css, '.shell-top-bar', 'padding-inline-end')).toBe(
      'max(var(--shell-top-bar-padding-end), var(--shell-top-bar-column-inset, 0px))',
    )
    expect(declaration(css, '.shell-top-bar', 'padding-inline-start')).toBe(
      'max(var(--shell-top-bar-padding-start), var(--shell-top-bar-column-inset, 0px))',
    )
    expect(declaration(css, '.shell-top-bar:has(.shell-top-bar__navigation:not(:empty))', 'padding-inline-start')).toBe(
      'max(var(--shell-top-bar-padding-start-with-navigation), var(--shell-top-bar-column-inset, 0px))',
    )
    expect(read(css).match(/padding-inline-end:/g)).toHaveLength(1)
    expect(declaration(css, bar, 'background')).toBeUndefined()
  })

  describe.each([
    { viewport: 1280, padding: 24, endPadding: 12, startMargin: 24, navigationMargin: 12, expandedTokens: true },
    { viewport: 800, padding: 16, endPadding: 16, startMargin: 16, navigationMargin: 4, expandedTokens: false },
    { viewport: 700, padding: 16, endPadding: 16, startMargin: 16, navigationMargin: 4, expandedTokens: false },
  ])('at $viewport px', ({ viewport, padding, endPadding, startMargin, navigationMargin, expandedTokens }) => {
    const tokens = expandedTokens
      ? read('src/ui/tokens.css') + mediaBlock('src/ui/tokens.css', '(min-width: 840px)')
      : outsideMediaBlock('src/ui/tokens.css', '(min-width: 840px)')
    const px = (expression: string, overrides: Record<string, string> = {}): number => {
      let text = expression
      for (let i = 0; i < 20 && text.includes('var('); i++) {
        text = text.replace(/var\((--[\w-]+)(?:,\s*[^)]*)?\)/g, (_, name: string) => {
          if (name in overrides) return overrides[name]!
          const match = [...tokens.matchAll(new RegExp(`${name}:\\s*([^;]+);`, 'g'))].at(-1)
          if (!match) throw new Error(`no token ${name}`)
          return match[1]!.replace(/\s+/g, ' ')
        })
      }
      const numeric = text.replace(/(-?[\d.]+)rem/g, (_, n: string) => `(${Number(n) * 16})`).replace(/([\d.]+)px/g, '$1')
      return Function(`const calc = (x) => x; const max = Math.max; return (${numeric})`)() as number
    }

    it("puts the title and the last action on the column's content edges, whatever the column's padding", () => {
      const inset = declaration(css, bar, '--shell-top-bar-column-inset')!.replaceAll('100%', String(viewport))
      const overrides = { '--shell-top-bar-column-inset': String(px(inset)) }
      const columnStart = Math.max(0, (viewport - px('var(--shell-content-width)')) / 2)
      const columnEnd = viewport - columnStart
      expect(px('var(--shell-column-padding)')).toBe(padding)
      expect(px(declaration(css, '.shell-top-bar', 'padding-inline-start')!, overrides)).toBe(columnStart + padding)
      expect(
        viewport -
          px(declaration(css, '.shell-top-bar', 'padding-inline-end')!, { ...overrides, '--shell-top-bar-padding-end': String(endPadding) }),
      ).toBe(columnEnd - padding)
    })

    it("pins the bar's own margins", () => {
      expect(px('var(--shell-top-bar-padding-start)')).toBe(startMargin)
      expect(px('var(--shell-top-bar-padding-start-with-navigation)')).toBe(navigationMargin)
    })

    it.runIf(viewport < 720)("keeps the bar's own padding where the window is much narrower than the column", () => {
      const inset = declaration(css, bar, '--shell-top-bar-column-inset')!.replaceAll('100%', '600')
      const overrides = { '--shell-top-bar-column-inset': String(px(inset)) }
      expect(px(declaration(css, '.shell-top-bar', 'padding-inline-start')!, overrides)).toBe(px('var(--shell-top-bar-padding-start)'))
      expect(
        px(declaration(css, '.shell-top-bar:has(.shell-top-bar__navigation:not(:empty))', 'padding-inline-start')!, overrides),
      ).toBe(px('var(--shell-top-bar-padding-start-with-navigation)'))
      expect(px(declaration(css, '.shell-top-bar', 'padding-inline-end')!, { ...overrides, '--shell-top-bar-padding-end': '20' })).toBe(20)
    })
  })
})
