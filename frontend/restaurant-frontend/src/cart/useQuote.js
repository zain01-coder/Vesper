import { useEffect, useMemo, useState } from 'react'

import { fetchQuote } from '../api/orders.js'

const DEBOUNCE_MS = 250

/**
 * Asks the server to price the cart. This is the only source of totals in the UI.
 *
 * Re-quotes (debounced) whenever the items, quantities, order type or address
 * change. Notes do not affect the price, so typing one does not re-quote.
 * While a newer quote is on its way the previous one stays on screen and
 * `stale` is true, so numbers never flicker to empty.
 *
 * `status` is 'idle' (empty cart) | 'loading' | 'success' | 'error'.
 */
export function useQuote({ lines, orderType, address = null }) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ key: null, data: null, error: null })

  // A string that changes only when something that affects the price changes.
  const key = useMemo(
    () =>
      lines.length === 0
        ? null
        : JSON.stringify({
            items: lines.map((line) => ({ menu_item: line.id, quantity: line.quantity })),
            order_type: orderType,
            ...(address ? { address } : {}),
          }),
    [lines, orderType, address],
  )

  useEffect(() => {
    if (key === null) return undefined
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetchQuote(JSON.parse(key), controller.signal).then(
        (data) => setResult({ key, data, error: null }),
        (error) => {
          if (!controller.signal.aborted) setResult({ key, data: null, error })
        },
      )
    }, DEBOUNCE_MS)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [key, attempt])

  const retry = () => {
    setResult({ key: null, data: null, error: null })
    setAttempt((value) => value + 1)
  }

  if (key === null) return { status: 'idle', quote: null, error: null, stale: false, retry }
  const current = result.key === key
  if (current && result.error) return { status: 'error', quote: null, error: result.error, stale: false, retry }
  if (result.data) return { status: 'success', quote: result.data, error: null, stale: !current, retry }
  return { status: 'loading', quote: null, error: null, stale: false, retry }
}
