// Study Online: classes running right now, booking a session, and the booking queue.
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { company } from '../data/site.js'
import { courses, courseBySlug } from '../data/courses.js'
import { length, readyText, whatsapp } from '../lib/lessons.js'

const ago = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  return m < 1 ? 'just started' : m < 60 ? `started ${m} min ago` : `started ${Math.floor(m / 60)} hr ${m % 60} min ago`
}

export function LiveNow() {
  const [list, setList] = useState(null)
  const [code, setCode] = useState('')
  const [codeErr, setCodeErr] = useState('')
  const nav = useNavigate()
  // join with a pasted class link, or with the short class code the tutor shares
  const joinByCode = (e) => {
    e.preventDefault()
    const v = code.trim()
    const i = v.indexOf('/online_study/class/')
    if (i >= 0) return nav(v.slice(i))
    const c = (list || []).find((x) => x.code === v.toLowerCase() || x.path.includes(`/${v.toLowerCase()}#`))
    if (c) return nav(c.path)
    setCodeErr(v ? 'No class with that code is running right now. Check the code, or ask your tutor for the link.' : 'Type the class code or paste the link.')
  }
  useEffect(() => {
    let dead = false
    const load = () => fetch('/api/classes').then((r) => r.json()).then((d) => { if (!dead) setList(d.classes || []) }).catch(() => { if (!dead) setList([]) })
    load()
    const id = setInterval(load, 30000)
    return () => { dead = true; clearInterval(id) }
  }, [])
  return (
    <div className="os-panel">
      <h2><span className="os-dot" aria-hidden="true" />Live now</h2>
      {list === null ? <p className="os-hint">Checking for classes…</p>
        : list.length ? (
          <ul className="os-live-list">
            {list.map((c, i) => (
              <li key={i} className="os-live-item">
                <span>
                  <b>{c.title}</b>
                  <small>{c.startedAt ? ago(c.startedAt) : 'in progress'}{c.mins ? `, ${length(c.mins)} class` : ''}, {c.seatsLeft ? `${c.seatsLeft} ${c.seatsLeft === 1 ? 'place' : 'places'} left` : 'full'}</small>
                </span>
                {c.seatsLeft ? <Link className="os-btn os-btn--brand os-btn--sm" to={c.path}>Join</Link> : <span className="os-full">Full</span>}
              </li>
            ))}
          </ul>
        ) : <p className="os-hint">No class is running right now. Book a session and we will message you when yours starts.</p>}
      <form className="os-code" onSubmit={joinByCode}>
        <label>Join with a link or code
          <span><input value={code} maxLength={200} placeholder="Class code or link" onChange={(e) => { setCode(e.target.value); setCodeErr('') }} /><button type="submit" className="os-btn os-btn--soft os-btn--sm">Join</button></span>
        </label>
        {codeErr && <p className="os-err" role="alert">{codeErr}</p>}
      </form>
    </div>
  )
}

export function BookAndQueue() {
  const [queue, setQueue] = useState(null)
  const [down, setDown] = useState(false) // the booking store is not connected yet
  const [form, setForm] = useState({ name: '', phone: '', course: '', cls: '', when: '', note: '', website: '' })
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null)
  const [busy, setBusy] = useState(false)
  const course = courseBySlug(form.course)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value, ...(k === 'course' ? { cls: '' } : {}) })

  const load = useCallback(() => fetch('/api/bookings').then(async (r) => {
    if (r.status === 503) { setDown(true); setQueue([]); return }
    const d = await r.json()
    setQueue(d.queue || [])
  }).catch(() => setQueue([])), [])
  useEffect(() => { load() }, [load])

  const book = async (e) => {
    e.preventDefault()
    setErr('')
    if (!form.name.trim() || !form.course) return setErr('Please give your name and choose a course.')
    if (form.phone.replace(/\D/g, '').length < 9) return setErr('Please give a WhatsApp number we can reach.')
    setBusy(true)
    try {
      const r = await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'add', ...form, course: course.title }) })
      const d = await r.json().catch(() => ({}))
      if (r.status === 503) { setDown(true); return }
      if (!r.ok) throw new Error(d.error || 'Could not book. Please try again.')
      setDone({ name: form.name.trim().split(' ')[0], course: course.title })
      setForm({ name: '', phone: '', course: '', cls: '', when: '', note: '', website: '' })
      load()
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="os-book">
      <form className="os-panel" onSubmit={book} noValidate id="book">
        <h2>Book a session</h2>
        {down ? (
          <>
            <p className="os-hint">Online booking is being set up. For now, tell us on WhatsApp and we will put you in the queue.</p>
            <a className="os-btn os-btn--brand" href={whatsapp(company.whatsapp, readyText('an online class'))} target="_blank" rel="noreferrer">Book on WhatsApp</a>
          </>
        ) : done ? (
          <div className="os-done" role="status">
            <p><b>Thank you, {done.name}.</b> You are in the queue for {done.course}. We will message you on WhatsApp with the class link when your session starts.</p>
            <button type="button" className="os-btn os-btn--soft" onClick={() => setDone(null)}>Book another session</button>
          </div>
        ) : (
          <>
            <div className="os-fields">
              <label>Your name<input value={form.name} maxLength={60} autoComplete="name" onChange={set('name')} /></label>
              <label>WhatsApp number<input value={form.phone} maxLength={20} inputMode="tel" autoComplete="tel" placeholder="e.g. 0772 123456" onChange={set('phone')} /></label>
              <label>Course
                <select value={form.course} onChange={set('course')}>
                  <option value="">Choose a course</option>
                  {courses.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
                </select>
              </label>
              <label>Class
                <select value={form.cls} disabled={!course} onChange={set('cls')}>
                  <option value="">Any class</option>
                  {course?.classes.map((t, i) => <option key={t} value={`${i + 1}. ${t}`}>{i + 1}. {t}</option>)}
                </select>
              </label>
              <label className="os-wide">When suits you<input value={form.when} maxLength={60} placeholder="e.g. Weekdays after 6 pm" onChange={set('when')} /></label>
              <label className="os-wide">Anything we should know (optional)<input value={form.note} maxLength={300} onChange={set('note')} /></label>
              {/* left empty by people; spam robots fill it in */}
              <label className="os-trap" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} /></label>
            </div>
            {err && <p className="os-err" role="alert">{err}</p>}
            <button type="submit" className="os-btn os-btn--brand" disabled={busy}>{busy ? 'Booking…' : 'Book my session'}</button>
            <p className="os-hint">Your number is only seen by your tutor.</p>
          </>
        )}
      </form>

      <div className="os-panel">
        <h2>Queue</h2>
        {queue === null ? <p className="os-hint">Loading the queue…</p>
          : queue.length ? (
            <ol className="os-queue">
              {queue.map((b) => (
                <li key={b.id}>
                  <b>{b.name}</b>
                  <small>{b.course}{b.cls ? `, class ${b.cls}` : ''}{b.when ? `, ${b.when}` : ''}</small>
                </li>
              ))}
            </ol>
          ) : <p className="os-hint">{down ? 'The queue will show here once booking is set up.' : 'Nobody is waiting. Book now to be first.'}</p>}
      </div>
    </div>
  )
}
