import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import AddIcon from '~icons/material-symbols/add'
import { Fab } from './Fab.tsx'
import { declaration, mediaBlock, outsideMediaBlock, ownsNoStateLayer, read, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

describe('Fab', () => {
  it('renders a native button named by its label, with a decorative icon', () => {
    const { container } = render(<Fab symbol={AddIcon} label="Add item" />)
    const button = screen.getByRole('button', { name: 'Add item' })
    expect(button.tagName).toBe('BUTTON')
    expect(button).toHaveAttribute('type', 'button')
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows the shared state layer', () => {
    render(<Fab symbol={AddIcon} label="Add item" />)
    expect(screen.getByRole('button')).toHaveClass('ui-state-layer')
    expect(ownsNoStateLayer('src/ui/Fab.css')).toBe(true)
  })

  it('keeps the shared state layer off while disabled: a native :disabled button, which the recipe excludes', () => {
    render(<Fab symbol={AddIcon} label="Add item" disabled />)
    const button = screen.getByRole('button')
    expect(button).toBeDisabled()
    expect(button).toHaveClass('ui-state-layer')
    expect(read('src/ui/stateLayer.css')).toContain(':not(:disabled, [aria-disabled="true"])')
  })

  it('shows its label beside the icon when extended, named by that text', () => {
    const { container } = render(<Fab symbol={AddIcon} label="Log" extended />)
    const button = screen.getByRole('button', { name: 'Log' })
    expect(button).toHaveClass('ui-fab', 'ui-fab--extended')
    expect(button).not.toHaveAttribute('aria-label')
    expect(button).toHaveTextContent('Log')
    expect(button.querySelector('.ui-fab__label')).toHaveTextContent('Log')
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('stays icon-only by default', () => {
    render(<Fab symbol={AddIcon} label="Add item" />)
    expect(screen.getByRole('button')).not.toHaveClass('ui-fab--extended')
    expect(screen.getByRole('button')).toHaveTextContent('')
  })

  it('sizes the extended form to its content: 56dp tall, 12dp gap, 16dp padding, label-large', () => {
    const f = 'src/ui/Fab.css'
    expect(declaration(f, '.ui-fab', 'height')).toBe('3.5rem')
    expect(declaration(f, '.ui-fab', 'font')).toBe('inherit')
    expect(declaration(f, '.ui-fab--extended', 'height')).toBeUndefined()
    expect(declaration(f, '.ui-fab--extended', 'width')).toBe('auto')
    expect(declaration(f, '.ui-fab--extended', 'min-width')).toBe('5rem')
    expect(declaration(f, '.ui-fab--extended', 'gap')).toBe('var(--md-sys-spacing-3)')
    expect(declaration(f, '.ui-fab--extended', 'padding')).toBe('0 var(--md-sys-spacing-4)')
    expect(typeDeclarations(f, '.ui-fab__label')).toEqual(typeRoleDeclarations('label-large'))
    expect(declaration(f, '.ui-fab__label', 'white-space')).toBe('nowrap')
  })

  it('keeps native click behaviour', () => {
    const onClick = vi.fn()
    render(<Fab symbol={AddIcon} label="Add item" onClick={onClick} />)
    fireEvent.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage('src/ui/Fab.css')
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })

  it('keeps the phone offset and, from 600px, insets from the content column rather than the viewport edge', () => {
    const css = read('src/ui/Fab.css').replace(/\s+/g, ' ')
    expect(css).toContain('z-index: 1; inset-inline-end: var(--md-sys-spacing-4);')
    expect(css).toContain(
      'inset-inline-end: max(var(--shell-column-padding), calc(var(--ui-fab-column-end-distance) + var(--shell-column-padding)));',
    )
    expect(css).toContain(
      '--ui-fab-column-end-distance: calc((100% - var(--shell-rail-width) - var(--shell-content-width)) / 2);',
    )
  })

  it('with the start-aligned column chosen, ends at the column that starts at the title edge, from 600px only', () => {
    const css = mediaBlock('src/ui/Fab.css', '(min-width: 600px)').replace(/\s+/g, ' ')
    expect(css).toContain('.shell-content-start .ui-fab')
    expect(css).toContain(
      '--ui-fab-column-end-distance: calc(100% - var(--shell-column-start) - var(--shell-content-width));',
    )
    expect(outsideMediaBlock('src/ui/Fab.css', '(min-width: 600px)')).not.toContain('shell-content-start')
  })

  describe('at 1280px with the 80dp rail', () => {
    // 1280px is in the expanded window class, whose overrides come last and win.
    const baseTokens = outsideMediaBlock('src/ui/tokens.css', '(min-width: 840px)')
    const expandedTokens = baseTokens + mediaBlock('src/ui/tokens.css', '(min-width: 840px)')
    const pxWith = (tokens: string, expression: string, overrides: Record<string, string> = {}): number => {
      const percent = overrides['100%'] ?? '100'
      let text = expression.replace(/100%/g, percent)
      for (let i = 0; i < 20 && text.includes('var('); i++) {
        text = text.replace(/var\((--[\w-]+)\)/g, (_, name: string) => {
          if (name in overrides) return overrides[name]
          const match = [...tokens.matchAll(new RegExp(`${name}:\\s*([^;]+);`, 'g'))].at(-1)
          if (!match) throw new Error(`no token ${name}`)
          return match[1].replace(/\s+/g, ' ')
        })
      }
      const numeric = text.replace(/(-?[\d.]+)rem/g, (_, n: string) => `(${Number(n) * 16})`).replace(/([\d.]+)px/g, '$1')
      return Function(`const calc = (x) => x; const max = Math.max; return (${numeric})`)() as number
    }
    const px = (expression: string, overrides: Record<string, string> = {}) => pxWith(expandedTokens, expression, overrides)
    const fabCss = read('src/ui/Fab.css').replace(/\s+/g, ' ')
    const distance = (selector: string) =>
      fabCss.match(new RegExp(`${selector} \\{[^}]*?--ui-fab-column-end-distance: ([^;]+);`))![1]
    const viewport = 1280
    const rail = { '--shell-rail-width': '80px' }

    it('with the 24dp column padding of 840px and up, the FAB end lines up with the centred content end', () => {
      const overrides = { ...rail, '100%': String(viewport) }
      const columnWidth = 720
      const columnStart = 80 + (viewport - 80 - columnWidth) / 2
      const inset = Math.max(px('var(--shell-column-padding)'), px(distance('\\.ui-fab'), overrides) + px('var(--shell-column-padding)'))
      expect(viewport - inset).toBe(columnStart + columnWidth - 24)
    })

    it('with the 16dp column padding below 840px, the FAB end lines up with the centred content end', () => {
      const width = 839
      const overrides = { ...rail, '100%': String(width) }
      const columnWidth = 720
      const columnStart = 80 + (width - 80 - columnWidth) / 2
      const padding = pxWith(baseTokens, 'var(--shell-column-padding)')
      const inset = Math.max(padding, pxWith(baseTokens, distance('\\.ui-fab'), overrides) + padding)
      expect(width - inset).toBe(columnStart + columnWidth - 16)
    })

    it('lines the content start up with the title and the FAB end up with the content end, with the column padding', () => {
      const overrides = { ...rail, '100%': String(viewport) }
      const columnStart = px('var(--shell-column-start)', rail)
      const titleStart = px('var(--shell-title-start)', rail)
      const columnWidth = px('var(--shell-content-width)')
      const padding = px('var(--shell-column-padding)')
      const contentStart = columnStart + padding
      const contentEnd = columnStart + columnWidth - padding
      const inset = Math.max(padding, px(distance('\\.shell-content-start \\.ui-fab'), overrides) + padding)
      expect(titleStart).toBe(104)
      expect(contentStart).toBe(titleStart)
      expect(viewport - inset).toBe(contentEnd)
    })

    it('keeps the centred column where it was: its content ends where the FAB does', () => {
      const overrides = { ...rail, '100%': String(viewport) }
      const columnWidth = px('var(--shell-content-width)')
      const columnStart = 80 + (viewport - 80 - columnWidth) / 2
      const inset = Math.max(16, px(distance('\\.ui-fab'), overrides) + 16)
      expect(viewport - inset).toBe(columnStart + columnWidth - 16)
    })
  })

  it('sits its bottom offset on the shared bottom clearance', () => {
    expect(outsideMediaBlock('src/ui/Fab.css', '(min-width: 600px)')).toContain(
      'bottom: calc(var(--shell-bottom-clearance) + var(--md-sys-spacing-4));',
    )
    expect(mediaBlock('src/ui/Fab.css', '(min-width: 600px)')).not.toContain('bottom:')
  })
})
