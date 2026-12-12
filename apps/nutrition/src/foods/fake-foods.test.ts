import { describe, expect, it } from 'vitest'
import { core } from 'data-platform'
import { fakeFoods } from './fake-foods.ts'
import { foodsContract } from './foods.contract.ts'

foodsContract('fakeFoods', async () => fakeFoods())

describe('fakeFoods watchItems', () => {
  it('lists the Items added, by name, and tells a watcher about each', () => {
    const foods = fakeFoods()
    const seen: string[][] = []
    const stop = foods.watchItems((items) => seen.push(items.map((item) => item.name)))
    foods.addItem('Rice')
    foods.addItem('Beans')
    stop()
    foods.addItem('Lentils')
    expect(seen).toEqual([[], ['Rice'], ['Beans', 'Rice']])
  })

  it('lists an Item\'s barcodes in the order given, and none for an Item without any', () => {
    const foods = fakeFoods()
    const first = core.barcode('7290000000002')
    const second = core.barcode('7290000000001')
    foods.addItem('Drink', [first, second])
    foods.addItem('Rice', [])
    let seen: readonly unknown[] = []
    foods.watchItems((items) => (seen = items))()
    expect(seen).toEqual([{ id: 'item-1', name: 'Drink', barcodes: [first, second] }, { id: 'item-2', name: 'Rice' }])
  })
})
