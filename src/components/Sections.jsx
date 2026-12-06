import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from 'framer-motion'
import { Arrow, Reveal, SplitWords, ease } from './ui.jsx'
import ProjectArt from './ProjectArt.jsx'
import { LineIcon } from './MenuIcons.jsx'
import { WaveGallery, WaveMedia, useWaveGallery } from './WaveGallery.jsx'
import { services, projects, projectFilters, solutionGroups, industries, values, testimonials } from '../data/site.js'

/* ─── Marquee ─── */
export function Marquee({ items }) {
  const list = items || ['Custom Software', 'Mobile Apps', 'Artificial Intelligence', 'SACCO Systems', 'School Management', 'ERP & CRM', 'E‑commerce', 'CCTV & Security', 'IoT & Robotics', 'UI/UX Design']
  const doubled = [...list, ...list]
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee__track">
        {doubled.map((t, i) => (
          <div className="marquee__item" key={i}>
            {t} <span className="marquee__dot" />
          </div>
        ))}
      </div>
    </div>
  )
}

/* ─── Services index (a row drops its image open on hover or keyboard focus) ─── */
export function ServicesIndex() {
  const [open, setOpen] = useState(null)
  return (
    <div className="svc-list" onMouseLeave={() => setOpen(null)}>
      {services.map((s, i) => (
        <Reveal key={s.slug} delay={i * 0.04} y={30}>
          <Link
            to={`/services/${s.slug}`}
            className={`svc-row${open === i ? ' is-open' : ''}`}
            onMouseEnter={() => setOpen(i)}
            onFocus={() => setOpen(i)}
            onBlur={() => setOpen((o) => (o === i ? null : o))}
          >
            <span className="svc-row__num">({String(i + 1).padStart(2, '0')})</span>
            <span className="svc-row__title">{s.title}</span>
            <span className="svc-row__desc">{s.short}</span>
            <span className="svc-row__arrow"><Arrow /></span>
            <span className="svc-row__drop"><span><img src={`/services/${s.image || `${s.slug}.svg`}`} alt="" loading="lazy" /></span></span>
          </Link>
        </Reveal>
      ))}
    </div>
  )
}

/* ─── Work grid with filter pills (unseen.co style) ─── */
/* Opens the project's own link when it has one, otherwise the contact page */
function ProjectLink({ project, children }) {
  return project.link
    ? <a href={project.link} target="_blank" rel="noreferrer" className="card" data-cursor>{children}</a>
    : <Link to="/contact" className="card" data-cursor>{children}</Link>
}

/* A project card that folds like paper as it travels through the screen,
   and waves with the speed of scrolling (up or down). */
function FoldCard({ wave, children }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const fold = useTransform(scrollYProgress, [0, 0.3, 0.7, 1], [32, 0, 0, -32])
  const rotateX = useTransform([fold, wave], ([f, w]) => f + w * 10)
  const skewY = useTransform(wave, (w) => w * -2.5)
  const scaleY = useTransform(wave, (w) => 1 - Math.abs(w) * 0.06)
  return (
    <motion.div ref={ref} className="fold" style={{ rotateX, skewY, scaleY, transformPerspective: 1200 }}>
      {children}
    </motion.div>
  )
}

export function WorkGrid({ limit, showHead = true }) {
  const reduce = useReducedMotion()
  const { scrollY } = useScroll()
  const speed = useSpring(useVelocity(scrollY), { stiffness: 120, damping: 30 })
  const wave = useTransform(speed, [-2500, 0, 2500], [-1, 0, 1], { clamp: true })
  const [filter, setFilter] = useState('All')
  const counts = useMemo(() => Object.fromEntries(projectFilters.map((f) => [f, f === 'All' ? projects.length : projects.filter((p) => p.category === f).length])), [])
  const list = projects.filter((p) => filter === 'All' || p.category === filter).slice(0, limit || 99)
  return (
    <>
      {showHead && (
        <div className="work-head">
          <h2 className="h-1">Selected <span className="italic">Projects</span></h2>
          <div className="pill-row" role="tablist">
            {projectFilters.map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} className={`pill ${filter === f ? 'is-active' : ''}`} onClick={() => setFilter(f)}>
                {f}<sup>{counts[f]}</sup>
              </button>
            ))}
          </div>
        </div>
      )}
      <WaveGallery>
      <motion.div layout className="work-grid">
        <AnimatePresence mode="popLayout">
          {list.map((p, i) => (
            <motion.div
              key={p.title}
              layout
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.8, ease, delay: (i % 2) * 0.08 }}
              style={{ marginTop: i % 2 === 1 ? 'var(--stagger, 0px)' : 0 }}
            >
              <WorkCard project={p} wave={wave} reduce={reduce} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      </WaveGallery>
    </>
  )
}

