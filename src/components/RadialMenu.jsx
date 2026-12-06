import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { company, solutionCount } from '../data/site.js'

const ease = [0.22, 1, 0.36, 1]
const n = (v) => `calc(${v} * var(--s))`

// dx/dy: dot offset from centre; ex/ey: where the line ends; ang: line direction (deg); side: label side.
const items = [
  { to: '/about', label: 'About', text: 'Our story, people and values.', dx: -10.9, dy: -10.8, ex: -2.9, ey: -2.9, ang: -135, len: 4.1, side: 'l' },
  { to: '/services', label: 'Services', text: 'Software, apps, AI and design.', dx: 10.8, dy: -10.8, ex: 2.9, ey: -2.9, ang: -45, len: 4.1, side: 'r' },
  { to: '/solutions', label: 'Solutions', text: `${solutionCount}+ ready-to-launch systems.`, dx: 15.3, dy: 0, ex: 3.9, ey: 0, ang: 0, len: 3.9, side: 'r' },
  { to: '/industries', label: 'Industries', text: 'The sectors we know best.', dx: 10.8, dy: 10.9, ex: 2.9, ey: 2.9, ang: 45, len: 4.1, side: 'r' },
  { to: '/work', label: 'Work', text: 'Selected products and client projects.', dx: -10.9, dy: 10.9, ex: -2.9, ey: 2.9, ang: 135, len: 4.1, side: 'l' },
  { to: '/contact', label: 'Contact', text: 'Tell us about your next project.', dx: -15.3, dy: 0, ex: -3.9, ey: 0, ang: 180, len: 3.9, side: 'l' },
]

export function RadialMenu({ open, onClose }) {
  const { pathname } = useLocation()
  const [active, setActive] = useState(null)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  useEffect(() => { if (!open) setActive(null) }, [open])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="rm" role="dialog" aria-modal="true" aria-label="Site menu"
          initial={{ clipPath: 'circle(0% at 94% 6%)' }}
          animate={{ clipPath: 'circle(150% at 94% 6%)' }}
          exit={{ clipPath: 'circle(0% at 94% 6%)', transition: { duration: 0.7, ease } }}
          transition={{ duration: 1, ease }}
        >
          <i className="rm__blob rm__blob--a" /><i className="rm__blob rm__blob--b" />
          <button className="rm__close" onClick={onClose} autoFocus>Close <span aria-hidden="true">✕</span></button>

          <div className="rm__stage" onMouseLeave={() => setActive(null)}>
            {/* white circle holding the logo; it also links home */}
            <motion.div className="rm__orb" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3, duration: 0.8, ease }}>
              <Link to="/" className="rm__logo" onClick={onClose} aria-label="Pearl Developers home">
                <img src="/logo.png" alt="Pearl Developers" />
              </Link>
            </motion.div>
            <i className="rm__dot rm__dot--deco" style={{ '--px': n(0), '--py': n(-15.3) }} />
            <i className="rm__dot rm__dot--deco" style={{ '--px': n(0), '--py': n(15.3) }} />

            {items.map((it, i) => {
              const d = 0.45 + i * 0.07
              const here = pathname === it.to || pathname.startsWith(it.to + '/')
              return (
                <Link
                  key={it.to} to={it.to} onClick={onClose}
                  className={`rm__item rm__item--${it.side} ${active === i ? 'is-on' : ''} ${active !== null && active !== i ? 'is-dim' : ''} ${here ? 'is-here' : ''}`}
                  style={{ '--px': n(it.dx), '--py': n(it.dy) }}
                  onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                >
                  <motion.i className="rm__line" style={{ rotate: it.ang, originX: 0, originY: 0.5, width: n(it.len) }}
                    initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: d + 0.1, duration: 0.7, ease }} />
                  <motion.i className="rm__dot" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: d, duration: 0.6, ease }} />
                  <motion.span className="rm__label"
                    style={it.side === 'l' ? { right: n(-it.ex + 0.8), top: n(it.ey) } : { left: n(it.ex + 0.8), top: n(it.ey) }}
                    initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d + 0.2, duration: 0.8, ease }}>
                    <span className="rm__num">0{i + 1}</span>
                    <span className="rm__word">{it.label}</span>
                  </motion.span>
                </Link>
              )
            })}
          </div>

          <a className="rm__mail" href={`mailto:${company.email}`}>{company.email}</a>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
