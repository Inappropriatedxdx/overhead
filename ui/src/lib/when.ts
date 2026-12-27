import type { Copy } from './api'
import { spoken, t } from './language'

export function when(at: number) {
  const d = new Date(at * 1000)
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000)
  const time = d.toLocaleTimeString(spoken(), { hour: '2-digit', minute: '2-digit' })
  return days === 0 ? t('today, {0}', time) : days === 1 ? t('yesterday, {0}', time) : d.toLocaleDateString(spoken(), { day: 'numeric', month: 'long' })
}
export const inside = (c: Copy) => t(`${c.games} ${c.games === 1 ? 'game' : 'games'} and ${c.benchmarks} ${c.benchmarks === 1 ? 'benchmark' : 'benchmarks'}`)
export const fileName = () => `Overhead ${new Date().toLocaleDateString('sv')}.json`
