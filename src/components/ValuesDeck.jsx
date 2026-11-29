// Home "Our core values": four cards start as a face-down stack, fan out,
// then flip over one by one into a row as you scroll down. Scrolling up
// plays it backwards, so they close again.
import { useEffect, useRef } from 'react'
import { useReducedMotion, useScroll } from 'framer-motion'
import { LineIcon } from './MenuIcons.jsx'
import { values } from '../data/site.js'

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t

// The back of each card: line art around a pearl
function Back() {
  return (
    <svg className="vc__art" viewBox="0 0 200 290" aria-hidden="true">
      <g fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round">
        <rect x="10" y="10" width="180" height="270" rx="10" />
        <rect x="18" y="18" width="164" height="254" rx="6" strokeWidth="1" />
        <path d="M100 18V62M100 228V272M18 145H50M150 145H182" />
        <path d="M100 62L162 145L100 228L38 145Z" />
        <path d="M100 80L148 145L100 210L52 145Z" strokeWidth="1" />
        <path d="M18 18L60 62M182 18L140 62M18 272L60 228M182 272L140 228" strokeWidth="1" />
        <path d="M30 40L60 62M40 30L60 62M170 40L140 62M160 30L140 62M30 250L60 228M40 260L60 228M170 250L140 228M160 260L140 228" strokeWidth=".8" />
        <circle cx="100" cy="40" r="10" />
        <circle cx="100" cy="250" r="10" />
        <circle cx="100" cy="145" r="34" />
        {[60, 80, 100, 190, 210, 230].map((y) => <circle key={y} cx={y < 150 ? 30 : 170} cy={y < 150 ? y + 40 : y - 40} r="2.4" />)}
      </g>
      <circle cx="100" cy="145" r="22" fill="url(#vc-pearl)" />
      <defs>
        <radialGradient id="vc-pearl" cx=".35" cy=".3" r=".8">
          <stop stopColor="#fff" />
          <stop offset=".5" stopColor="#f3dff0" />
          <stop offset="1" stopColor="#9d8bd6" />
        </radialGradient>
      </defs>
    </svg>
  )
}

function Face({ v }) {
  return (
    <>
      <div className="vc__top"><h3>{v.title}</h3><LineIcon name={v.icon} size={30} stroke={1.6} /></div>
      <ul aria-label={v.text}>{v.points.map((t) => <li key={t}>{t}</li>)}</ul>
      <div className="vc__bottom" aria-hidden="true"><LineIcon name={v.icon} size={30} stroke={1.6} /><span>{v.title}</span></div>
    </>
  )
}

export default function ValuesDeck() {
  const section = useRef(null)
  const deck = useRef(null)
  const cards = useRef([])
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] })

  useEffect(() => {
    const n = values.length
    let size = { w: 240, h: 350, gap: 24, cols: 4 }
    const place = (p) => {
      const { w, h, gap, cols } = size
      const s1 = smooth(0.04, 0.3, p) // stack → fan
      const s2 = smooth(0.36, 0.82, p) // fan → row
      cards.current.forEach((el, i) => {
        if (!el) return
        const c = i - (n - 1) / 2
        const flip = smooth(0.36 + i * 0.07, 0.6 + i * 0.07, p)
        const col = i % cols, row = Math.floor(i / cols), rows = Math.ceil(n / cols)
        const fx = (col - (cols - 1) / 2) * (w + gap), fy = (row - (rows - 1) / 2) * (h + gap)
        const x = mix(mix(c * 5, c * w * (cols > 2 ? 0.62 : 0.34), s1), fx, s2)
        const y = mix(mix(-i * 3, Math.abs(c) * w * 0.09 - w * 0.07, s1), fy, s2)
        const rz = mix(mix(c * 2.5, c * 9, s1), 0, s2)
        // cards turn a little toward the middle once laid out, like a hand held open
        const ry = 180 * flip + (cols > 2 ? -c * 7 * s2 : 0)
        const lift = Math.sin(flip * Math.PI) * w * 0.35
        // the stack and the fan are shown larger, then settle to row size
        const grow = cols > 2 ? mix(1.06, 1, s2) : mix(1.04, 1, s2)
        el.style.width = `${w}px`
        el.style.height = `${h}px`
        el.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, ${lift}px) rotateZ(${rz}deg) rotateY(${ry}deg) scale(${grow})`
        el.style.zIndex = String(flip > 0.5 ? 10 + i : 10 - i)
        el.toggleAttribute('inert', flip < 0.5)
      })
    }
    const measure = () => {
      if (!deck.current) return // the page was left
      const r = deck.current.getBoundingClientRect()
      const cols = r.width < 640 ? 2 : 4
      const gap = cols > 2 ? Math.min(28, r.width * 0.02) : 12
      const rows = Math.ceil(n / cols)
      const ratio = 1.42
      const w = Math.max(120, Math.min(380, (r.width - gap * (cols - 1)) / cols, (r.height - gap * (rows - 1)) / rows / ratio / (cols > 2 ? 1.3 : 1)))
      size = { w, h: w * ratio, gap, cols }
      place(still ? 1 : scrollYProgress.get())
    }
    const ro = new ResizeObserver(measure)
    ro.observe(deck.current)
    measure()
    const off = still ? null : scrollYProgress.on('change', place)
    return () => { ro.disconnect(); off?.() }
  }, [scrollYProgress, still])

  return (
    <section className={`vals${still ? ' vals--still' : ''}`} ref={section} aria-labelledby="vals-title">
      <div className="vals__stage">
        <div className="vals__head">
          <h2 id="vals-title">Our core values</h2>
          <p>How we work with you, and how every line of code gets written.</p>
        </div>
        <div className="vals__deck" ref={deck}>
          {values.map((v, i) => (
            <article className="vc" key={v.title} ref={(el) => { cards.current[i] = el }}>
              <div className="vc__side vc__back"><Back /></div>
              <div className="vc__side vc__face"><Face v={v} /></div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
