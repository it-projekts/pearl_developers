import { useEffect, useRef } from 'react'

/* Faint concentric rings of white dots behind the home hero.
   They turn anticlockwise all the time and ease round to clockwise while the pointer is over the hero. */

const RINGS = [
  { r: 62, n: 4, speed: 1.5 },
  { r: 112, n: 6, speed: 1.15 },
  { r: 168, n: 8, speed: 0.9 },
  { r: 228, n: 9, speed: 0.72 },
  { r: 292, n: 11, speed: 0.58 },
]
const BASE = 9 // degrees per second for a speed of 1

// fixed, uneven spacing so the dots look scattered rather than evenly ticked
function seeded(i) {
  const x = Math.sin(i * 12.9898) * 43758.5453
  return x - Math.floor(x)
}
const DOTS = RINGS.map((ring, ri) =>
  Array.from({ length: ring.n }, (_, k) => {
    const a = ((k + seeded(ri * 31 + k) * 0.7) / ring.n) * Math.PI * 2
    return [Math.cos(a) * ring.r, Math.sin(a) * ring.r]
  }),
)

export default function HeroDots() {
  const svg = useRef(null)

  useEffect(() => {
    const el = svg.current
    if (!el) return
    const groups = [...el.querySelectorAll('[data-ring]')]
    const section = el.closest('section') || el.parentElement
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (still) return

    let target = -1 // anticlockwise
    let dir = -1
    const angles = RINGS.map(() => 0)
    let last = 0
    let raf = 0
    let visible = true

    const tick = (t) => {
      const dt = last ? Math.min((t - last) / 1000, 0.25) : 0
      last = t
      dir += (target - dir) * Math.min(dt * 2.5, 1) // ease the turn round
      groups.forEach((g, i) => {
        angles[i] = (angles[i] + dir * BASE * RINGS[i].speed * dt) % 360
        g.setAttribute('transform', `rotate(${angles[i].toFixed(2)})`)
      })
      raf = visible ? requestAnimationFrame(tick) : 0
    }
    raf = requestAnimationFrame(tick)

    const enter = () => { target = 1 }
    const leave = () => { target = -1 }
    section.addEventListener('pointerenter', enter)
    section.addEventListener('pointerleave', leave)

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf) { last = 0; raf = requestAnimationFrame(tick) }
    })
    io.observe(el)

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      section.removeEventListener('pointerenter', enter)
      section.removeEventListener('pointerleave', leave)
    }
  }, [])

  return (
    <svg ref={svg} className="ph__dots" viewBox="-320 -320 640 640" aria-hidden="true" focusable="false">
      {RINGS.map((ring, i) => (
        <circle key={`c${i}`} r={ring.r} fill="none" stroke="rgba(255,255,255,.13)" strokeWidth="1" />
      ))}
      {DOTS.map((dots, i) => (
        <g key={`g${i}`} data-ring={i}>
          {dots.map(([x, y], k) => <circle key={k} cx={x.toFixed(1)} cy={y.toFixed(1)} r="3.6" fill="#fff" />)}
        </g>
      ))}
    </svg>
  )
}
