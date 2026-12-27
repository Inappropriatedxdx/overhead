import { IT } from './it.ts'

export type Language = 'en' | 'it'
const BOOKS: Record<Language, Record<string, string>> = { en: {}, it: IT }
let language: Language = 'en'
export const setLanguage = (l: Language) => { language = l; if (typeof document !== 'undefined') document.documentElement.lang = l }
export const spoken = () => language

const patterns = new Map<Language, [RegExp, string][]>()
function patternsOf(l: Language) {
  let found = patterns.get(l)
  if (!found) {
    found = Object.entries(BOOKS[l]).filter(([k]) => k.includes('{0}')).map(([k, v]) =>
      [new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.+?)')}$`), v] as [RegExp, string])
    patterns.set(l, found)
  }
  return found
}

export const fill = (text: string, values: readonly unknown[]) => text.replace(/\{(\d)\}/g, (_, i: string) => String(values[Number(i)]))

export function t(english: string, ...values: (string | number)[]): string {
  const book = BOOKS[language]
  if (english in book) return fill(book[english], values)
  if (!values.length && language !== 'en') {
    for (const [pattern, to] of patternsOf(language)) {
      const m = pattern.exec(english)
      if (m) return fill(to, m.slice(1))
    }
  }
  return fill(english, values)
}
export const number = (v: number, digits = 0) => v.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits })
