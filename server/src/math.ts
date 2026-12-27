export function at(sorted: number[], share: number) {
  const place = (sorted.length - 1) * share
  const low = Math.floor(place)
  return sorted[low] + ((sorted[low + 1] ?? sorted[low]) - sorted[low]) * (place - low)
}
const sort = (v: number[]) => [...v].sort((a, b) => a - b)
const tidy = (v: number) => Math.round(v * 10) / 10

export const spread = (values: number[]) => { const v = sort(values); return { low: tidy(at(v, 0.25)), middle: tidy(at(v, 0.5)), high: tidy(at(v, 0.75)) } }
export const range = (values: number[]) => { const v = sort(values); return { low: Math.round(at(v, 0.15)), typical: Math.round(at(v, 0.5)), high: Math.round(at(v, 0.85)) } }
