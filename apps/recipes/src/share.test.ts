import { describe, expect, it } from 'vitest'
import { readShare, stubRecipe } from './share.ts'

const stub = (query: string) => stubRecipe(readShare(query)!)

describe('readShare', () => {
  it('is null when the query carries no share parameter', () => {
    expect(readShare('')).toBeNull()
    expect(readShare('?itemId=x')).toBeNull()
  })

  it('reads the title, text and url, treating blank ones as absent', () => {
    expect(readShare('?title=Soup&text=%20&url=https%3A%2F%2Fa.example%2Fx')).toEqual({ title: 'Soup', text: null, url: 'https://a.example/x' })
  })
})

describe('sharedUrl', () => {
  it('drops punctuation that trails a link in the text', () => {
    expect(stub('?text=' + encodeURIComponent('see https://x.example/pie.'))!.sourceUrl).toBe('https://x.example/pie')
    expect(stub('?text=' + encodeURIComponent('(https://x.example/pie)'))!.sourceUrl).toBe('https://x.example/pie')
  })
})

describe('stubRecipe', () => {
  it('saves a Wanted Recipe with no Ingredients or Steps, the text as notes and the url as source', () => {
    expect(stub('?title=Soup&text=Nice%20soup&url=https%3A%2F%2Fa.example%2Fsoup')).toEqual({
      title: 'Soup',
      ingredients: [],
      prepSteps: [],
      steps: [],
      wanted: true,
      notes: 'Nice soup',
      sourceUrl: 'https://a.example/soup',
    })
  })

  it('titles it by the url host when there is no title', () => {
    expect(stub('?url=https%3A%2F%2Fa.example%2Fsoup&text=Nice')!.title).toBe('a.example')
  })

  it('takes the first link in the text as the source, and its host as the title, when no url was shared', () => {
    const recipe = stub('?text=' + encodeURIComponent('Try this https://b.example/pie?x=1 and https://c.example'))!
    expect(recipe.sourceUrl).toBe('https://b.example/pie?x=1')
    expect(recipe.title).toBe('b.example')
  })

  it('titles it by the first line of the text when there is no title or link', () => {
    const recipe = stub('?text=' + encodeURIComponent('\nGran’s stew\nSimmer long'))!
    expect(recipe.title).toBe('Gran’s stew')
    expect(recipe.sourceUrl).toBeUndefined()
    expect(recipe.notes).toBe('\nGran’s stew\nSimmer long'.trim())
  })

  it('is null when nothing can name it', () => {
    expect(stub('?title=&text=')).toBeNull()
  })
})
