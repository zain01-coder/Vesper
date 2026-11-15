import { useCallback, useEffect, useState } from 'react'

const LOADING = { status: 'loading', data: null, error: null }

/**
 * Runs an API loader and tracks loading, success and error.
 * `loader` receives an AbortSignal and must be a stable reference
 * (a module-level function from src/api).
 */
export function useQuery(loader) {
  const [state, setState] = useState(LOADING)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    loader(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: 'success', data, error: null })
      },
      (error) => {
        if (!controller.signal.aborted) setState({ status: 'error', data: null, error })
      },
    )
    return () => controller.abort()
  }, [loader, attempt])

  const retry = useCallback(() => {
    setState(LOADING)
    setAttempt((value) => value + 1)
  }, [])

  return { ...state, retry }
}
