import { useCallback, useEffect, useRef, useState } from 'react'

import { fetchOrder } from '../api/orders.js'

export const POLL_INTERVAL_MS = 5000

const LOADING = { status: 'loading', order: null, error: null, pollFailed: false }

// The order is gone, or is not ours: asking again will not change that.
const GIVE_UP_STATUSES = new Set([401, 403, 404])

/**
 * Loads one order and keeps it fresh by polling (no WebSockets).
 *
 * - Polls every POLL_INTERVAL_MS while the server says the order is active.
 * - Stops for good once the order reaches a final status.
 * - Pauses while the tab is hidden and checks again the moment it is shown.
 * - A failed poll keeps the last good order on screen and sets `pollFailed`;
 *   the next poll clears it.
 *
 * Mount it with key={id} so a different order starts from a clean state.
 */
export function useOrderTracking(id) {
  const [state, setState] = useState(LOADING)
  const [attempt, setAttempt] = useState(0)
  // Whether an order is on screen. Outlives a restart of the polling loop.
  const loadedRef = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    let timer = null
    let inFlight = false
    let finished = false

    async function check({ force = false } = {}) {
      timer = null
      if (inFlight || finished || (document.hidden && !force)) return
      inFlight = true
      try {
        const order = await fetchOrder(id, controller.signal)
        setState({ status: 'success', order, error: null, pollFailed: false })
        loadedRef.current = true
        finished = !order.is_active
      } catch (error) {
        if (controller.signal.aborted) return
        setState((previous) =>
          previous.order
            ? { ...previous, pollFailed: true }
            : { status: 'error', order: null, error, pollFailed: false },
        )
        // The first load failing shows the error state, which has its own retry.
        finished = !loadedRef.current || GIVE_UP_STATUSES.has(error.status)
      } finally {
        inFlight = false
      }
      if (!finished && !document.hidden && !controller.signal.aborted) {
        timer = window.setTimeout(check, POLL_INTERVAL_MS)
      }
    }

    function onVisibilityChange() {
      if (document.hidden) {
        window.clearTimeout(timer)
        timer = null
      } else if (timer === null) {
        check()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    check({ force: true })
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [id, attempt])

  const retry = useCallback(() => {
    loadedRef.current = false
    setState(LOADING)
    setAttempt((value) => value + 1)
  }, [])

  /**
   * Puts an order the server just returned (for example from cancel) on screen
   * at once. The running loop confirms it on its next check and stops if final.
   */
  const replace = useCallback((order) => {
    setState({ status: 'success', order, error: null, pollFailed: false })
  }, [])

  /** Checks again right now, keeping the current order on screen meanwhile. */
  const refresh = useCallback(() => setAttempt((value) => value + 1), [])

  return { ...state, retry, refresh, replace }
}
