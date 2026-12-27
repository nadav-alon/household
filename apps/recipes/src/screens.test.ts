import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/screens.css', 'utf8')
const themeCss = readFileSync('src/theme.css', 'utf8')
const rulesStarting = (selector: string) => [...css.matchAll(new RegExp(`${selector}[^{,]*\\{[^}]*\\}`, 'g'))].map((m) => m[0]).join('\n')
const rule = (selector: string) => new RegExp(`${selector}\\s*\\{[^}]*\\}`).exec(css)?.[0] ?? ''

const from600 = /@media \(min-width: 600px\)\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g
const wideRules = [...css.matchAll(from600)].map(([block]) => block).join('\n')
// Everything a phone can get, max-width media blocks included.
const phoneCss = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(from600, '')

// The selectors of the rules that would stop a filled button under .parent from filling the column on a phone.
const narrowingOnPhone = (parent: string) => {
  const inside = new RegExp(`\\.${parent}\\s*>|\\.${parent}(?![\\w-]).*\\.ui-button`)
  const anyButton = /^(?:\.screen\s*>?\s*)?\.ui-button[\w-]*$/
  const container = new RegExp(`^[a-z]*(?:\\.(?:screen|${parent}))+$`)
  return [...phoneCss.matchAll(/([^{}]*)\{([^{}]*)\}/g)]
    .filter(([, selector = '', body = '']) =>
      selector
        .split(',')
        .map((part) => part.trim())
        .some((part) => (/align-self/.test(body) && (inside.test(part) || anyButton.test(part))) || (/align-items:(?!\s*(?:stretch|normal))/.test(body) && container.test(part))),
    )
    .map(([, selector = '']) => selector.trim())
}

