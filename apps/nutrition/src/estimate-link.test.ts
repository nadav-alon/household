import { describe, expect, it } from 'vitest'
import { parseEstimateLink } from './estimate-link.ts'

describe('parseEstimateLink', () => {
  it('reads a full link', () => {
    expect(
      parseEstimateLink('name=Shawarma%20plate&place=Hummus%20Bar&kcal=820&protein=41&carbs=70.5&fat=38&servings=1.5&est=1'),
    ).toEqual({
      name: 'Shawarma plate',
      place: 'Hummus Bar',
      kcal: '820',
      proteinG: '41',
      carbsG: '70.5',
      fatG: '38',
      servings: '1.5',
      estimated: true,
    })
  })

  it('leaves what a partial link omits empty, with servings 1 and not Estimated', () => {
    expect(parseEstimateLink('name=Soup&kcal=200')).toEqual({
      name: 'Soup',
      place: '',
      kcal: '200',
      proteinG: '',
      carbsG: '',
      fatG: '',
      servings: '1',
      estimated: false,
    })
  })

  it('leaves non-numeric, negative and blank values empty, and servings at 1', () => {
    expect(parseEstimateLink('name=%20&kcal=abc&protein=-3&carbs=&fat=Infinity&servings=-2&est=yes')).toEqual({
      name: '',
      place: '',
      kcal: '',
      proteinG: '',
      carbsG: '',
      fatG: '',
      servings: '1',
      estimated: false,
      unreadable: ['kcal', 'proteinG', 'fatG'],
    })
  })

  it('is undefined when the query carries none of the parameters', () => {
    expect(parseEstimateLink('')).toBeUndefined()
    expect(parseEstimateLink('foo=bar')).toBeUndefined()
  })

  it('reads a drink, with the macros it omits at 0', () => {
    expect(parseEstimateLink('name=Fries&kcal=300&drink=Coke&drinkMl=330&drinkKcal=139&drinkCarbs=35')?.drink).toEqual({
      name: 'Coke',
      ml: '330',
      kcal: '139',
      proteinG: '0',
      carbsG: '35',
      fatG: '0',
    })
  })

  it('reads a blank drink macro as 0, and lists an invalid one as unreadable rather than 0', () => {
    expect(parseEstimateLink('name=Fries&drink=Coke&drinkMl=330&drinkKcal=140kcal&drinkProtein=&drinkCarbs=-3&drinkFat=139,5')?.drink).toEqual({
      name: 'Coke',
      ml: '330',
      kcal: '',
      proteinG: '0',
      carbsG: '',
      fatG: '',
      unreadable: ['kcal', 'carbsG', 'fatG'],
    })
  })

  it('keeps the food when the drink’s volume is missing or invalid, leaving it empty', () => {
    expect(parseEstimateLink('name=Fries&kcal=300&drink=Coke')).toMatchObject({ name: 'Fries', kcal: '300', drink: { name: 'Coke', ml: '' } })
    expect(parseEstimateLink('name=Fries&drink=Coke&drinkMl=0')?.drink?.ml).toBe('')
    expect(parseEstimateLink('name=Fries&drink=Coke&drinkMl=abc')?.drink?.ml).toBe('')
  })

  it('has no drink when the link names none', () => {
    expect(parseEstimateLink('name=Fries&kcal=300')).not.toHaveProperty('drink')
  })
})
