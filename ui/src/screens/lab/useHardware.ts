import { useEffect, useState } from 'react'
import { api, type Hardware } from '../../lib/api'

let last: Hardware | null = null

export function useHardware(say: (e: unknown) => void) {
  const [hardware, set] = useState(last)
  useEffect(() => {
    let live = true
    let timer = 0
    const read = async () => {
      try {
        last = await api.hardware()
        if (live) set(last)
      } catch (e) { if (live) say(e); return }
      if (live) timer = window.setTimeout(read, 1000)
    }
    void read()
    return () => { live = false; clearTimeout(timer) }
  }, [say])
  return hardware
}