/* Image cards bend in WebGL; the rest (or every card without WebGL) fold with CSS */
function WorkCard({ project: p, wave, reduce }) {
  const gl = useWaveGallery()
  const card = (
    <ProjectLink project={p}>
      <WaveMedia src={p.image}><ProjectArt project={p} /></WaveMedia>
      <div className="card__meta">
        <div>
          <div className="card__title">{p.title}</div>
          <div className="card__kind">{p.kind}</div>
        </div>
        <span className="card__arrow"><Arrow /></span>
      </div>
    </ProjectLink>
  )
  if (reduce || (gl && p.image)) return card
  return <FoldCard wave={wave}>{card}</FoldCard>
}

/* ─── Solutions catalogue (from the systems we have built) ─── */
export function SolutionsCatalog({ initial = 'all', compact = false }) {
  const [group, setGroup] = useState(initial)
  const [q, setQ] = useState('')
  const all = solutionGroups.flatMap((g) => g.items.map(([title, text]) => ({ title, text, group: g.key, groupTitle: g.title })))
  const list = all.filter((s) => (group === 'all' || s.group === group) && (s.title + s.text).toLowerCase().includes(q.toLowerCase()))
  const shown = compact ? list.slice(0, 9) : list
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center', marginBottom: 30 }}>
        <div className="sol-tabs" style={{ marginBottom: 0 }}>
          <button className={`chip ${group === 'all' ? 'is-on' : ''}`} onClick={() => setGroup('all')}>All {all.length}</button>
          {solutionGroups.map((g) => (
            <button key={g.key} className={`chip ${group === g.key ? 'is-on' : ''}`} onClick={() => setGroup(g.key)}>{g.title}</button>
          ))}
        </div>
        {!compact && (
          <input className="sol-search" placeholder="Search systems… e.g. SACCO, POS, hotel" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search solutions" />
        )}
      </div>
      <div className="sol-cells">
        {shown.map((s) => (
          <Link key={s.title} to={`/contact?topic=${encodeURIComponent(s.title)}`} className="sol-cell">
            <span className="sol-cell__icon" aria-hidden="true"><LineIcon name={solutionIcon(s.title, s.group)} size={30} stroke={1.6} /></span>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </Link>
        ))}
      </div>
      {!shown.length && <p className="muted">No systems match “{q}”. Tell us what you need — we build custom too.</p>}
    </div>
  )
}

/* One line icon per system, matched by keywords in its name, else by its group */
const ICON_BY_WORD = [
  [/erp|business management|information/i, 'layers'], [/crm/i, 'team'], [/inventory|stock/i, 'bag'], [/point of sale|pos/i, 'cart'],
  [/employee|job/i, 'briefcase'], [/project|task|performance/i, 'steps'], [/sacco|loan|microfinance/i, 'coins'], [/mobile money|payment/i, 'wallet'],
  [/charity|donation/i, 'heart'], [/hospital/i, 'plusCross'], [/hotel/i, 'bed'], [/restaurant|food/i, 'bag'], [/tourism|travel/i, 'globe'],
  [/school|elearning/i, 'cap'], [/voting|election/i, 'star'], [/survey|poll/i, 'chat'], [/park|facility/i, 'house'], [/e.?commerce/i, 'cart'],
  [/taxi/i, 'truck'], [/real estate/i, 'house'], [/event|ticket/i, 'ticket'], [/farm/i, 'sprout'], [/chat|messag|chatbot/i, 'chat'],
  [/content management|website/i, 'globe'], [/cctv|camera/i, 'camera'], [/intrusion|smoke|fire/i, 'shield'], [/embedded|robot/i, 'chip'],
]
const ICON_BY_GROUP = { enterprise: 'layers', finance: 'coins', health: 'plusCross', education: 'cap', commerce: 'cart', communication: 'chat', security: 'shield' }
const solutionIcon = (title, group) => (ICON_BY_WORD.find(([re]) => re.test(title)) || [])[1] || ICON_BY_GROUP[group] || 'layers'

