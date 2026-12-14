import type { FoodsPort, WatchedFood } from './foods-port.ts'

/** An in-memory `FoodsPort` for tests. */
export function fakeFoodsPort(foods: readonly WatchedFood[]): FoodsPort {
  return {
    watchFoods(onFoods) {
      onFoods(foods)
      return () => {}
    },
  }
}
