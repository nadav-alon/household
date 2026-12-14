import { collection, onSnapshot, type Firestore } from 'firebase/firestore'
import { nutrition } from 'data-platform'
import type { FoodsPort, WatchedFood } from './foods-port.ts'

const { FOODS_COLLECTION, foodSchema } = nutrition

export function firestoreFoodsPort(db: Firestore): FoodsPort {
  return {
    watchFoods(onFoods, onError) {
      return onSnapshot(
        collection(db, FOODS_COLLECTION),
        (snapshot) => {
          const foods: WatchedFood[] = []
          for (const doc of snapshot.docs) {
            const parsed = foodSchema.safeParse(doc.data())
            if (!parsed.success) {
              console.warn(`Skipping invalid Food ${doc.id}`)
              continue
            }
            if (parsed.data.deletedAt !== undefined || parsed.data.itemId === undefined) continue
            foods.push({ itemId: parsed.data.itemId, food: parsed.data })
          }
          onFoods(foods)
        },
        onError,
      )
    },
  }
}
