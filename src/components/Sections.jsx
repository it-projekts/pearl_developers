import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from 'framer-motion'
import { Arrow, Reveal, SplitWords, ease } from './ui.jsx'
import ProjectArt from './ProjectArt.jsx'
import { LineIcon } from './MenuIcons.jsx'
import { WaveGallery, WaveMedia, useWaveGallery } from './WaveGallery.jsx'
import { services, solutionPoints, projects, projectFilters, solutionGroups, industries, values, testimonials } from '../data/site.js'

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
  const all = solutionGroups.flatMap((g) => g.items.map(([title, text]) => ({ title, text, group: g.key, groupTitle: g.title, photos: g.photos || [] })))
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
      <motion.div layout className="sol-grid">
        <AnimatePresence mode="popLayout">
          {shown.map((s) => (
            <motion.div key={s.title} layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.5, ease }}>
              {/* hovering (or tabbing to) a card flips it over to show what the system covers */}
              <Link to={`/contact?topic=${encodeURIComponent(s.title)}`} className="sol-flip" onClick={tapFlip}>
                <span className="sol-flip__in">
                  <span className={`sol-card sol-side${s.photos.length ? ' has-photos' : ''}`}>
                    {s.photos.length > 0 && <Slides photos={s.photos} offset={shown.indexOf(s)} />}
                    <span className="sol-card__tag">{s.groupTitle}</span>
                    <span className="sol-card__body">
                      {compact ? <TypeTitle text={s.title} /> : <h3>{s.title}</h3>}
                      {compact ? <FocusText text={s.text} /> : <p>{s.text}</p>}
                    </span>
                  </span>
                  <span className="sol-side sol-back" aria-hidden="true">
                    <b>{s.title}</b>
                    <ul>{(solutionPoints[s.title] || []).map((t) => <li key={t}>{t}</li>)}</ul>
                    <em>View demo <Arrow dir="right" size={16} /></em>
                  </span>
                </span>
              </Link>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      {!shown.length && <p className="muted">No systems match “{q}”. Tell us what you need — we build custom too.</p>}
    </div>
  )
}

/* Photos of the systems in a card's group, fading one into the next behind the card */
function Slides({ photos, offset }) {
  const n = photos.length
  return (
    <span className={`sol-slides sol-slides--${Math.min(n, 3)}`} aria-hidden="true" style={{ '--start': `${-((offset * 1.7) % (n * 5))}s` }}>
      {photos.map((src, i) => <img key={src} src={src} alt="" loading="lazy" decoding="async" style={{ animationDelay: `calc(var(--start) + ${i * 5}s)` }} />)}
    </span>
  )
}

/* Phones cannot hover: the first tap flips a system card, a tap on the flipped card opens the form */
let flipped = null
function tapFlip(e) {
  if (!window.matchMedia('(hover: none)').matches) return
  const card = e.currentTarget
  if (card.classList.contains('is-flipped')) return
  e.preventDefault()
  flipped?.classList.remove('is-flipped')
  card.classList.add('is-flipped')
  flipped = card
}

/* Home: a card title types itself out when the card comes into view */
function TypeTitle({ text }) {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, margin: '-12% 0px' })
  const still = useReducedMotion()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!seen || still) return
    let i = 0
    const id = setInterval(() => { i += 1; setN(i); if (i >= text.length) clearInterval(id) }, 45)
    return () => clearInterval(id)
  }, [seen, still, text])
  const done = still || n >= text.length
  // the untyped part stays in place, invisible, so the card never jumps
  return (
    <h3 ref={ref} aria-label={text}>
      <span aria-hidden="true">{done ? text : text.slice(0, n)}{!done && seen && <i className="sol-caret" />}<span className="sol-ghost">{done ? '' : text.slice(n)}</span></span>
    </h3>
  )
}

/* Home: description words come into focus one after another as you scroll */
function Word({ progress, from, to, children }) {
  const opacity = useTransform(progress, [from, to], [0.12, 1])
  const filter = useTransform(progress, [from, to], ['blur(6px)', 'blur(0px)'])
  const y = useTransform(progress, [from, to], [8, 0])
  return <motion.span className="sol-word" style={{ opacity, filter, y }}>{children} </motion.span>
}
function FocusText({ text }) {
  const ref = useRef(null)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.95', 'start 0.55'] })
  if (still) return <p>{text}</p>
  const words = text.split(' ')
  return (
    <p ref={ref} aria-label={text}>
      <span aria-hidden="true">{words.map((w, i) => <Word key={i} progress={scrollYProgress} from={i / (words.length + 2)} to={(i + 3) / (words.length + 2)}>{w}</Word>)}</span>
    </p>
  )
}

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