describe('screen layout', () => {
  it("pads the column inline with the kit's --shell-column-padding", () => {
    expect(rule('\\.screen')).toMatch(/padding-inline:\s*var\(--shell-column-padding\)/)
    expect(rule('\\.recipe-messages')).toMatch(/padding:\s*0 var\(--shell-column-padding\)/)
  })

  // The kit's tokens at a width: the base declarations, then (from 840px) the expanded overrides, the last declaration winning.
  const kitTokens = readFileSync('../../ui/src/ui/tokens.css', 'utf8')
  const expandedAt = kitTokens.indexOf('@media (min-width: 840px)')
  const resolve = (expression: string, tokens: string): number => {
    let text = expression
    for (let i = 0; i < 20 && text.includes('var('); i++) {
      text = text.replace(/var\((--[\w-]+)\)/g, (_, name: string) => {
        const match = [...tokens.matchAll(new RegExp(`${name}:\\s*([^;]+);`, 'g'))].at(-1)
        if (!match) throw new Error(`no token ${name}`)
        return match[1].replace(/\s+/g, ' ')
      })
    }
    const numeric = text.replace(/(-?[\d.]+)rem/g, (_, n: string) => `(${Number(n) * 16})`).replace(/([\d.]+)px/g, '$1')
    return Function(`const calc = (x) => x; return (${numeric})`)() as number
  }

  it.each([
    ['below 840px', kitTokens.slice(0, expandedAt), 16],
    ['from 840px', kitTokens, 24],
  ])('puts the content on the bar title %s: the column start plus the column padding is the title start', (_width, tokens, padding) => {
    expect(expandedAt).toBeGreaterThan(0)
    expect(resolve('var(--shell-column-padding)', tokens)).toBe(padding)
    expect(resolve('var(--shell-column-start) + var(--shell-column-padding)', tokens)).toBe(resolve('var(--shell-title-start)', tokens))
  })

  it('styles no bare main, article or form, which would fight household-ui\'s CentredCard', () => {
    expect(css).not.toMatch(/^(main|article|form)\s*[,{]/m)
  })

  it('lets an editor section shrink below its content so no screen scrolls sideways at phone width', () => {
    expect(rule('\\.editor-section')).toMatch(/min-width:\s*0/)
  })

  it('styles no fieldset, whose browser-default groove belongs to no theme token', () => {
    expect(css).not.toMatch(/fieldset/)
  })

  it('keeps the screen column inside the viewport and wraps long text', () => {
    const column = rule('\\.screen')
    expect(column).toMatch(/max-width:\s*var\(--shell-content-width\)/)
    expect(column).toMatch(/min-width:\s*0/)
    expect(column).toMatch(/overflow-wrap:\s*anywhere/)
  })
})

describe('screen column on desktop', () => {
  const wide = /@media \(min-width: 600px\)\s*\{[^@]*?\.screen,\s*\.recipe-messages\s*\{[^}]*\}/.exec(css)?.[0] ?? ''

  it('has a 600px block holding the column rule', () => {
    expect(wide, 'no 600px media block with a `.screen, .recipe-messages` rule found').not.toBe('')
  })

  it('starts at the same place on every screen, for the screen and the messages above the editor alike', () => {
    expect(wide).toMatch(/margin-inline:\s*var\(--screen-column-start\)\s+auto/)
  })

  it('starts where the title sits after a Back button, not where a bar without one puts its title', () => {
    expect(wide).toMatch(/--screen-column-start:[^;]*--shell-top-bar-navigation-width/)
    expect(wide).not.toMatch(/--shell-column-start/)
  })

  it('follows the kit\'s with-Back-button title offset: the same four tokens, less the column\'s own padding', () => {
    const tokens = (text: string) => [...text.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1])
    const kit = readFileSync('../../ui/src/shell/TopAppBar.css', 'utf8')
    const kitOffset = /--shell-title-start:\s*calc\(([^;]*)\);/.exec(kit)?.[1] ?? ''
    expect(kitOffset, 'no --shell-title-start rule found in TopAppBar.css').not.toBe('')
    const own = /--screen-column-start:\s*calc\(([^;]*)\);/.exec(wide)?.[1] ?? ''
    expect(tokens(own)).toEqual([...tokens(kitOffset), '--shell-column-padding'])
  })

  it("subtracts the padding the column really has, so the content lands on the title", () => {
    expect(rule("\\.screen")).toMatch(/padding-inline:\s*var\(--shell-column-padding\)/)
    expect(rule("\\.recipe-messages")).toMatch(/padding:\s*0 var\(--shell-column-padding\)/)
  })

  it('never outgrows the room right of its start', () => {
    expect(wide).toMatch(/width:\s*calc\(100%\s*-\s*var\(--screen-column-start\)\)/)
  })
})

describe('Cook button on the Recipe view', () => {
  const block = /@media \(min-width: 600px\)\s*\{\s*\.recipe-view > \.ui-button--filled\s*\{[^}]*\}/.exec(css)?.[0] ?? ''

  it('hugs its label at the start of the column from 600px', () => {
    expect(block).toMatch(/align-self:\s*flex-start/)
  })

  it('stays full width below 600px', () => {
    expect(narrowingOnPhone('recipe-view')).toEqual([])
  })
})

describe('Edit Recipe button on a Recipe with nothing to cook', () => {
  it('hugs its label at the start of the column from 600px', () => {
    expect(wideRules).toMatch(/\.recipe-empty > \.ui-button\s*\{[^}]*align-self:\s*flex-start/)
  })

  it('stays full width below 600px', () => {
    expect(css.match(/\.recipe-empty[^{}]*\{[^}]*align-self/g)).toHaveLength(1)
  })
})

describe('Next and Done buttons on Cook mode', () => {
  it('hug their label at the start of the column from 600px', () => {
    expect(wideRules).toMatch(/\.cook-mode > \.ui-button--filled\s*\{[^}]*align-self:\s*flex-start/)
  })

  it('stay full width below 600px', () => {
    expect(narrowingOnPhone('cook-mode')).toEqual([])
  })
})

