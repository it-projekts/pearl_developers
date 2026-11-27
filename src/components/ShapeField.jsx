// A field of tiny white shapes behind the closing call to action.
// The pointer sweeps them aside, they drift back home, and every few seconds
// a group of them flies in to underline the heading, then lets go.
import { useEffect, useRef } from 'react'

const TAU = Math.PI * 2
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export default function ShapeField({ keepClear, underline }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let W = 0, H = 0, dpr = 1, dots = [], raf = 0, running = false
    const trail = [] // recent pointer positions: { x, y, t }
    let group = [], phase = 'free', phaseAt = 0, nextAt = 2500

    const local = (el) => {
      const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect()
      return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }
    }

    const build = () => {
      const r = canvas.getBoundingClientRect()
      W = r.width
      H = r.height
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      const clear = keepClear.current ? local(keepClear.current) : null
      const count = Math.min(2600, Math.round((W * H) / (W < 700 ? 600 : 700)))
      const s = 1 / Math.max(W, 1)
      dots = []
      // shapes gather in winding bands toward the edges and stay thin behind the text
      for (let tries = 0; dots.length < count && tries < count * 30; tries++) {
        const x = Math.random() * W, y = Math.random() * H
        const ex = (x - W / 2) / (W * 0.46), ey = (y - H / 2) / (H * 0.5)
        let p = smooth(0.22, 0.95, Math.hypot(ex, ey))
        const band = Math.sin(x * s * 9 + Math.sin(y * s * 7) * 2.2) + Math.sin(y * s * 11 - x * s * 4)
        p *= smooth(-1.1, 0.7, band)
        if (clear && x > clear.x - 40 && x < clear.x + clear.w + 40 && y > clear.y - 30 && y < clear.y + clear.h + 30) p *= 0.04
        if (Math.random() > p) continue
        dots.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, a: Math.random() * TAU, va: 0, kind: (Math.random() * 5) | 0, size: 2.2 + Math.random() * 3.6, ph: Math.random() * TAU, tx: 0, ty: 0, delay: 0 })
      }
      group = []
      phase = 'free'
      draw(performance.now(), true)
    }

    const startUnderline = (now) => {
      if (!underline.current || !dots.length) return
      const u = local(underline.current)
      const n = Math.min(Math.round(u.w / 6), Math.round(dots.length * 0.2))
      const pool = [...dots].sort(() => Math.random() - 0.5)
      group = pool.slice(0, n)
      group.forEach((d, j) => {
        const t = (j + 0.5) / n
        d.tx = u.x + t * u.w + (Math.random() - 0.5) * 3
        d.ty = u.y + u.h + 10 + Math.sin(t * TAU * 3) * 2 + (Math.random() - 0.5) * 4
        d.delay = j * 3
      })
      phase = 'line'
      phaseAt = now
    }

    const shape = (d, fill, stroke) => {
      const r = d.size, c = Math.cos(d.a), s = Math.sin(d.a)
      const pt = (px, py) => [d.x + px * c - py * s, d.y + px * s + py * c]
      if (d.kind === 0) { fill.moveTo(d.x + r * 0.8, d.y); fill.arc(d.x, d.y, r * 0.8, 0, TAU) }
      else if (d.kind === 1 || d.kind === 2) {
        const pts = d.kind === 1 ? [[-r, -r], [r, -r], [r, r], [-r, r]] : [[0, -r * 1.2], [r * 1.1, r * 0.8], [-r * 1.1, r * 0.8]]
        pts.forEach(([px, py], i) => { const [X, Y] = pt(px, py); i ? fill.lineTo(X, Y) : fill.moveTo(X, Y) })
        fill.closePath()
      } else {
        const k = d.kind === 3 ? 1 : 0
        const arms = k ? [[-r, -r, r, r], [r, -r, -r, r]] : [[-r * 1.2, 0, r * 1.2, 0], [0, -r * 1.2, 0, r * 1.2]]
        arms.forEach(([a, b, e, f]) => { const [X1, Y1] = pt(a, b), [X2, Y2] = pt(e, f); stroke.moveTo(X1, Y1); stroke.lineTo(X2, Y2) })
      }
    }

    let last = performance.now()
    function draw(now, once) {
      const dt = Math.min(2, (now - last) / 16.7)
      last = now
      if (!calm && !once) {
        if (phase === 'free' && now > nextAt) startUnderline(now)
        else if (phase === 'line' && now - phaseAt > 3600) { phase = 'free'; group = []; nextAt = now + 3200 + Math.random() * 2500 }
        while (trail.length && now - trail[0].t > 900) trail.shift()
        const t = now / 1000
        const inLine = phase === 'line' ? new Set(group) : null
        for (const d of dots) {
          let gx = d.hx + Math.sin(t * 0.7 + d.ph) * 3, gy = d.hy + Math.cos(t * 0.6 + d.ph) * 3
          let k = 0.018
          if (inLine?.has(d) && now - phaseAt > d.delay) { gx = d.tx; gy = d.ty; k = 0.045 }
          let fx = (gx - d.x) * k, fy = (gy - d.y) * k
          // the pointer and its fading trail push shapes away
          for (const p of trail) {
            const life = 1 - (now - p.t) / 900
            const R = 120 * life + 30
            const dx = d.x - p.x, dy = d.y - p.y, q = dx * dx + dy * dy
            if (q < R * R && q > 0.01) {
              const dist = Math.sqrt(q), push = (1 - dist / R) * 2.4 * life
              fx += (dx / dist) * push
              fy += (dy / dist) * push
              d.va += (Math.random() - 0.5) * 0.05 * life
            }
          }
          d.vx = (d.vx + fx * dt) * 0.88
          d.vy = (d.vy + fy * dt) * 0.88
          d.x += d.vx * dt
          d.y += d.vy * dt
          d.va *= 0.95
          d.a += d.va * dt + (d.vx - d.vy) * 0.004
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      const fill = new Path2D(), stroke = new Path2D()
      for (const d of dots) shape(d, fill, stroke)
      ctx.fillStyle = 'rgba(255,255,255,.92)'
      ctx.strokeStyle = 'rgba(255,255,255,.92)'
      ctx.lineWidth = 1.6
      ctx.lineCap = 'round'
      ctx.fill(fill)
      ctx.stroke(stroke)
    }

    const loop = (now) => { draw(now); raf = requestAnimationFrame(loop) }
    const move = (e) => {
      const r = canvas.getBoundingClientRect()
      const p = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }
      const prev = trail[trail.length - 1]
      // fill gaps on fast moves so the swept path stays continuous
      if (prev) {
        const steps = Math.min(8, Math.floor(Math.hypot(p.x - prev.x, p.y - prev.y) / 30))
        for (let i = 1; i <= steps; i++) trail.push({ x: prev.x + ((p.x - prev.x) * i) / (steps + 1), y: prev.y + ((p.y - prev.y) * i) / (steps + 1), t: p.t })
      }
      trail.push(p)
      if (trail.length > 60) trail.splice(0, trail.length - 60)
    }
    const host = canvas.parentElement
    if (!calm) host.addEventListener('pointermove', move, { passive: true })
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      running = e.isIntersecting && !calm
      if (running) { last = performance.now(); nextAt = last + 1500; raf = requestAnimationFrame(loop) }
    })
    const ro = new ResizeObserver(build)
    ro.observe(canvas)
    io.observe(canvas)
    if (document.fonts?.ready) document.fonts.ready.then(build)
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); host.removeEventListener('pointermove', move) }
  }, [keepClear, underline])

  return <canvas ref={ref} className="cta__field" aria-hidden="true" />
}
