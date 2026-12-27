import { useCallback, useEffect, useState } from 'react'

const kept = new Map<string, unknown>()

export function useCached<T>(key: string, load: () => Promise<T>, onError: (e: unknown) => void) {
  const [value, setValue] = useState<T | undefined>(kept.get(key) as T | undefined)
  const put = useCallback((v: T) => { kept.set(key, v); setValue(v) }, [key])
  const refresh = useCallback(() => load().then(put).catch(onError), [key])
  useEffect(() => { void refresh() }, [refresh])
  return [value, put, refresh] as const
}