describe('pre-Household cards', () => {
  it('wrap long text so a 360px screen does not scroll sideways', () => {
    expect(rule('\\.ui-centred-card')).toMatch(/overflow-wrap:\s*anywhere/)
  })

  it("reserves the circular indicator's 3rem on the Unreachable card so Retry and Sign out do not move", () => {
    expect(rule('\\.gate-retry-progress')).toMatch(/min-block-size:\s*3rem/)
  })

  it('keeps the on-primary label colour over the card\'s link colour', () => {
    const link = /\.ui-centred-card__surface a\.ui-button--filled[^{]*\{[^}]*\}/.exec(css)?.[0] ?? ''
    expect(link).toMatch(/color:\s*var\(--md-sys-color-on-primary\)/)
    for (const state of [':visited', ':hover', ':focus-visible']) expect(link, state).toContain(`a.ui-button--filled${state}`)
  })

  // The kit half rests on the ui-button class pins in src/gate/AuthGate.test.tsx; don't delete them as unrelated.
  it('drops the underline and leaves the 48px target to the kit', () => {
    const link = /\.ui-centred-card__surface a\.ui-button--filled[^{]*\{[^}]*\}/.exec(css)?.[0] ?? ''
    expect(link).toMatch(/text-decoration:\s*none/)
    expect(link).not.toMatch(/min-height/)
  })
})

describe('Ingredient flag colours', () => {
  const flagRules = css.match(/\.ingredient-flag[^{]*\{[^}]*\}/g) ?? []

  it('colours Missing from the theme error tokens and Running low from its warning tokens', () => {
    expect(rule('\\.ingredient-flag--missing')).toMatch(/background:\s*var\(--md-sys-color-error-container\)[^}]*color:\s*var\(--md-sys-color-on-error-container\)/)
    expect(rule('\\.ingredient-flag--running-low')).toMatch(/background:\s*var\(--md-sys-color-warning-container\)[^}]*color:\s*var\(--md-sys-color-on-warning-container\)/)
  })

  it('has every colour token a flag uses in both the light and the dark block of the theme', () => {
    const dark = themeCss.indexOf('prefers-color-scheme: dark')
    expect(dark).toBeGreaterThan(0)
    const tokens = new Set(flagRules.flatMap((flagRule) => [...flagRule.matchAll(/var\((--md-sys-color-[\w-]+)\)/g)].map((match) => match[1])))
    expect(tokens.size).toBeGreaterThan(0)
    for (const token of tokens) {
      expect(themeCss.slice(0, dark), `${token} in light`).toContain(`${token}:`)
      expect(themeCss.slice(dark), `${token} in dark`).toContain(`${token}:`)
    }
  })

  it('writes no colour literal for a flag', () => {
    expect(flagRules.length).toBeGreaterThan(0)
    expect(flagRules.join('\n')).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i)
  })
})

describe('Editor section Add button', () => {
  it('hugs its label at the start of the column', () => {
    expect(rule('\\.editor-section > \\.ui-button,\\s*\\.row-card > \\.ui-button')).toMatch(/align-self:\s*flex-start/)
  })
})

describe('Editor section rhythm', () => {
  it('stands a section spacing-2 beyond the form gap from what surrounds it, and its heading spacing-2 from its content', () => {
    expect(rule('\\.screen > \\* \\+ \\.editor-section,\\s*\\.editor-section \\+ :not\\(\\.editor-section\\)')).toMatch(
      /margin-top:\s*var\(--md-sys-spacing-2\)/,
    )
    expect(rule('\\.editor-section > :first-child')).toMatch(/margin-bottom:\s*calc\(-1 \* var\(--md-sys-spacing-2\)\)/)
    // The negative margin above halves this gap, so the heading's spacing-2 depends on it.
    expect(rule('\\.editor-section')).toMatch(/gap:\s*var\(--md-sys-spacing-4\)/)
  })

  it('stands Delete Recipe spacing-2 beyond the form gap from the Notes group above it', () => {
    expect(rule('\\.screen > \\.ui-button--destructive')).toMatch(/margin-top:\s*var\(--md-sys-spacing-2\)/)
  })
})

