import { useEffect, useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { LineIcon } from './MenuIcons.jsx'

// Two rings of words circle the laptop while it is open:
// what we make on the inner ring (anticlockwise), who we make it for on the outer ring (clockwise)
const RINGS = [
  { dir: -1, speed: 0.12, rx: 0.36, ry: 0.27, items: [['code', 'Custom software'], ['phone', 'Mobile apps'], ['spark', 'AI tools'], ['globe', 'Websites'], ['chat', 'Chatbots'], ['layers', 'Web systems']] },
  { dir: 1, speed: 0.07, rx: 0.49, ry: 0.42, items: [['coins', 'SACCOs'], ['cap', 'Schools'], ['heart', 'Hospitals'], ['bed', 'Hotels'], ['briefcase', 'Businesses'], ['bank', 'NGOs'], ['sprout', 'Farms'], ['cart', 'Shops'], ['truck', 'Transport'], ['house', 'Real estate']] },
]
// icon colours, handed out in turn so neighbours differ
const COLORS = ['#ff8fb8', '#ffc069', '#b6a5ea', '#7cc8ff', '#ff8a7a', '#9fe3d4', '#f5a3ff', '#ffe27a']
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// Each line lights up word by word over its own stretch of the scroll (0 to 1)
const LINES = [
  ['We build custom software, mobile apps and AI tools.', 0.05, 0.27],
  ['Ready‑made systems for SACCOs, schools, hospitals and businesses.', 0.29, 0.49],
  ['Built in Uganda, supported long after launch.', 0.51, 0.67],
  ['We also teach practical ICT skills online, at a very low cost, and give a certificate upon completion.', 0.69, 0.88],
]

function Word({ children, progress, from, to, still }) {
  const opacity = useTransform(progress, [from, to], [0.28, 1])
  return <motion.span style={{ opacity: still ? 1 : opacity }}>{children} </motion.span>
}

export default function WhoWeAre() {
  const section = useRef(null)
  const art = useRef(null)
  const orbit = useRef(null)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: section, offset: ['start 0.55', 'end end'] })

  // The 3D code is only downloaded when the section gets close
  useEffect(() => {
    let dead = false, stop
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      import('../lib/laptop.js').then(({ startLaptop }) => {
        if (dead || !art.current) return
        // a fresh canvas each time: a disposed WebGL canvas cannot be reused
        const el = document.createElement('canvas')
        el.className = 'who__gl'
        art.current.appendChild(el)
        try {
          const end = startLaptop(el, () => scrollYProgress.get(), still)
          stop = () => { end(); el.remove() }
        } catch {
          el.remove() // no WebGL: the text stands alone
        }
      }).catch(() => {})
    }, { rootMargin: '600px' })
    io.observe(section.current)
    return () => { dead = true; io.disconnect(); stop?.() }
  }, [scrollYProgress, still])

  // place the words on their rings every frame while the section is on screen
  useEffect(() => {
    const box = orbit.current
    const els = [...box.querySelectorAll('.who__tag')]
    const rings = [...box.querySelectorAll('.who__ring')]
    let raf = 0, t0 = performance.now()
    const draw = (now) => {
      const W = box.clientWidth, H = box.clientHeight
      const time = still ? 0 : (now - t0) / 1000
      const show = still ? 1 : smooth(0.3, 0.48, scrollYProgress.get()) * (1 - smooth(0.8, 0.9, scrollYProgress.get()))
      rings.forEach((el) => { el.style.opacity = show })
      let k = 0
      RINGS.forEach((r) => r.items.forEach((_, i) => {
        const el = els[k++]
        const a = (i / r.items.length) * Math.PI * 2 + r.dir * time * r.speed + (r.dir > 0 ? 0.3 : 0)
        const x = W / 2 + Math.cos(a) * W * r.rx * (W < 560 ? 0.8 : 1)
        const y = H * 0.47 + Math.sin(a) * H * r.ry
        // words at the back of the ring sit behind the laptop and look a little smaller
        const front = Math.sin(a)
        el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.86 + 0.14 * (front + 1) / 2 + 0.08 * show})`
        el.style.zIndex = front > -0.15 ? '2' : '0'
        el.style.opacity = String((0.55 + 0.45 * (front + 1) / 2) * show)
        el.style.visibility = show > 0.01 ? 'visible' : 'hidden'
      }))
      if (!still) raf = requestAnimationFrame(draw)
    }
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      if (e.isIntersecting) raf = requestAnimationFrame(draw)
    })
    io.observe(box)
    return () => { cancelAnimationFrame(raf); io.disconnect() }
  }, [scrollYProgress, still])

  return (
    <section className="who" ref={section} aria-labelledby="who-title">
      <div className="who__stage">
        <div className="who__inner">
          <div className="who__text">
            <h2 id="who-title">What we do?</h2>
            {LINES.map(([text, a, b]) => {
              const words = text.split(' ')
              const step = (b - a) / words.length
              return (
                <p key={text}>
                  {words.map((w, i) => <Word key={i} progress={scrollYProgress} from={a + i * step} to={a + (i + 1.6) * step} still={still}>{w}</Word>)}
                </p>
              )
            })}
          </div>
          <div className="who__art" ref={art}>
            <div className="who__orbit" ref={orbit}>
              <span className="who__ring" style={{ '--rx': RINGS[0].rx, '--ry': RINGS[0].ry }} aria-hidden="true" />
              <span className="who__ring" style={{ '--rx': RINGS[1].rx, '--ry': RINGS[1].ry }} aria-hidden="true" />
              <ul aria-label="What we build, and who for">
                {RINGS.flatMap((r) => r.items).map(([icon, label], i) => (
                  <li className="who__tag" key={label} style={{ '--c': COLORS[(i * 3) % COLORS.length] }}><LineIcon name={icon} size={28} stroke={1.7} /><span>{label}</span></li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
