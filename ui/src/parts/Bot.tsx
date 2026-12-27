import { advanceEngine, createAvatarEngine, engineAtRest, engineFrame, pokeEngine, renderCharacterFrame, setEngineCompact, setEngineState, type AvatarEngine } from '@bible-strong/avatar-core'
import { useEffect, useId, useRef, type RefObject } from 'react'
import { buddy, gentle, LOOKS, MOODS, type Mood, type Skin } from '../lib/character'
import { still } from '../lib/motion'

type P = {
  state?: Mood
  size: number
  skin?: Skin
  worn?: boolean
  follow?: boolean
  rest?: number
  morph?: string
}
const PIECES = [0, 1, 2, 3, 4]
const LONGEST = 1 / 24

class Puppet {
  private engine: AvatarEngine
  private look: [number, number] = [0, 0]
  private turn: [number, number, number] | null = null
  private pointer: [number, number] | null = null
  private on: number
  private speed = 0
  private before: number | null = null
  private changed = 0
  private frame = 0

  constructor(private svg: SVGSVGElement, private skin: Skin, private mood: Mood, private worn: number, private rest: number, small: boolean) {
    this.engine = createAvatarEngine({ seed: 3, compact: small, states: MOODS })
    setEngineCompact(this.engine, small)
    setEngineState(this.engine, mood)
    this.on = worn
  }
  set(mood: Mood, worn: number, rest: number) {
    if (mood !== this.mood) {
      this.mood = mood
      setEngineState(this.engine, mood)
      if (mood === 'happy') pokeEngine(this.engine, 'bounce')
    }
    this.worn = worn
    this.rest = rest
    this.wake()
  }
  poke() { pokeEngine(this.engine, 'bounce'); this.wake() }
  point(at: [number, number] | null) { this.pointer = at; this.wake() }
  wake() {
    this.changed = performance.now()
    if (still()) { this.settle(); return }
    if (!this.frame) { this.before = null; this.frame = requestAnimationFrame(this.step) }
  }
  sleep() { cancelAnimationFrame(this.frame); this.frame = 0 }

  private settle() {
    for (let i = 0; i < 20; i += 1) advanceEngine(this.engine, 0.1)
    this.on = this.worn
    this.draw()
  }
  private step = (now: number) => {
    const by = this.before === null ? 0 : Math.min(LONGEST, (now - this.before) / 1000)
    this.before = now
    advanceEngine(this.engine, by)
    this.speed += ((this.worn - this.on) * 210 - this.speed * 21) * by
    this.on += this.speed * by
    const target = LOOKS[this.mood] ?? this.pointer ?? [0, 0]
    const pull = 1 - Math.exp(-7 * by)
    this.look = [this.look[0] + (target[0] - this.look[0]) * pull, this.look[1] + (target[1] - this.look[1]) * pull]
    const straight = this.draw(1 - Math.exp(-16 * by))
    const calm = Math.abs(this.speed) < 0.01 && Math.abs(target[0] - this.look[0]) + Math.abs(target[1] - this.look[1]) < 0.02
    this.frame = straight && calm && engineAtRest(this.engine) && now - this.changed > this.rest ? 0 : requestAnimationFrame(this.step)
  }
  private draw(share = 1) {
    const asked = gentle(engineFrame(this.engine), this.look, this.on)
    const last = this.turn ?? asked.rotation
    this.turn = [0, 1, 2].map((i) => last[i] + (asked.rotation[i] - last[i]) * share) as [number, number, number]
    const frame = { ...asked, rotation: this.turn }
    const { geometry: g, colors, bodyColors, transform } = renderCharacterFrame(buddy(this.skin, this.on), frame)
    const put = (part: string, name: string, value: string) => this.svg.querySelector(`[data-part="${part}"]`)?.setAttribute(name, value)
    put('body', 'transform', `matrix(${transform.join(' ')})`)
    put('head', 'd', g.headPath); put('head', 'fill', colors.body); put('head-clip', 'd', g.headPath)
    put('face', 'fill', colors.eyes)
    put('left', 'd', g.leftVisible ? g.leftPath : ''); put('right', 'd', g.rightVisible ? g.rightPath : '')
    for (const i of PIECES) {
      put(`back-${i}`, 'd', g.backPaths[i] ?? ''); put(`back-${i}`, 'fill', bodyColors.back[i] ?? 'none')
      put(`front-${i}`, 'd', g.frontPaths[i] ?? ''); put(`front-${i}`, 'fill', bodyColors.front[i] ?? 'none')
      const clip = g.frontClipPaths[i] ?? ''
      put(`clip-${i}`, 'd', clip)
      const front = this.svg.querySelector<SVGPathElement>(`[data-part="front-${i}"]`)
      if (clip) front?.setAttribute('clip-path', front.dataset.clip!)
      else front?.removeAttribute('clip-path')
    }
    return frame.lids < 0.05 && Math.abs(frame.rotation[1]) + Math.abs(frame.rotation[2]) < 6
  }
}

function usePointer(puppet: RefObject<Puppet | null>, svg: RefObject<SVGSVGElement | null>, follow: boolean) {
  useEffect(() => {
    if (!follow) return
    const near = (v: number) => Math.max(-1, Math.min(1, v))
    const move = (e: PointerEvent) => {
      const box = svg.current?.getBoundingClientRect()
      if (box?.width) puppet.current?.point([near((e.clientX - box.left - box.width / 2) / 260), near((box.top + box.height / 2 - e.clientY) / 260)])
    }
    const leave = () => puppet.current?.point(null)
    addEventListener('pointermove', move)
    document.addEventListener('pointerleave', leave)
    return () => { removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave) }
  }, [puppet, svg, follow])
}

export function Bot({ state = 'idle', size, skin = 'main', worn = true, follow = false, rest = 9000, morph }: P) {
  const id = useId().replace(/:/g, '')
  const svg = useRef<SVGSVGElement>(null)
  const puppet = useRef<Puppet | null>(null)
  useEffect(() => {
    const made = new Puppet(svg.current!, skin, state, worn ? 1 : 0, rest, size < 48)
    puppet.current = made
    made.wake()
    const watch = new IntersectionObserver(([seen]) => (seen.isIntersecting ? made.wake() : made.sleep()))
    watch.observe(svg.current!)
    return () => { watch.disconnect(); made.sleep(); puppet.current = null }
  }, [skin])
  useEffect(() => { puppet.current?.set(state, worn ? 1 : 0, rest) }, [state, worn, rest])
  usePointer(puppet, svg, follow)
  return (
    <span className="bot" data-morph={morph} aria-hidden="true" onClick={() => puppet.current?.poke()} style={{ width: size, height: size }}>
      <svg ref={svg} viewBox="-150 -150 300 300" width={size} height={size}>
        <defs>
          <clipPath id={`${id}h`}><path data-part="head-clip" /></clipPath>
          {PIECES.map((i) => <clipPath key={i} id={`${id}c${i}`}><path data-part={`clip-${i}`} /></clipPath>)}
        </defs>
        <g data-part="body">
          {PIECES.map((i) => <path key={i} data-part={`back-${i}`} />)}
          <path data-part="head" />
          <g data-part="face" clipPath={`url(#${id}h)`}><path data-part="left" /><path data-part="right" /></g>
          {PIECES.map((i) => <path key={i} data-part={`front-${i}`} data-clip={`url(#${id}c${i})`} />)}
        </g>
      </svg>
    </span>
  )
}