/* ─── Industries ─── */
export function IndustriesGrid({ limit }) {
  return (
    <div className="ind-grid">
      {industries.slice(0, limit || 99).map((ind, i) => (
        <Reveal key={ind.title} className="ind" delay={(i % 3) * 0.06}>
          <span className="ind__num">{String(i + 1).padStart(2, '0')}</span>
          <h3>{ind.title}</h3>
          <p>{ind.text}</p>
          <div className="ind__apps">{ind.apps.map((a) => <span key={a}>{a}</span>)}</div>
        </Reveal>
      ))}
    </div>
  )
}

/* ─── Values ─── */
const valueArt = [
  'radial-gradient(circle at 30% 40%, #fff 0 8%, #e8d8f6 30%, #c5b2ea 60%, #8f7bc4 100%)',
  'conic-gradient(from 200deg at 50% 60%, #f6d9cf, #f3e6ef, #cfd8f3, #f6d9cf)',
  'linear-gradient(160deg, #dbe9f2 0%, #f6efe6 50%, #e8d2dd 100%)',
  'radial-gradient(circle at 70% 30%, #fff 0 10%, #f6e1c5 35%, #efc6d3 70%, #c7b4e8 100%)',
]
export function Values() {
  return (
    <div className="values">
      {values.map((v, i) => (
        <Reveal key={v.title} className="value" delay={i * 0.08}>
          <div className="value__art" style={{ background: valueArt[i % 4] }}>
            {v.image
              ? <img className="value__img" src={v.image} alt="" loading="lazy" decoding="async" />
              : <span className="value__icon"><LineIcon name={v.icon} size={44} stroke={1.4} /></span>}
          </div>
          <div className="value__body">
            <h3>{v.title}</h3>
            <p>{v.text}</p>
          </div>
        </Reveal>
      ))}
    </div>
  )
}

/* ─── Testimonials ─── */
export function Testimonials() {
  return (
    <div className="quotes">
      {testimonials.map((t, i) => (
        <Reveal key={i} delay={i * 0.08}>
          <figure className="quote" style={{ margin: 0, height: '100%' }}>
            <blockquote>“{t.quote}”</blockquote>
            <figcaption><strong>{t.name}</strong>{t.role}</figcaption>
          </figure>
        </Reveal>
      ))}
    </div>
  )
}

/* ─── Big call to action ─── */
// Each letter sits in its own little window. When it hops, it slides up out
// of sight while a copy of the same letter rises from below to take its place.
function Hop({ text }) {
  return text.split(' ').map((w, i) => (
    <span className="cta__word" key={i}>
      {[...w].map((ch, j) => <span className="hop" key={j}><span className="hop__in" data-ch={ch}>{ch}</span></span>)}
    </span>
  )).reduce((a, w, i) => (i ? [...a, ' ', w] : [w]), [])
}

export function BigCTA() {
  const box = useRef(null)
  const title = useRef(null)
  const still = useReducedMotion()
  useEffect(() => {
    if (still) return
    const letters = [...title.current.querySelectorAll('.hop')]
    const id = setInterval(() => {
      const picks = new Set()
      while (picks.size < 2) picks.add(letters[(Math.random() * letters.length) | 0])
      picks.forEach((el) => {
        if (el.classList.contains('is-up')) return
        el.classList.add('is-up')
        // once the copy has arrived, quietly put the original back (they look the same)
        setTimeout(() => {
          el.classList.add('is-reset')
          el.classList.remove('is-up')
          void el.offsetWidth
          el.classList.remove('is-reset')
        }, 900)
      })
    }, 1600)
    return () => clearInterval(id)
  }, [still])

  return (
    <section className="cta">
      <div className="container" ref={box}>
        <h2 className="cta__big" ref={title} aria-label="Let’s build something rare">
          <span aria-hidden="true"><span className="cta__line"><Hop text="Let’s build" /></span> <span className="cta__line italic"><Hop text="something rare" /></span></span>
        </h2>
        <p className="cta__lead">Tell us what you have in mind. We’ll reply within one working day with next steps.</p>
        <div className="cta__actions">
          <Link to="/contact" className="btn cta__btn cta__btn--solid">Start a project <Arrow dir="right" /></Link>
          <Link to="/work" className="btn cta__btn cta__btn--line">View our work <Arrow /></Link>
        </div>
      </div>
    </section>
  )
}
