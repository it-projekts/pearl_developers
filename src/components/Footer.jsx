import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from './ui.jsx'
import { company, services, solutionGroups, industries, liveSocials } from '../data/site.js'

// Each piece of footer text rises into place as the page scrolls down to it,
// one after another within its column
function useRiseIn(ref) {
  useEffect(() => {
    const root = ref.current
    if (!root || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const items = [...root.querySelectorAll('.logo, .footer__contact a, .footer__office, h5, li, .footer__bottom > span')]
    const order = new Map()
    items.forEach((el) => {
      const col = el.closest('.footer__top > div, .footer__bottom') || root
      const n = order.get(col) || 0
      order.set(col, n + 1)
      el.style.setProperty('--d', `${Math.min(n, 12) * 55}ms`)
    })
    root.classList.add('rise-ready')
    const io = new IntersectionObserver((list) => list.forEach((e) => {
      if (!e.isIntersecting) return
      e.target.classList.add('is-in')
      io.unobserve(e.target)
    }), { rootMargin: '0px 0px -6% 0px' })
    items.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [ref])
}

export default function Footer() {
  const ref = useRef(null)
  useRiseIn(ref)
  const topSolutions = solutionGroups.flatMap((g) => g.items.slice(0, 2).map((i) => [i[0], g.key])).slice(0, 10)
  return (
    <footer className="footer" ref={ref}>
      <div className="container">
        <div className="footer__top">
          <div>
            <Logo light />
            <div className="footer__contact">
              <a href={`mailto:${company.email}`}>✉&nbsp; {company.email}</a>
              <a href={`tel:${company.phone.replace(/\s/g, '')}`}>☏&nbsp; {company.phone}</a>
            </div>
            <div className="footer__office">
              <strong>HEAD OFFICE</strong>
              <div style={{ marginTop: 6 }}>{company.address}</div>
              <div style={{ color: '#8c8387', fontSize: 14, marginTop: 4 }}>{company.hours}</div>
            </div>
          </div>
          <div>
            <h5>Solutions</h5>
            <ul>
              {topSolutions.map(([name, key]) => (
                <li key={name}><Link to={`/solutions?group=${key}`}>{name}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h5>Industries</h5>
            <ul>
              {industries.slice(0, 10).map((i) => (
                <li key={i.title}><Link to="/industries">{i.title}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h5>Services</h5>
            <ul>
              {services.map((s) => (
                <li key={s.slug}><Link to={`/services/${s.slug}`}>{s.title}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h5>Quick links</h5>
            <ul>
              <li><Link to="/about">About Us</Link></li>
              <li><Link to="/work">Our Work</Link></li>
              <li><Link to="/solutions">All Solutions</Link></li>
              <li><Link to="/online_study">Study Online</Link></li>
              <li><Link to="/student">Student login</Link></li>
              <li><Link to="/contact">Contact</Link></li>
              <li><Link to="/contact?topic=careers">Careers</Link></li>
            </ul>
            {liveSocials.length > 0 && <>
              <h5 style={{ marginTop: 30 }}>Follow</h5>
              <ul>
                {liveSocials.map((s) => (
                  <li key={s.label}><a href={s.href} target="_blank" rel="noreferrer">{s.label}</a></li>
                ))}
              </ul>
            </>}
          </div>
        </div>
        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} {company.legal}. All rights reserved.</span>
          <span className="links">
            <Link to="/contact">Privacy Policy</Link>
            <Link to="/contact">Terms &amp; Conditions</Link>
          </span>
        </div>
      </div>
    </footer>
  )
}
