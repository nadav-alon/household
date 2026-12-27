import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import WarningIcon from '~icons/material-symbols/warning'
import { ListRow } from './ListRow.tsx'
import { Checkbox } from './Checkbox.tsx'
import { compactViewportQuery } from './breakpoints.ts'
import { declaration, mediaBlock, outsideMediaBlock, read, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

const stylesheet = 'src/ui/ListRow.css'
const tokens = 'src/ui/tokens.css'
const narrowBlock = () => mediaBlock(stylesheet, compactViewportQuery)
const outsideNarrowBlock = () => outsideMediaBlock(stylesheet, compactViewportQuery)

describe('ListRow', () => {
  it('renders a native list item with headline and supporting text', () => {
    render(
      <ul>
        <ListRow headline="Milk" supporting="Grocery" />
      </ul>,
    )
    const row = screen.getByRole('listitem')
    expect(row).toHaveTextContent('Milk')
    expect(row).toHaveTextContent('Grocery')
  })

  it('marks a muted row for a visual set-back', () => {
    render(
      <ul>
        <ListRow headline="Milk" muted />
        <ListRow headline="Eggs" />
      </ul>,
    )
    const [milk, eggs] = screen.getAllByRole('listitem')
    expect(milk).toHaveClass('ui-list-row--muted')
    expect(eggs).not.toHaveClass('ui-list-row--muted')
  })

  it('omits supporting text and trailing slot when not given', () => {
    const { container } = render(
      <ul>
        <ListRow headline="Milk" />
      </ul>,
    )
    expect(container.querySelector('.ui-list-row__supporting')).toBeNull()
    expect(container.querySelector('.ui-list-row__trailing')).toBeNull()
  })

  it('renders the trailing slot after the text', () => {
    render(
      <ul>
        <ListRow headline="Milk" trailing={<button type="button">Out</button>} />
      </ul>,
    )
    expect(screen.getByRole('listitem')).toContainElement(screen.getByRole('button', { name: 'Out' }))
  })

  it('makes the whole row the label of its control', () => {
    render(
      <ul>
        <ListRow headline="Milk" supporting="running low" control={<input type="checkbox" />} />
      </ul>,
    )
    expect(screen.getByRole('checkbox', { name: /Milk\s*running low/ })).toBeInTheDocument()
    expect(screen.getByText('Milk').closest('label')).toContainElement(screen.getByRole('checkbox'))
  })

  it('calls onActivate when the text is tapped, and not when the trailing control is', () => {
    const onActivate = vi.fn()
    render(
      <ul>
        <ListRow headline="Milk" supporting="Grocery" onActivate={onActivate} trailing={<button type="button">Out</button>} />
      </ul>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Out' }))
    expect(onActivate).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Milk Grocery' }))
    expect(onActivate).toHaveBeenCalledOnce()
  })

  it('has no button for the text without onActivate', () => {
    render(
      <ul>
        <ListRow headline="Milk" />
      </ul>,
    )
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('stacks the trailing slot under the text below 600px when asked to', () => {
    render(
      <ul>
        <ListRow headline="Milk" stackTrailing trailing={<button type="button">Out</button>} />
      </ul>,
    )
    expect(screen.getByRole('listitem')).toHaveClass('ui-list-row--stack-trailing')
    expect(narrowBlock()).toMatch(/\.ui-list-row--stack-trailing\s*{[^}]*flex-wrap: wrap/)
    expect(narrowBlock()).toMatch(/\.ui-list-row--stack-trailing \.ui-list-row__text\s*{[^}]*flex-basis: 100%/)
    expect(outsideNarrowBlock()).not.toMatch(/stack-trailing/)
  })

  it('leaves a stacked row\'s segmented options at their own height', () => {
    expect(read('src/ui/ListRow.css')).not.toMatch(/ui-segmented__option/)
  })

  it('gives a Settings row link the shared state layer', () => {
    render(
      <ul>
        <ListRow headline="Settings" href="/settings" onFollow={() => {}} />
      </ul>,
    )
    expect(screen.getByRole('link')).toHaveClass('ui-state-layer')
  })

  it('gives the label of a row with a control the shared state layer', () => {
    const { container } = render(
      <ul>
        <ListRow headline="Milk" control={<input type="checkbox" />} />
      </ul>,
    )
    expect(container.querySelector('.ui-list-row__label')).toHaveClass('ui-state-layer')
  })

  it('gives the whole of an activatable row, trailing element included, the shared state layer, 16dp past its content', () => {
    const { container } = render(
      <ul>
        <ListRow headline="Milk" onActivate={() => {}} trailing={<button type="button">Out</button>} />
        <ListRow headline="Eggs" />
      </ul>,
    )
    const [milk, eggs] = screen.getAllByRole('listitem')
    expect(milk).toHaveClass('ui-state-layer', 'ui-list-row--activatable', 'ui-list-row--bleed')
    expect(milk).toContainElement(container.querySelector('.ui-list-row__trailing') as HTMLElement)
    expect(screen.getByRole('button', { name: 'Milk' })).not.toHaveClass('ui-state-layer')
    expect(eggs).not.toHaveClass('ui-state-layer')
    expect(container.querySelectorAll('.ui-state-layer')).toHaveLength(1)
    expect(declaration(stylesheet, '.ui-list-row--activatable', 'padding-inline')).toBe('var(--ui-list-row-inset)')
    expect(declaration(stylesheet, '.ui-list-row--activatable', 'position')).toBe('relative')
    expect(declaration(stylesheet, '.ui-list-row__activate::after', 'position')).toBe('absolute')
    expect(declaration(stylesheet, '.ui-list-row__activate::after', 'inset')).toBe('0')
  })

  it('does not accept a control together with onActivate, so two state layers never stack', () => {
    // @ts-expect-error a row is either a labelled control or an activatable one
    const both = <ListRow headline="Milk" control={<input type="checkbox" />} onActivate={() => {}} />
    expect(both).toBeTruthy()
  })

  it('keeps the recipe in stateLayer.css: ListRow.css has no hover or pressed rule', () => {
    expect(read(stylesheet)).not.toMatch(/:hover|:active/)
  })

  it('stretches the activatable text over the row\'s full height', () => {
    const rule = read(stylesheet).match(/\.ui-list-row__activate\s*{([^}]*)}/)?.[1] ?? ''
    expect(rule).toMatch(/align-self: stretch/)
    expect(rule).toMatch(/justify-content: center/)
    expect(rule).toMatch(/margin: calc\(-1 \* var\(--md-sys-spacing-2\)\) 0/)
    expect(rule).toMatch(/padding: var\(--md-sys-spacing-2\) 0/)
  })

  it("lets a link or labelled row's state layer reach 16dp past its content, padding the text back by the same 16dp", () => {
    render(
      <ul>
        <ListRow headline="Bread" href="/bread" onFollow={() => {}} trailing="Estimated" />
        <ListRow headline="Milk" />
        <ListRow headline="Rice" control={<input type="checkbox" />} />
      </ul>,
    )
    const [bread, milk, rice] = screen.getAllByRole('listitem')
    expect(bread).toHaveClass('ui-list-row--bleed')
    expect(bread).toContainElement(screen.getByRole('link'))
    expect(milk).not.toHaveClass('ui-list-row--bleed')
    expect(rice).toHaveClass('ui-list-row--bleed')
    expect(declaration(stylesheet, '.ui-list-row__label', 'padding-inline')).toBe('var(--ui-list-row-inset)')
    expect(declaration(stylesheet, '.ui-list-row--bleed', '--ui-list-row-inset')).toBe('var(--md-sys-spacing-4)')
    expect(declaration(stylesheet, '.ui-list-row--bleed', 'margin-inline')).toBe('calc(-1 * var(--ui-list-row-inset))')
    expect(declaration(stylesheet, '.ui-list-row__link', 'padding-inline')).toBe('var(--ui-list-row-inset)')
  })

  describe('height', () => {
    // The label and the link share one rule; it is matched whole, so the order of the two-line rule does not change the result.
    const sharedBoxRule = /\.ui-list-row__label,\s*\.ui-list-row__link\s*{[^}]*min-height: 3\.5rem[^}]*}/

    it('is 3.5rem for one line in every kind of row, with padding inside the box', () => {
      expect(declaration(stylesheet, '.ui-list-row', 'min-height')).toBe('3.5rem')
      expect(declaration(stylesheet, '.ui-list-row', 'box-sizing')).toBe('border-box')
      expect(read(stylesheet).match(sharedBoxRule)?.[0]).toMatch(/box-sizing: border-box/)
      expect(declaration(stylesheet, '.ui-list-row__activate', 'box-sizing')).toBe('border-box')
    })

    it('is 4.5rem for a row with supporting text', () => {
      render(
        <ul>
          <ListRow headline="Milk" supporting="Grocery" />
          <ListRow headline="Eggs" />
          <ListRow headline="Bread" supporting="Bakery" href="/bread" onFollow={() => {}} />
          <ListRow headline="Rice" supporting="Pantry" control={<input type="checkbox" />} />
          <ListRow headline="Tea" supporting="Drinks" onActivate={() => {}} />
        </ul>,
      )
      const [milk, eggs, ...twoLine] = screen.getAllByRole('listitem')
      expect(milk).toHaveClass('ui-list-row--two-line')
      expect(eggs).not.toHaveClass('ui-list-row--two-line')
      for (const row of twoLine) expect(row).toHaveClass('ui-list-row--two-line')
      expect(read(stylesheet)).toMatch(
        /\.ui-list-row\.ui-list-row--two-line,\s*\.ui-list-row--two-line \.ui-list-row__label,\s*\.ui-list-row--two-line \.ui-list-row__link\s*{[^}]*min-height: 4\.5rem/,
      )
    })
  })

  it('paints nothing of its own, so it takes its container\'s colour', () => {
    expect(declaration(stylesheet, '.ui-list-row', 'background')).toBe('transparent')
  })

  it('exposes aria-expanded and aria-controls on the activate button', () => {
    render(
      <ul>
        <ListRow headline="Add a device" supporting="Show QR" onActivate={() => {}} aria-expanded={true} aria-controls="qr" />
      </ul>,
    )
    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveAttribute('aria-controls', 'qr')
  })

  it('renders aria-expanded="false" on the activate button rather than dropping it', () => {
    render(
      <ul>
        <ListRow headline="Add a device" supporting="Show QR" onActivate={() => {}} aria-expanded={false} aria-controls="qr" />
      </ul>,
    )
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false')
  })

  it('leaves aria-expanded and aria-controls off a button given neither', () => {
    render(
      <ul>
        <ListRow headline="Milk" onActivate={() => {}} />
      </ul>,
    )
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-expanded')
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-controls')
  })

  it("sets a destructive row's headline in the error colour", () => {
    render(
      <ul>
        <ListRow headline="Reset this device" destructive onActivate={() => {}} />
      </ul>,
    )
    expect(screen.getByRole('listitem')).toHaveClass('ui-list-row--destructive')
    expect(declaration(stylesheet, '.ui-list-row--destructive .ui-list-row__headline', 'color')).toBe('var(--md-sys-color-error)')
  })

  it('sets a muted headline in on-surface-variant, never italic', () => {
    const selector = '.ui-list-row--muted .ui-list-row__headline'
    expect(declaration(stylesheet, selector, 'color')).toBe('var(--md-sys-color-on-surface-variant)')
    expect(declaration(stylesheet, selector, 'font-style')).toBeUndefined()
    expect(read(stylesheet)).not.toMatch(/italic/)
  })

  it('renders an SVG placed directly in the trailing slot 1.5rem square, as a block', () => {
    const svg = '.ui-list-row__trailing > svg'
    expect(declaration(stylesheet, svg, 'display')).toBe('block')
    expect(declaration(stylesheet, svg, 'width')).toBe('1.5rem')
    expect(declaration(stylesheet, svg, 'height')).toBe('1.5rem')
  })

  it('lays several trailing children out on one line, centred, 8dp apart, leaving the control wrapper alone', () => {
    const trailing = '.ui-list-row__trailing:not(.ui-list-row__control)'
    expect(declaration(stylesheet, trailing, 'display')).toBe('flex')
    expect(declaration(stylesheet, trailing, 'align-items')).toBe('center')
    expect(declaration(stylesheet, trailing, 'gap')).toBe('var(--md-sys-spacing-2)')
    expect(declaration(stylesheet, trailing, 'flex-wrap')).toBeUndefined()
    expect(declaration(stylesheet, '.ui-list-row__trailing', 'display')).toBeUndefined()
  })

  it('centres the trailing slot vertically in every kind of row', () => {
    expect(declaration(stylesheet, '.ui-list-row', 'align-items')).toBe('center')
    expect(declaration(stylesheet, '.ui-list-row__link', 'align-items')).toBe('center')
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage('src/ui/ListRow.css')
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })

  it('leaves checkbox styling to Checkbox', () => {
    expect(read(stylesheet)).not.toMatch(/checkbox/)
    expect(declaration(stylesheet, '.ui-list-row__link', 'min-height')).toBe('3.5rem')
  })

  it('toggles a Checkbox given as its control from a tap anywhere on the row', () => {
    render(
      <ul>
        <ListRow headline="Milk" supporting="running low" control={<Checkbox />} />
      </ul>,
    )
    const box = screen.getByRole('checkbox', { name: /Milk\s*running low/ })

    fireEvent.click(screen.getByText('running low'))
    expect(box).toBeChecked()

    fireEvent.click(screen.getByText('Milk'))
    expect(box).not.toBeChecked()
  })
})

describe('ListRow leading', () => {
  it('shows the leading content before the text in every kind of row', () => {
    render(
      <ul>
        <ListRow headline="Plain" leading={<Checkbox aria-label="Plain box" />} />
        <ListRow headline="Active" leading={<Checkbox aria-label="Active box" />} onActivate={() => {}} />
        <ListRow headline="Linked" leading={<Checkbox aria-label="Linked box" />} href="/x" onFollow={() => {}} />
        <ListRow headline="Labelled" leading={<Checkbox aria-label="Labelled box" />} control={<input type="checkbox" />} />
      </ul>,
    )
    for (const [index, row] of screen.getAllByRole('listitem').entries()) {
      const leading = row.querySelector('.ui-list-row__leading') as HTMLElement
      const text = row.querySelector('.ui-list-row__headline') as HTMLElement
      expect(leading).toContainElement(screen.getAllByRole('checkbox', { name: /box$/ })[index])
      expect(leading.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })

  it('centres the leading content vertically, 16dp from the text, without letting it shrink', () => {
    expect(declaration(stylesheet, '.ui-list-row', 'gap')).toBe('var(--md-sys-spacing-4)')
    expect(declaration(stylesheet, '.ui-list-row', 'align-items')).toBe('center')
    expect(declaration(stylesheet, '.ui-list-row__leading', 'display')).toBe('flex')
    expect(declaration(stylesheet, '.ui-list-row__leading', 'align-items')).toBe('center')
    expect(declaration(stylesheet, '.ui-list-row__leading', 'flex')).toBe('none')
  })

  it('moves a link or control row\'s start inset onto the row when leading content sits outside the link or label', () => {
    expect(declaration(stylesheet, '.ui-list-row--bleed.ui-list-row--leading:not(.ui-list-row--activatable)', 'padding-inline-start')).toBe('var(--ui-list-row-inset)')
    expect(declaration(stylesheet, '.ui-list-row--leading .ui-list-row__link', 'padding-inline-start')).toBe('0')
    expect(declaration(stylesheet, '.ui-list-row--leading .ui-list-row__label', 'padding-inline-start')).toBe('0')
  })

  it('does not activate or follow the row when the leading control is operated', () => {
    const onActivate = vi.fn()
    const onFollow = vi.fn()
    render(
      <ul>
        <ListRow headline="Active" leading={<Checkbox aria-label="Active box" />} onActivate={onActivate} />
        <ListRow headline="Linked" leading={<Checkbox aria-label="Linked box" />} href="/x" onFollow={onFollow} />
      </ul>,
    )
    const [active, linked] = screen.getAllByRole('checkbox')
    fireEvent.click(active)
    fireEvent.click(linked)
    expect(active).toBeChecked()
    expect(linked).toBeChecked()
    expect(onActivate).not.toHaveBeenCalled()
    expect(onFollow).not.toHaveBeenCalled()
  })

  it('does not toggle the row control when the leading control is operated, and labels each by its own text', () => {
    render(
      <ul>
        <ListRow headline="Milk" leading={<Checkbox aria-label="Select Milk" />} control={<Checkbox />} />
      </ul>,
    )
    const selected = screen.getByRole('checkbox', { name: 'Select Milk' })
    const control = screen.getByRole('checkbox', { name: 'Milk' })
    fireEvent.click(selected)
    expect(selected).toBeChecked()
    expect(control).not.toBeChecked()
    fireEvent.click(screen.getByText('Milk'))
    expect(control).toBeChecked()
    expect(selected).toBeChecked()
  })

  it('lifts a leading or trailing control above the activate button\'s row-wide layer, without outranking the control\'s own positioning', () => {
    // `:where` keeps the specificity at zero, so Checkbox's absolutely positioned input still covers its 48dp target.
    const lifted = ':where(.ui-list-row--activatable :is(.ui-list-row__leading, .ui-list-row__trailing) :is(a, button, input, select, textarea, [tabindex]))'
    expect(declaration(stylesheet, lifted, 'position')).toBe('relative')
    expect(declaration(stylesheet, lifted, 'z-index')).toBe('1')
    expect(declaration('src/ui/Checkbox.css', '.ui-checkbox__input', 'position')).toBe('absolute')
  })

  it('keeps lifted controls beneath the shell bars so rows scrolled under a bar are hidden by it', () => {
    const lifted = ':where(.ui-list-row--activatable :is(.ui-list-row__leading, .ui-list-row__trailing) :is(a, button, input, select, textarea, [tabindex]))'
    const row = Number(declaration(stylesheet, lifted, 'z-index'))
    expect(Number(declaration('src/shell/Navigation.css', '.shell-navigation', 'z-index'))).toBeGreaterThan(row)
    expect(Number(declaration('src/shell/TopAppBar.css', '.shell-top-bar', 'z-index'))).toBeGreaterThan(row)
  })

  it('leaves a leading Checkbox its 40dp state layer and 48dp target', () => {
    const checkbox = 'src/ui/Checkbox.css'
    expect(declaration(checkbox, '.ui-checkbox__control', 'width')).toBe('3rem')
    expect(declaration(checkbox, '.ui-checkbox__control', 'height')).toBe('3rem')
    expect(declaration(checkbox, '.ui-checkbox__layer', 'width')).toBe('2.5rem')
    expect(declaration(checkbox, '.ui-checkbox__layer', 'height')).toBe('2.5rem')
    expect(declaration(stylesheet, '.ui-list-row__leading', 'flex')).toBe('none')
    expect(declaration(stylesheet, '.ui-list-row__leading', 'overflow')).toBeUndefined()
    expect(declaration(stylesheet, '.ui-list-row__leading', 'width')).toBeUndefined()
    expect(declaration(stylesheet, '.ui-list-row__leading', 'padding')).toBeUndefined()
  })

  it('renders no leading wrapper and no modifier class for a row without leading content', () => {
    const { container } = render(
      <ul>
        <ListRow headline="Milk" />
      </ul>,
    )
    expect(container.querySelector('.ui-list-row__leading')).toBeNull()
    expect(screen.getByRole('listitem')).not.toHaveClass('ui-list-row--leading')
  })
})

describe('ListRow link', () => {
  const renderLinkRow = () => {
    const onFollow = vi.fn()
    render(
      <ul>
        <ListRow headline="Bread" href="/bread" onFollow={onFollow} />
      </ul>,
    )
    return { onFollow, link: screen.getByRole('link', { name: 'Bread' }) }
  }

  it('follows through onFollow and prevents navigation on a plain primary click', () => {
    const { onFollow, link } = renderLinkRow()
    const notPrevented = fireEvent.click(link)
    expect(onFollow).toHaveBeenCalledTimes(1)
    expect(notPrevented).toBe(false)
  })

  it('follows through onFollow on a keyboard (Enter) activation', () => {
    // A browser turns Enter on a focused <a href> into a click with detail 0.
    const { onFollow, link } = renderLinkRow()
    const notPrevented = fireEvent.click(link, { detail: 0 })
    expect(onFollow).toHaveBeenCalledTimes(1)
    expect(notPrevented).toBe(false)
  })

  it.each([
    ['ctrl', { ctrlKey: true }],
    ['cmd', { metaKey: true }],
    ['shift', { shiftKey: true }],
    ['alt', { altKey: true }],
    ['middle (legacy click event)', { button: 1 }],
  ])('lets a %s click through without calling onFollow', (_name, init) => {
    const { onFollow, link } = renderLinkRow()
    const notPrevented = fireEvent.click(link, init)
    expect(onFollow).not.toHaveBeenCalled()
    expect(notPrevented).toBe(true)
  })

  it('lets a middle click through as auxclick, as current browsers send it', () => {
    const { onFollow, link } = renderLinkRow()
    const notPrevented = fireEvent(link, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }))
    expect(onFollow).not.toHaveBeenCalled()
    expect(notPrevented).toBe(true)
  })
})

describe('ListRow headline type', () => {
  it('is set in body-large', () => {
    expect(typeDeclarations('src/ui/ListRow.css', '.ui-list-row__headline')).toEqual(typeRoleDeclarations('body-large'))
  })
})

describe('ListRow supporting type', () => {
  it('is set in body-medium', () => {
    expect(typeDeclarations('src/ui/ListRow.css', '.ui-list-row__supporting')).toEqual(typeRoleDeclarations('body-medium'))
  })
})

const disabledControl = ':has(.ui-list-row__control :disabled:not(option):not(optgroup))'

describe('ListRow with a disabled control', () => {
  const disabledLabel = `.ui-list-row__label${disabledControl}`

  it('shows the default cursor over the whole row, where an enabled row keeps the pointer', () => {
    expect(declaration(stylesheet, '.ui-list-row__label', 'cursor')).toBe('pointer')
    expect(declaration(stylesheet, disabledLabel, 'cursor')).toBe('default')
  })

  it('sets the headline and supporting text in on-surface at 38%', () => {
    const onSurface38 = 'color-mix(in srgb, var(--md-sys-color-on-surface) 38%, transparent)'
    const selector = `${disabledLabel} .ui-list-row__headline,\n${disabledLabel} .ui-list-row__supporting`
    expect(declaration(stylesheet, selector, 'color')).toBe(onSurface38)
  })

  it('shows no state layer', () => {
    expect(declaration(stylesheet, disabledLabel, 'background-image')).toBe('none')
  })

  it('scopes the treatment to the control slot, so a disabled trailing element or option leaves an enabled control alone', () => {
    render(
      <ul>
        <ListRow headline="Milk" control={<input type="checkbox" />} trailing={<button disabled>Edit</button>} />
        <ListRow
          headline="Eggs"
          control={
            <select>
              <option disabled>Pick</option>
              <option>One</option>
            </select>
          }
        />
        <ListRow headline="Bread" control={<input type="checkbox" disabled />} />
      </ul>,
    )
    const [milk, eggs, bread] = screen.getAllByRole('listitem')
    const disabled = (row: HTMLElement) => row.querySelector('.ui-list-row__label')!.matches(disabledControl)
    expect(disabled(milk!)).toBe(false)
    expect(disabled(eggs!)).toBe(false)
    expect(disabled(bread!)).toBe(true)
  })
})

describe('ListRow supporting icon', () => {
  it('shows the icon before the supporting text, inside the supporting line', () => {
    render(
      <ul>
        <ListRow headline="Milk" supporting="Running low" supportingIcon={WarningIcon} />
      </ul>,
    )
    const supporting = screen.getByText('Running low').closest('.ui-list-row__supporting') as HTMLElement
    const icon = supporting.querySelector('svg') as SVGElement
    expect(icon).not.toBeNull()
    expect(icon.compareDocumentPosition(supporting.lastChild as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(supporting.lastChild).toHaveTextContent('Running low')
  })

  it('takes the tertiary colour for the icon and the text together', () => {
    expect(declaration(stylesheet, '.ui-list-row__supporting--with-icon', 'color')).toBe('var(--md-sys-color-tertiary)')
    render(
      <ul>
        <ListRow headline="Milk" supporting="Running low" supportingIcon={WarningIcon} />
      </ul>,
    )
    expect(screen.getByText('Running low').closest('.ui-list-row__supporting')).toHaveClass('ui-list-row__supporting--with-icon')
  })

  it('sets the icon and text in the error colour with supportingTone urgent', () => {
    expect(declaration(stylesheet, '.ui-list-row__supporting--with-icon.ui-list-row__supporting--urgent', 'color')).toBe('var(--md-sys-color-error)')
    render(
      <ul>
        <ListRow headline="Soap" supporting="Out" supportingIcon={WarningIcon} supportingTone="urgent" />
        <ListRow headline="Milk" supporting="Running low" supportingIcon={WarningIcon} />
      </ul>,
    )
    expect(screen.getByText('Out').closest('.ui-list-row__supporting')).toHaveClass('ui-list-row__supporting--urgent')
    expect(screen.getByText('Running low').closest('.ui-list-row__supporting')).not.toHaveClass('ui-list-row__supporting--urgent')
  })

  it('hides the icon from assistive tech, so the accessible name is the text alone', () => {
    render(
      <ul>
        <ListRow headline="Milk" supporting="Running low" supportingIcon={WarningIcon} onActivate={() => {}} />
        <ListRow headline="Eggs" supporting="Running low" supportingIcon={WarningIcon} href="/eggs" onFollow={() => {}} />
        <ListRow headline="Bread" supporting="Running low" supportingIcon={WarningIcon} control={<input type="checkbox" />} />
      </ul>,
    )
    expect(screen.getByRole('button')).toHaveAccessibleName('Milk Running low')
    expect(screen.getByRole('link')).toHaveAccessibleName(/^Eggs\s?Running low$/)
    expect(screen.getByRole('checkbox')).toHaveAccessibleName(/^Bread\s?Running low$/)
    for (const row of screen.getAllByRole('listitem')) expect(row.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('leaves plain supporting text without icon or tertiary colour', () => {
    const { container } = render(
      <ul>
        <ListRow headline="Milk" supporting="Grocery" />
      </ul>,
    )
    expect(container.querySelector('.ui-list-row__supporting svg')).toBeNull()
    expect(container.querySelector('.ui-list-row__supporting')).not.toHaveClass('ui-list-row__supporting--with-icon')
  })
})

describe('ListRow supporting icon with a leading control', () => {
  it('is a two-line row, 72dp tall, in every kind of row', () => {
    render(
      <ul>
        <ListRow headline="Plain" supporting="Running low" supportingIcon={WarningIcon} leading={<Checkbox aria-label="Plain box" />} />
        <ListRow headline="Active" supporting="Running low" supportingIcon={WarningIcon} leading={<Checkbox aria-label="Active box" />} onActivate={() => {}} />
        <ListRow headline="Linked" supporting="Running low" supportingIcon={WarningIcon} leading={<Checkbox aria-label="Linked box" />} href="/x" onFollow={() => {}} />
        <ListRow headline="Labelled" supporting="Running low" supportingIcon={WarningIcon} leading={<Checkbox aria-label="Labelled box" />} control={<input type="checkbox" />} />
      </ul>,
    )
    for (const row of screen.getAllByRole('listitem')) expect(row).toHaveClass('ui-list-row--two-line', 'ui-list-row--leading')
    expect(declaration(stylesheet, '.ui-list-row.ui-list-row--two-line', 'min-height')).toBe('4.5rem')
    expect(declaration(stylesheet, '.ui-list-row--two-line .ui-list-row__label', 'min-height')).toBe('4.5rem')
    expect(declaration(stylesheet, '.ui-list-row--two-line .ui-list-row__link', 'min-height')).toBe('4.5rem')
  })

  it('adds nothing to the supporting line: the icon fits the 20dp line and the modifier sets no height or spacing', () => {
    const { container } = render(
      <ul>
        <ListRow headline="Milk" supporting="Running low" supportingIcon={WarningIcon} leading={<Checkbox aria-label="Milk box" />} />
      </ul>,
    )
    const icon = container.querySelector('.ui-list-row__supporting--with-icon > svg') as SVGElement
    expect(icon.getAttribute('height')).toBe('1.125rem')
    expect(declaration(stylesheet, '.ui-list-row__supporting', 'line-height')).toBe('var(--md-sys-typescale-body-medium-line-height)')
    // 1.125rem (18dp) is within body-medium's 1.25rem (20dp) line height, so the flex line stays 20dp.
    expect(declaration(tokens, ':root', '--md-sys-typescale-body-medium-line-height')).toBe('1.25rem')
    for (const property of ['min-height', 'height', 'padding', 'padding-block', 'margin', 'margin-block']) {
      expect(declaration(stylesheet, '.ui-list-row__supporting--with-icon', property)).toBeUndefined()
      expect(declaration(stylesheet, '.ui-list-row__supporting--with-icon > svg', property)).toBeUndefined()
    }
  })
})
