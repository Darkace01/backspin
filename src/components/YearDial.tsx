import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { YEARS } from '../../shared/seasons'

export interface DialHandle {
  goTo(year: number): void
}

const ITEM = 64
const SETTLE_MS = 320

export function YearDial({
  ref,
  initial,
  year,
  totals,
  totalLabel,
  onSpin,
  onSettle,
}: {
  ref: Ref<DialHandle>
  initial: number
  year: number
  totals: Map<number, number>
  totalLabel: string
  onSpin: (year: number) => void
  onSettle: (year: number) => void
}) {
  const strip = useRef<HTMLDivElement>(null)
  const settle = useRef<number | undefined>(undefined)
  const current = useRef(initial)
  const callbacks = useRef({ onSpin, onSettle })
  callbacks.current = { onSpin, onSettle }
  const max = Math.max(1, ...totals.values())

  const goTo = (target: number, smooth = true) => {
    const clamped = Math.min(YEARS.at(-1)!, Math.max(YEARS[0]!, target))
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    strip.current?.scrollTo({ left: (clamped - YEARS[0]!) * ITEM, behavior: smooth && !still ? 'smooth' : 'instant' })
  }

  useImperativeHandle(ref, () => ({ goTo }))

  useEffect(() => {
    const element = strip.current!
    goTo(initial, false)
    let travelled = 0
    let target = initial
    let resetTimer: number | undefined
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      event.preventDefault()
      if (travelled === 0) target = current.current
      travelled += event.deltaY
      const steps = Math.trunc(travelled / 60)
      if (steps !== 0) {
        travelled -= steps * 60
        target = Math.min(YEARS.at(-1)!, Math.max(YEARS[0]!, target + steps))
        goTo(target)
      }
      window.clearTimeout(resetTimer)
      resetTimer = window.setTimeout(() => {
        travelled = 0
      }, 400)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      element.removeEventListener('wheel', onWheel)
      window.clearTimeout(resetTimer)
      window.clearTimeout(settle.current)
    }
  }, [])

  return (
    <div className="dial">
      <div
        ref={strip}
        className="dial-strip"
        role="slider"
        tabIndex={0}
        aria-label="Year"
        aria-valuemin={YEARS[0]}
        aria-valuemax={YEARS.at(-1)}
        aria-valuenow={year}
        onKeyDown={(event) => {
          const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[event.key]
          if (step) {
            event.preventDefault()
            goTo(current.current + step)
          }
          if (event.key === 'Home') goTo(YEARS[0]!)
          if (event.key === 'End') goTo(YEARS.at(-1)!)
        }}
        onScroll={(event) => {
          const index = Math.round(event.currentTarget.scrollLeft / ITEM)
          const next = YEARS[Math.min(YEARS.length - 1, Math.max(0, index))]!
          if (next !== current.current) {
            current.current = next
            callbacks.current.onSpin(next)
          }
          window.clearTimeout(settle.current)
          settle.current = window.setTimeout(() => callbacks.current.onSettle(current.current), SETTLE_MS)
        }}
      >
        {YEARS.map((y) => {
          const total = totals.get(y) ?? 0
          return (
            <div
              key={y}
              className={y === year ? 'dial-year is-on' : 'dial-year'}
              title={`${y}: ${total.toLocaleString('en')} ${totalLabel}`}
              onClick={() => goTo(y)}
            >
              <span className="dial-bar" style={{ height: total ? `${Math.max(6, (total / max) * 100)}%` : 2 }} />
              <span className="dial-label">{y}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
