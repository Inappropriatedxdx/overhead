import { useSyncExternalStore } from 'react'
import { api, type Snapshot } from './api'

const LENGTH = 60
let snap: Snapshot | null = null
let history: number[] = []
const listeners = new Set<() => void>()
let stop: (() => void) | null = null

function subscribe(f: () => void) {
  listeners.add(f)
  stop ??= api.onSnapshot((s) => {
    snap = s
    history = [...history, s.overhead].slice(-LENGTH)
    listeners.forEach((l) => l())
  })
  return () => { listeners.delete(f) }
}

export const useSnapshot = () => useSyncExternalStore(subscribe, () => snap)
export const useHistory = () => useSyncExternalStore(subscribe, () => history)
export const useRunning = () => useSyncExternalStore(subscribe, () => snap?.running.join() ?? '')
