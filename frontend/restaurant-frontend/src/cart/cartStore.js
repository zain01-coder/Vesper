/*
 * The cart. It stores ONLY what the customer chose: item ids, quantities,
 * per-item notes and the order type. It holds no names, no prices and no
 * totals, and it never does money arithmetic. Everything shown with a price
 * comes from the API (menu data and the quote endpoint).
 *
 * Persisted in localStorage so the cart survives a reload. Nothing here is
 * trusted by the server: it re-reads the menu and recomputes every order.
 */

const STORAGE_KEY = 'vesper:cart'

// Mirrors the server's limits so the steppers stop where the API would refuse.
export const MIN_QUANTITY = 1
export const MAX_QUANTITY = 20
export const MAX_NOTE_LENGTH = 200

export const ORDER_TYPES = ['delivery', 'takeaway', 'dine_in']

const EMPTY = { lines: [], orderType: 'delivery' }

const clamp = (quantity) => Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.trunc(quantity)))

/** Accepts only well-formed data, so a corrupted or tampered entry cannot break the app. */
function sanitise(raw) {
  if (!raw || !Array.isArray(raw.lines)) return EMPTY
  const seen = new Set()
  const lines = []
  for (const line of raw.lines) {
    if (!Number.isInteger(line?.id) || line.id < 1 || seen.has(line.id)) continue
    if (!Number.isFinite(line.quantity)) continue
    seen.add(line.id)
    lines.push({
      id: line.id,
      quantity: clamp(line.quantity),
      note: typeof line.note === 'string' ? line.note.slice(0, MAX_NOTE_LENGTH) : '',
    })
  }
  return { lines, orderType: ORDER_TYPES.includes(raw.orderType) ? raw.orderType : EMPTY.orderType }
}

function read() {
  try {
    return sanitise(JSON.parse(window.localStorage.getItem(STORAGE_KEY)))
  } catch {
    return EMPTY
  }
}

let state = read()
const listeners = new Set()

function setState(next) {
  state = next
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage is blocked or full: the cart lasts until this tab reloads.
  }
  listeners.forEach((listener) => listener())
}

const updateLine = (id, change) =>
  setState({
    ...state,
    lines: state.lines.map((line) => (line.id === id ? { ...line, ...change(line) } : line)),
  })

export const cart = {
  getState: () => state,
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  /** Adds one of an item, or one more if it is already in the cart. */
  add(id) {
    if (state.lines.some((line) => line.id === id)) {
      updateLine(id, (line) => ({ quantity: clamp(line.quantity + 1) }))
    } else {
      setState({ ...state, lines: [...state.lines, { id, quantity: MIN_QUANTITY, note: '' }] })
    }
  },
  setQuantity: (id, quantity) => updateLine(id, () => ({ quantity: clamp(quantity) })),
  setNote: (id, note) => updateLine(id, () => ({ note: note.slice(0, MAX_NOTE_LENGTH) })),
  remove: (id) => setState({ ...state, lines: state.lines.filter((line) => line.id !== id) }),
  setOrderType(orderType) {
    if (ORDER_TYPES.includes(orderType)) setState({ ...state, orderType })
  },
  clear: () => setState({ ...state, lines: [] }),
}

// Keep several tabs showing the same cart.
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY) return
  state = read()
  listeners.forEach((listener) => listener())
})