describe('Row card', () => {
  it('is outlined in a theme colour-role token, with a gap between consecutive cards', () => {
    const card = rule('\\.row-card')
    expect(card).toMatch(/border:\s*1px solid var\(--md-sys-color-outline-variant\)/)
    expect(card).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i)
    expect(card).not.toMatch(/margin/) // the section's own gap separates the cards
    expect(rule('\\.editor-section')).toMatch(/gap:\s*var\(--md-sys-spacing-\d+\)/)
  })

  it('has no inset from its section, and the same gap between its fields as the form has between its own', () => {
    expect(rule('\\.editor-section')).not.toMatch(/padding|margin/)
    expect(rule('\\.row-card')).toMatch(/display:\s*flex[^}]*flex-direction:\s*column[^}]*gap:\s*var\(--md-sys-spacing-4\)/)
    expect(rule('\\.screen')).toMatch(/gap:\s*var\(--md-sys-spacing-4\)/)
  })

  it("keeps the card's gap the only space between its children, and its buttons their width", () => {
    expect(css).toMatch(/\.row-card > p,\s*\.row-card > ul\s*\{[^}]*margin:\s*0/)
    expect(rule('\\.editor-section > \\.ui-button,\\s*\\.row-card > \\.ui-button')).toMatch(/align-self:\s*flex-start/)
    expect(rule('\\.catalogue-hand-off')).not.toMatch(/margin/)
  })

  it('pads 16px, the spacing-4 step', () => {
    expect(rule('\\.row-card')).toMatch(/padding:\s*var\(--md-sys-spacing-4\)/)
  })

  it('sets the title, which a step shares, in the title-small tokens, one role below the section heading', () => {
    const title = rule('\\.row-card-title')
    for (const part of ['size', 'weight', 'line-height', 'tracking']) {
      expect(title).toMatch(new RegExp(`var\\(--md-sys-typescale-title-small-${part}\\)`))
    }
    expect(title).not.toMatch(/font-weight:\s*\d/)
  })

  it('puts the name and the row controls on one line in the header', () => {
    const header = rule('\\.row-card-header')
    expect(header).toMatch(/display:\s*flex/)
    expect(header).toMatch(/justify-content:\s*space-between/)
    expect(rule('\\.row-card-title')).toMatch(/min-width:\s*0/)
  })
})

describe('Ingredient summary chevron', () => {
  it('turns over while its summary is expanded', () => {
    expect(rule("\\.row-card-summary\\[aria-expanded='true'\\] \\.row-card-chevron")).toMatch(/transform:\s*rotate\(180deg\)/)
  })
})

describe('Ingredient quantity and unit row', () => {
  it('lays the two fields side by side, each allowed to shrink so the row cannot overflow', () => {
    expect(rule('\\.quantity-unit')).toMatch(/display:\s*flex/)
    expect(rule('\\.quantity-unit')).toMatch(/align-items:\s*flex-start/)
    expect(rule('\\.quantity-unit > \\*')).toMatch(/flex:\s*1 1 0/)
    expect(rule('\\.quantity-unit > \\*')).toMatch(/min-width:\s*0/)
  })
})

