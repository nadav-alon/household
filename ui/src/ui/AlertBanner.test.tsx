import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { declaration, mediaBlock, outsideMediaBlock, read, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'
import ErrorIcon from '~icons/material-symbols/error'
import InfoIcon from '~icons/material-symbols/info'
import { AlertBanner } from './AlertBanner.tsx'
import { Icon } from './Icon.tsx'

afterEach(cleanup)

describe('AlertBanner', () => {
  it('renders its message in an alert', () => {
    render(<AlertBanner message="2 urgent Items" />)
    expect(screen.getByRole('alert')).toHaveTextContent('2 urgent Items')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('runs its action when the action button is pressed', () => {
    const onAction = vi.fn()
    render(<AlertBanner message="2 urgent Items" action={{ label: 'Review', onAction }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Review' }))
    expect(onAction).toHaveBeenCalledOnce()
  })

  it('renders a link action as a native anchor with its href, inside the alert', () => {
    render(<AlertBanner message="Save held" action={{ label: 'Back to the editor', href: '/recipes/1/edit' }} />)
    const link = screen.getByRole('link', { name: 'Back to the editor' })
    expect(link.tagName).toBe('A')
    expect(link).toHaveAttribute('href', '/recipes/1/edit')
    expect(link).toHaveClass('ui-button', 'ui-button--text')
    expect(screen.getByRole('alert')).toContainElement(link)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('rejects an action that is both a link and a button, at compile time', () => {
    // @ts-expect-error an action is an href or an onAction, never both
    const both = <AlertBanner message="x" action={{ label: 'Go', href: '/x', onAction: () => {} }} />
    expect(both).toBeTruthy()
  })

  it('shows a dismiss button only when given onDismiss, and calls it when pressed', () => {
    const onDismiss = vi.fn()
    const { rerender } = render(<AlertBanner message="2 urgent Items" />)
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull()
    rerender(<AlertBanner message="2 urgent Items" onDismiss={onDismiss} />)
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('is urgent by default and takes the advisory look on request, announced as an alert either way', () => {
    const { rerender } = render(<AlertBanner message="1 urgent Item" />)
    expect(screen.getByRole('alert')).toHaveClass('ui-alert-banner--urgent')
    rerender(<AlertBanner message="1 Item to buy soon" tone="advisory" />)
    expect(screen.getByRole('alert')).toHaveClass('ui-alert-banner--advisory')
  })

  it('is styled only from defined colour-role tokens, with no hard-coded colour', () => {
    const { used, undefinedTokens } = tokenUsage('src/ui/AlertBanner.css')
    expect(read('src/ui/AlertBanner.css')).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i)
    expect(used).toEqual(
      expect.arrayContaining([
        '--md-sys-color-error-container',
        '--md-sys-color-on-error-container',
        '--md-sys-color-secondary-container',
        '--md-sys-color-on-secondary-container',
      ]),
    )
    expect(undefinedTokens).toEqual([])
  })
})

describe('AlertBanner text type', () => {
  it('is set in body-medium', () => {
    expect(typeDeclarations('src/ui/AlertBanner.css', '.ui-alert-banner__text')).toEqual(typeRoleDeclarations('body-medium'))
  })
})

describe('AlertBanner shape', () => {
  it('keeps the medium corner by default', () => {
    render(<AlertBanner message="x" />)
    expect(screen.getByRole('alert')).not.toHaveClass('ui-alert-banner--edge')
    expect(declaration('src/ui/AlertBanner.css', '.ui-alert-banner', 'border-radius')).toBe('var(--md-sys-shape-corner-medium)')
  })

  it('has square corners when it spans the window edge to edge', () => {
    render(<AlertBanner message="x" edge />)
    expect(screen.getByRole('alert')).toHaveClass('ui-alert-banner--edge')
    expect(declaration('src/ui/AlertBanner.css', '.ui-alert-banner--edge', 'border-radius')).toBe('0')
  })
})

describe('AlertBanner icon', () => {
  const alert = () => screen.getByRole('alert')
  const symbolMarkup = (symbol: typeof ErrorIcon) => {
    const { container, unmount } = render(<Icon symbol={symbol} size="1.5rem" />)
    const html = container.querySelector('svg')!.innerHTML
    unmount()
    return html
  }

  it('leads an urgent banner with the error icon and an advisory one with the info icon, hidden from assistive tech', () => {
    const errorMarkup = symbolMarkup(ErrorIcon)
    const infoMarkup = symbolMarkup(InfoIcon)
    expect(errorMarkup).not.toBe(infoMarkup)
    const { rerender } = render(<AlertBanner message="2 urgent Items" />)
    const urgent = alert().querySelector('svg')
    expect(urgent).toHaveAttribute('aria-hidden', 'true')
    expect(alert().firstElementChild).toBe(urgent)
    expect(urgent!.innerHTML).toBe(errorMarkup)
    rerender(<AlertBanner message="1 Item to buy soon" tone="advisory" />)
    const advisory = alert().querySelector('svg')
    expect(advisory).toHaveAttribute('aria-hidden', 'true')
    expect(alert().firstElementChild).toBe(advisory)
    expect(advisory!.innerHTML).toBe(infoMarkup)
  })

  it('is 24dp on either tone', () => {
    const { rerender } = render(<AlertBanner message="x" />)
    for (const tone of ['urgent', 'advisory'] as const) {
      rerender(<AlertBanner message="x" tone={tone} />)
      const icon = alert().querySelector('svg')
      expect(icon).toHaveAttribute('width', '1.5rem')
      expect(icon).toHaveAttribute('height', '1.5rem')
    }
  })

  it('draws the icon in the banner on-colour, setting no colour of its own', () => {
    render(<AlertBanner message="2 urgent Items" />)
    expect(declaration('src/ui/AlertBanner.css', '.ui-alert-banner > svg', 'color')).toBeUndefined()
    expect(declaration('src/ui/AlertBanner.css', '.ui-alert-banner > svg', 'fill')).toBeUndefined()
    expect(alert().querySelector('svg')!.innerHTML).toContain('currentColor')
  })

  it('sizes the icon from the named custom property the phone layout also reads', () => {
    const css = 'src/ui/AlertBanner.css'
    expect(declaration(css, '.ui-alert-banner', '--ui-alert-banner-icon-size')).toBe('1.5rem')
    expect(declaration(css, '.ui-alert-banner > svg', 'width')).toBe('var(--ui-alert-banner-icon-size)')
    expect(declaration(css, '.ui-alert-banner > svg', 'height')).toBe('var(--ui-alert-banner-icon-size)')
    expect(declaration(css, '.ui-alert-banner', 'gap')).toBe('var(--ui-alert-banner-gap)')
    expect(declaration(css, '.ui-alert-banner', '--ui-alert-banner-dismiss-size')).toBe('3rem')
  })

  it('keeps the icon from shrinking', () => {
    expect(declaration('src/ui/AlertBanner.css', '.ui-alert-banner > svg', 'flex-shrink')).toBe('0')
  })
})

describe('AlertBanner window margin', () => {
  const css = 'src/ui/AlertBanner.css'

  it('pads its inline edges by the window margin token', () => {
    expect(declaration(css, '.ui-alert-banner', 'padding-inline')).toBe('var(--shell-column-padding)')
    expect(mediaBlock(css, '(min-width: 840px)')).toBe('')
  })
})

describe('AlertBanner compact layout', () => {
  const css = 'src/ui/AlertBanner.css'
  const compact = '(max-width: 599.98px)'

  it('puts a text action under the message, end-aligned, below 600px', () => {
    const block = mediaBlock(css, compact)
    expect(block).toMatch(/\.ui-alert-banner:has\(\.ui-button--text\)\s*{[^}]*flex-wrap:\s*wrap/)
    expect(block).toMatch(/\.ui-alert-banner:has\(\.ui-button--text\) \.ui-alert-banner__text\s*{[^}]*flex-basis:\s*calc\(100% - var\(--ui-alert-banner-icon-size\) - var\(--ui-alert-banner-gap\)\)/)
    expect(block).toMatch(/\.ui-alert-banner:has\(\.ui-button--text\) \.ui-button--text\s*{[^}]*margin-inline-start:\s*auto/)
  })

  it('keeps the dismiss button beside the message and the action on its own row below it', () => {
    const block = mediaBlock(css, compact)
    expect(block).toMatch(/:has\(\.ui-icon-button\) \.ui-alert-banner__text\s*{[^}]*flex-basis:\s*calc\(100% - var\(--ui-alert-banner-icon-size\) - var\(--ui-alert-banner-dismiss-size\) - 2 \* var\(--ui-alert-banner-gap\)\)/)
    expect(block).toMatch(/\.ui-alert-banner:has\(\.ui-button--text\) \.ui-button--text\s*{[^}]*order:\s*1/)
  })

  it('leaves the wide layout on one row', () => {
    expect(outsideMediaBlock(css, compact)).not.toContain('flex-wrap')
  })
})
