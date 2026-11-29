import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/lib/api'

interface FetchState<T> {
  data: T | null
  error: string | null
  errorStatus: number | null
  loading: boolean
}

/**
 * Small data hook. Keeps the previous data on screen while refetching so filters
 * feel instant, and aborts stale requests.
 */
export function useFetch<T>(fetcher: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[]) {
  const [state, setState] = useState<FetchState<T>>({ data: null, error: null, errorStatus: null, loading: true })
  const [tick, setTick] = useState(0)
  const fetcherRef = useRef(fetcher)

  // Declared before the fetch effect so it always sees the latest fetcher.
  useEffect(() => {
    fetcherRef.current = fetcher
  })

  useEffect(() => {
    const controller = new AbortController()
    setState((s) => ({ ...s, loading: true, error: null, errorStatus: null }))
    fetcherRef
      .current(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, error: null, errorStatus: null, loading: false })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return
        const message = err instanceof Error ? err.message : 'Something went wrong'
        const status = err instanceof ApiError ? err.status : null
        setState((s) => ({ ...s, loading: false, error: message, errorStatus: status }))
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  const mutate = useCallback((updater: (current: T | null) => T | null) => {
    setState((s) => ({ ...s, data: updater(s.data) }))
  }, [])

  return { ...state, reload, mutate }
}
