import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { declaration, read, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'
import { AlertBanner } from './AlertBanner.tsx'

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
  it('has the medium corner', () => {
    expect(declaration('src/ui/AlertBanner.css', '.ui-alert-banner', 'border-radius')).toBe('var(--md-sys-shape-corner-medium)')
  })
})

describe('AlertBanner icon', () => {
  it('leads an urgent banner with the error icon and an advisory one with the info icon, hidden from assistive tech', () => {
    const { rerender } = render(<AlertBanner message="2 urgent Items" />)
    const alert = () => screen.getByRole('alert')
    const urgent = alert().querySelector('svg')
    expect(urgent).toHaveAttribute('aria-hidden', 'true')
    expect(urgent).toHaveAttribute('width', '1.5rem')
    expect(alert().firstElementChild).toBe(urgent)
    rerender(<AlertBanner message="1 Item to buy soon" tone="advisory" />)
    const advisory = alert().querySelector('svg')
    expect(advisory).toHaveAttribute('aria-hidden', 'true')
    expect(alert().firstElementChild).toBe(advisory)
    expect(advisory!.innerHTML).not.toBe(urgent!.innerHTML)
  })

  it('draws the icon in the banner on-colour and keeps it from shrinking', () => {
    expect(declaration('src/ui/AlertBanner.css', '.ui-alert-banner > svg', 'flex-shrink')).toBe('0')
  })
})