describe('step textareas in the editor', () => {
  it('grow with their text, without scrolling inside, only where the browser supports field-sizing', () => {
    expect(css).toMatch(/@supports\s*\(field-sizing:\s*content\)\s*\{\s*\.step-row textarea/)
    const area = rule('\\.step-row textarea')
    expect(area).toMatch(/field-sizing:\s*content/)
    expect(area).toMatch(/min-height:\s*3\.5rem/)
    expect(area).toMatch(/padding-block:\s*calc\(\(3\.5rem - 2px - 1lh\) \/ 2\)/)
    expect(area).toMatch(/overflow-y:\s*hidden/)
    expect(area).toMatch(/resize:\s*none/)
  })
})

describe('step cards in the editor', () => {
  it("show their number once, in the card's header, hiding the textarea's own label from sight", () => {
    const label = rule('\\.step-row \\.ui-field__label')
    expect(label).toMatch(/position:\s*absolute/)
    expect(label).toMatch(/clip-path:\s*inset\(50%\)/)
  })

  it("leave no notch in the textarea's outline for the hidden label", () => {
    const notch = rule(
      '\\.step-row \\.ui-field__control:is\\(:focus, :not\\(:placeholder-shown\\)\\) ~ \\.ui-field__outline > \\.ui-field__notch',
    )
    expect(notch).toMatch(/max-width:\s*0\.01px/)
  })
})

describe('step list in the recipe view', () => {
  it('top-aligns each number with its first line and spaces items by the step gap, with no minimum height', () => {
    const item = rule('\\.step-list > li')
    expect(item).toMatch(/display:\s*flex/)
    expect(item).toMatch(/align-items:\s*flex-start/)
    expect(item).not.toMatch(/min-height/)
    expect(rule('\\.step-list > li \\+ li')).toMatch(/margin-top:\s*var\(--md-sys-spacing-3\)/)
  })
})

describe('step text in the recipe view', () => {
  it('keeps the line breaks a step was saved with', () => {
    expect(rule('\\.step-list > li')).toMatch(/white-space:\s*pre-line/)
  })
})

// A rule whose selector list may group the class with others, as the text-action links are.
const ruleOf = (name: string) => new RegExp(`(?:^|\\})[^{}]*\\.${name}\\s*(?:,[^{}]*)?\\{[^}]*\\}`).exec(css)?.[0] ?? ''

describe.each(['catalogue-hand-off-link', 'source-link'])('the .%s text-action link', (name) => {
  // The kit half rests on the ui-button class pins in src/recipes/RecipeView.test.tsx (two) and src/editor/RecipeEditor.test.tsx; don't delete them as unrelated.
  it("sets no min-height in any rule, leaving the 48px target to the kit's .ui-button", () => {
    const overrides = (css.match(/[^{}]+\{[^}]*\}/g) ?? []).filter((block) => {
      const selector = block.slice(0, block.indexOf('{'))
      return new RegExp(`\\.${name}(?![\\w-])`).test(selector) && /min-height/.test(block)
    })
    expect(overrides).toEqual([])
  })

  it('has no underline on its link', () => {
    expect(ruleOf(name)).toMatch(/text-decoration:\s*none/)
  })
})

describe('floating button and snackbar placement', () => {
  it('declares no bottom bar and no side rail, so household-ui places them for an app without either', () => {
    const root = rule(':root')
    expect(root).toMatch(/--shell-bar-height:\s*0(rem)?\s*;/)
    expect(root).toMatch(/--shell-rail-width:\s*0(rem)?\s*;/)
  })

  it('loads the override after household-ui tokens so it wins', () => {
    const entrySource = readFileSync('src/main.tsx', 'utf8')
    const tokens = entrySource.indexOf('household-ui/ui/tokens.css')
    const screens = entrySource.indexOf('./screens.css')
    expect(tokens).toBeGreaterThanOrEqual(0)
    expect(screens).toBeGreaterThanOrEqual(0)
    expect(tokens).toBeLessThan(screens)
  })
})

describe('sign-in screen', () => {
  it('spans the window with auto inline margins', () => {
    expect(rule('main\\.screen\\.sign-in')).toMatch(/width:\s*100%/)
    expect(rule('main\\.screen\\.sign-in')).toMatch(/margin-inline:\s*auto/)
  })

  // The kit half is pinned by the ui-button class checks in src/gate/AuthGate.test.tsx; this test only checks no local min-height remains.
  it('centres its content and leaves the sign-in button\'s 48px target to the kit', () => {
    expect(rule('main\\.screen\\.sign-in')).toMatch(/align-items:\s*center/)
    expect(rule('main\\.screen\\.sign-in')).toMatch(/justify-content:\s*center/)
    expect(rule('main\\.screen\\.sign-in')).toMatch(/min-height:\s*calc\(100dvh/)
    const overrides = (css.match(/[^{}]+\{[^}]*\}/g) ?? []).filter((block) => {
      const selector = block.slice(0, block.indexOf('{'))
      return /sign-in/.test(selector) && /ui-button/.test(selector) && /min-height/.test(block)
    })
    expect(overrides).toEqual([])
  })
})

