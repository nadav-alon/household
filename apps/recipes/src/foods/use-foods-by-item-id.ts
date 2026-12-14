import { useEffect, useState } from 'preact/hooks'
import type { FoodsByItemId } from '../recipes/recipe-nutrition.ts'
import type { FoodsPort } from './foods-port.ts'

const NO_FOODS: FoodsByItemId = new Map()

/**
 * The live Foods by the Item each is made from, `null` until they have arrived; with no port there are none.
 * A changed `attempt` drops them and watches again.
 */
export function useFoodsByItemId(foodsPort: FoodsPort | undefined, onError: () => void, attempt: number): FoodsByItemId | null {
  const [foods, setFoods] = useState<FoodsByItemId | null>(null)
  useEffect(() => {
    setFoods(null)
    if (foodsPort === undefined) return
    return foodsPort.watchFoods((watched) => setFoods(new Map(watched.map((w) => [w.itemId, w.food]))), onError)
  }, [foodsPort, attempt])
  return foodsPort === undefined ? NO_FOODS : foods
}
