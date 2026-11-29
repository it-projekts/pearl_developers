// A phrase repeated around an oval that hugs its parent block, running round it
// continuously. Two copies of the text chase each other so the loop never breaks.
import { useEffect, useRef } from 'react'

export default function TextRing({ text, seconds = 9, gap = 20 }) {
  const svg = useRef(null)

  useEffect(() => {
    const el = svg.current
    const host = el.parentElement
    const path = el.querySelector('path')
    const copies = [...el.querySelectorAll('textPath')]
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let L = 1, raf = 0, t0 = performance.now(), running = false

    const fit = () => {
      // an oval big enough to pass outside the block's corners (1/1.2² + 1/1.7² ≈ 1)
      const bw = host.clientWidth, bh = host.clientHeight
      const rx = (bw / 2) * 1.2 + gap / 2, ry = (bh / 2) * 1.7 + gap / 2
      const w = rx * 2 + 24, h = ry * 2 + 24
      el.setAttribute('viewBox', `0 0 ${w} ${h}`)
      el.style.width = `${w}px`
      el.style.height = `${h}px`
      el.style.left = `${(bw - w) / 2}px`
      el.style.top = `${(bh - h) / 2}px`
      path.setAttribute('d', `M ${w / 2 - rx} ${h / 2} a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0`)
      L = path.getTotalLength()
      // repeat the phrase as many times as fits, then stretch it to close the loop exactly
      const size = parseFloat(getComputedStyle(el).fontSize) || 14
      const n = Math.max(2, Math.round(L / (size * 0.66 * (text.length + 3))))
      const line = Array(n).fill(`${text}  /  `).join('')
      copies.forEach((c) => { c.textContent = line; c.parentElement.setAttribute('textLength', String(L - 1)) })
      place(performance.now())
    }
    const place = (now) => {
      const s = calm ? 0 : (((now - t0) / 1000 / seconds) % 1) * L
      copies[0].setAttribute('startOffset', String(s))
      copies[1].setAttribute('startOffset', String(s - L))
    }
    const loop = (now) => { place(now); raf = requestAnimationFrame(loop) }
    const ro = new ResizeObserver(fit)
    ro.observe(host)
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      running = e.isIntersecting && !calm
      if (running) raf = requestAnimationFrame(loop)
    })
    io.observe(host)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
  }, [text, seconds, gap])

  return (
    <svg ref={svg} className="text-ring" aria-hidden="true">
      <path id="text-ring-path" fill="none" />
      <text lengthAdjust="spacing"><textPath href="#text-ring-path" /></text>
      <text lengthAdjust="spacing"><textPath href="#text-ring-path" /></text>
    </svg>
  )
}