describe('room for the floating New Recipe button', () => {
  it('is reserved only below the 45rem width where the button becomes a bar action', () => {
    expect(css).toMatch(/@media not all and \(min-width: 45rem\)\s*\{\s*\.screen\s*\{[^}]*padding-bottom:\s*6rem/)
  })
})

describe('Pill', () => {
  it('takes its padding, corner radius and label-medium type role from one rule, with no copy on the flag or the Wanted tag', () => {
    const pill = rule('\\.pill')
    expect(pill).toMatch(/padding:\s*var\(--md-sys-spacing-1\) var\(--md-sys-spacing-2\)/)
    expect(pill).toMatch(/line-height:\s*var\(--md-sys-typescale-label-medium-line-height\)/)
    expect(pill).toMatch(/font-weight:\s*var\(--md-sys-typescale-label-medium-weight\)/)
    expect(pill).toMatch(/border-radius:\s*var\(--md-sys-shape-corner-extra-small\)/)
    expect(pill).toMatch(/font-size:\s*var\(--md-sys-typescale-label-medium-size\)/)
    for (const selector of ['\\.ingredient-flag', '\\.wanted-tag']) {
      expect(rulesStarting(selector)).not.toMatch(/padding:|border-radius:|font-size:|line-height:|font-weight:/)
    }
  })

  it('is worn by both the Ingredient flag and the Wanted tag', () => {
    expect(readFileSync('src/recipes/FlagPill.tsx', 'utf8')).toMatch(/class=\{`pill ingredient-flag /)
    expect(readFileSync('src/home/HomeScreen.tsx', 'utf8')).toMatch(/class="pill wanted-tag"/)
  })

  it('keeps the Wanted tag in the secondary-container tone', () => {
    expect(rule('\\.wanted-tag')).toMatch(/background:\s*var\(--md-sys-color-secondary-container\)[^}]*color:\s*var\(--md-sys-color-on-secondary-container\)/)
  })
})

describe('Home row trailing slot', () => {
  it('puts the standard spacing between the Wanted tag and the chevron', () => {
    expect(rule('\\.trailing-cluster')).toMatch(/display:\s*flex/)
    expect(rule('\\.trailing-cluster')).toMatch(/gap:\s*var\(--md-sys-spacing-2\)/)
    expect(readFileSync('src/home/HomeScreen.tsx', 'utf8')).toMatch(/class="trailing-cluster"/)
  })
})

describe('Recipe view body title', () => {
  it('matches the bar title\'s size, weight and line-height and leaves a gap before the content that follows', () => {
    const body = rule('\\.recipe-title')
    expect(body).toMatch(/font-size:\s*var\(--md-sys-typescale-title-large-size\)/)
    expect(body).toMatch(/font-weight:\s*400/)
    expect(body).toMatch(/line-height:\s*var\(--md-sys-typescale-title-large-line-height\)/)
    expect(body).toMatch(/margin:\s*0 0 var\(--md-sys-spacing-3\)/)
  })
})

describe('Recipe view app bar title', () => {
  const title = rule('& \\.shell-top-bar__title')
  const slots = rule('& \\.shell-top-bar__navigation,\\s*& \\.shell-top-bar__actions')

  it('clamps the title to two lines with an ellipsis', () => {
    expect(title).toMatch(/-webkit-line-clamp:\s*2/)
    expect(title).toMatch(/display:\s*-webkit-box/)
    expect(title).toMatch(/-webkit-box-orient:\s*vertical/)
    expect(title).toMatch(/overflow:\s*hidden/)
  })

  it('keeps spacing-2 above the first title line', () => {
    expect(title).toMatch(/margin-block:\s*var\(--md-sys-spacing-2\)/)
  })

  it('keeps Back and Edit centred on the top 64dp row of a taller bar', () => {
    expect(slots).toMatch(/align-self:\s*flex-start/)
    expect(slots).toMatch(/min-height:\s*4rem/)
  })

  it('is scoped to the Recipe view, the one screen that carries the recipe-view class', () => {
    expect(css).toMatch(/\.shell-top-bar:has\(\+ \.recipe-view\)\s*\{/)
    const carriers = readdirSync('src', { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx$/.test(file) && !/\.test\.tsx$/.test(file))
      .filter((file) => readFileSync(`src/${file}`, 'utf8').includes('recipe-view'))
    expect(carriers).toEqual([join('recipes', 'RecipeView.tsx')])
  })
})

describe('stacked alert banners', () => {
  const rule = /((?:\.[\w-]+(?: [+>] \.[\w-]+)*,\s*)*\.ui-alert-banner \+ \.ui-alert-banner(?:,\s*[^{}]+?)?)\s*\{([^}]*)\}/.exec(css)
  const selectors = (rule?.[1] ?? '').split(',').map((selector) => selector.trim())

  it('stand one 8dp spacing step apart, whichever of the stacking selectors matches', () => {
    expect(rule?.[2]).toMatch(/margin-top:\s*var\(--md-sys-spacing-2\)/)
    expect(selectors).toEqual([
      '.ui-alert-banner + .ui-alert-banner',
      '.ui-alert-banner + .held-save > .ui-alert-banner',
      '.held-save + .held-save > .ui-alert-banner',
    ])
  })

  it('gives the held-save wrapper no box of its own', () => {
    expect(/\.held-save\s*\{[^}]*display:\s*contents/.test(css)).toBe(true)
  })
})

describe('Recipe view section spacing', () => {
  it('stands each section heading 8px above its content, with no browser margin on the list or paragraph under it', () => {
    const section = rule('\\.recipe-view > section')
    expect(section).toMatch(/display:\s*flex/)
    expect(section).toMatch(/flex-direction:\s*column/)
    expect(section).toMatch(/gap:\s*var\(--md-sys-spacing-2\)/)
    expect(rule('\\.recipe-view > section > :is\\(ul, p\\)')).toMatch(/margin:\s*0/)
  })

  it('stands the sections 24px apart', () => {
    expect(rule('\\.recipe-view > section \\+ section')).toMatch(/margin-top:\s*var\(--md-sys-spacing-2\)/)
    expect(rule('\\.recipe-view')).not.toMatch(/gap:/)
  })
})

describe('floating button on desktop', () => {
  it('puts household-ui\'s shell-content-start on the app root', () => {
    expect(readFileSync('index.html', 'utf8')).toMatch(/<div id="app" class="shell-content-start">/)
  })
})

describe('loading screen', () => {
  it('spans the window with auto inline margins, declared after the 600px .screen rule so that rule cannot override them', () => {
    expect(rule('\\.screen--loading')).toMatch(/width:\s*100%/)
    expect(rule('\\.screen--loading')).toMatch(/margin-inline:\s*auto/)
    expect(css.indexOf('.screen--loading {')).toBeGreaterThan(css.indexOf('@media (min-width: 600px)'))
  })

  it('centres its content in the viewport less the TopAppBar, from the kit\'s height token', () => {
    expect(rule('\\.screen--loading')).toMatch(/align-content:\s*center/)
    expect(rule('\\.screen--loading')).toMatch(/min-height:\s*calc\(100dvh - var\(--shell-top-bar-height\)\)/)
  })

  it('sits where the sign-in content does, with no room kept for the New Recipe button', () => {
    expect(rule('\\.screen--loading')).toMatch(/padding-bottom:\s*var\(--md-sys-spacing-4\)/)
  })
})

describe('an Ingredient state action in the trailing cluster', () => {
  it('is at least 48px tall', () => {
    expect(rule('\\.trailing-cluster > button\\.ui-button')).toMatch(/min-height:\s*48px/)
  })
})

describe('the Recipe view\'s Ingredient rows at phone width', () => {
  it('wraps the trailing cluster within a capped slot, so the name keeps room', () => {
    expect(rule('\\.recipe-view \\.ui-list-row__trailing')).toMatch(/flex:\s*0 1 auto/)
    expect(rule('\\.recipe-view \\.ui-list-row__trailing')).toMatch(/max-width:\s*60%/)
    expect(rule('\\.recipe-view \\.trailing-cluster')).toMatch(/flex-wrap:\s*wrap/)
  })
})
