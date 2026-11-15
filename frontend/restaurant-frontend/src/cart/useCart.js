import { useSyncExternalStore } from 'react'

import { cart } from './cartStore.js'

/** The cart's contents plus its actions. `count` is a number of dishes, never money. */
export function useCart() {
  const { lines, orderType } = useSyncExternalStore(cart.subscribe, cart.getState)
  return {
    lines,
    orderType,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    quantityOf: (id) => lines.find((line) => line.id === id)?.quantity ?? 0,
    add: cart.add,
    setQuantity: cart.setQuantity,
    setNote: cart.setNote,
    remove: cart.remove,
    setOrderType: cart.setOrderType,
    clear: cart.clear,
  }
}
