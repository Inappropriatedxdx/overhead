const FILLER = new Set('a an the is are do does did i my me you your it to of in on for and or can how what why which when should with this that il lo la le gli un una di da in con per e o che come cosa cos mi mio mia ti si sono ho e ce c l perche dove da dal dalla al alla allo dei del della delle degli su sul sulla sui non no fa fai fare quando mentre dopo piu meno tutto tutti ogni troppo se where from does not when while after more less every all too if be up'.split(' '))
export const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

export const alike = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 5 && a.slice(0, Math.max(5, Math.min(a.length, b.length) - 2)) === b.slice(0, Math.max(5, Math.min(a.length, b.length) - 2)))

export const useful = (text: string) => plain(text).split(' ').filter((w) => w && !FILLER.has(w))
