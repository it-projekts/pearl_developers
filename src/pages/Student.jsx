// Student area: create an account, log in, book a session, see bookings and progress.
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { courses, courseBySlug } from '../data/courses.js'
import { api, supabase } from '../lib/supabase.js'

const STATUS = { waiting: 'Waiting', scheduled: 'Scheduled', done: 'Done', cancelled: 'Cancelled' }
const day = (iso) => new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })

function useSession() {
  const [session, setSession] = useState(undefined) // undefined while checking
  const [recovering, setRecovering] = useState(false)
  useEffect(() => {
    if (!supabase) return setSession(null)
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return { session, recovering, doneRecovering: () => setRecovering(false) }
}

function AuthForms() {
  const [mode, setMode] = useState('login') // login | signup | forgot
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '' })
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const go = (m) => { setMode(m); setErr(''); setMsg('') }

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    const email = f.email.trim()
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Please enter your email address.')
    setBusy(true)
    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/student` })
        if (error) throw error
        setMsg('If that email has an account, a link to set a new password is on its way.')
      } else if (mode === 'signup') {
        if (!f.name.trim()) throw new Error('Please enter your full name.')
        if (f.phone.replace(/\D/g, '').length < 9) throw new Error('Please enter a phone or WhatsApp number we can reach.')
        if (f.password.length < 8) throw new Error('Choose a password of at least 8 characters.')
        const { data, error } = await supabase.auth.signUp({
          email, password: f.password,
          options: { data: { full_name: f.name.trim(), phone: f.phone.trim() }, emailRedirectTo: `${location.origin}/student` },
        })
        if (error) throw error
        if (!data.session) setMsg('Account created. Check your email and open the link to confirm it, then log in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: f.password })
        if (error) throw new Error(/confirm/i.test(error.message) ? 'Please confirm your email first. Check your inbox for the link.' : 'That email and password do not match.')
      }
    } catch (e2) {
      setErr(e2.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="os-card os-auth" onSubmit={submit} noValidate>
      <div className="os-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => go('login')}>Log in</button>
        <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => go('signup')}>Create account</button>
      </div>
      {mode === 'signup' && (
        <>
          <label>Full name<input value={f.name} maxLength={60} autoComplete="name" onChange={set('name')} /></label>
          <label>Phone or WhatsApp<input value={f.phone} maxLength={20} inputMode="tel" autoComplete="tel" onChange={set('phone')} /></label>
        </>
      )}
      <label>Email<input type="email" value={f.email} autoComplete="email" onChange={set('email')} /></label>
      {mode !== 'forgot' && (
        <label>Password<input type="password" value={f.password} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} onChange={set('password')} /></label>
      )}
      {err && <p className="os-err" role="alert">{err}</p>}
      {msg && <p className="os-ok" role="status">{msg}</p>}
      <button type="submit" className="os-btn os-btn--brand" disabled={busy}>
        {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Log in'}
      </button>
      {mode === 'login' && <button type="button" className="os-link" onClick={() => go('forgot')}>Forgot your password?</button>}
      {mode === 'forgot' && <button type="button" className="os-link" onClick={() => go('login')}>Back to log in</button>}
    </form>
  )
}

function NewPassword({ onDone }) {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const save = async (e) => {
    e.preventDefault()
    if (pw.length < 8) return setErr('Choose a password of at least 8 characters.')
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) return setErr('Could not save the new password. Please try the link again.')
    onDone()
  }
  return (
    <form className="os-card os-auth" onSubmit={save}>
      <h2>Set a new password</h2>
      <label>New password<input type="password" value={pw} autoComplete="new-password" onChange={(e) => setPw(e.target.value)} /></label>
      {err && <p className="os-err" role="alert">{err}</p>}
      <button type="submit" className="os-btn os-btn--brand">Save password</button>
    </form>
  )
}

function BookForm({ onBooked }) {
  const [params] = useSearchParams()
  const first = courseBySlug(params.get('course'))
  const n = Number(params.get('class'))
  const [f, setF] = useState({ course: first?.slug || '', cls: first?.classes[n - 1] ? `${n}. ${first.classes[n - 1]}` : '', when: '', note: '' })
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)
  const course = courseBySlug(f.course)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value, ...(k === 'course' ? { cls: '' } : {}) })
  const book = async (e) => {
    e.preventDefault()
    setErr('')
    setOk('')
    if (!course) return setErr('Please choose a course.')
    setBusy(true)
    const r = await api('/api/bookings', { method: 'POST', body: { action: 'add', ...f } })
    setBusy(false)
    if (!r.ok) return setErr(r.error || 'Could not book. Please try again.')
    setOk(`Booked: ${course.title}. Your tutor has been told and will send you the class link when it starts.`)
    setF({ course: '', cls: '', when: '', note: '' })
    onBooked()
  }
  return (
    <form className="os-card" onSubmit={book} noValidate id="book">
      <h2>Book a session</h2>
      <div className="os-fields">
        <label>Course
          <select value={f.course} onChange={set('course')}>
            <option value="">Choose a course</option>
            {courses.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
          </select>
        </label>
        <label>Class
          <select value={f.cls} disabled={!course} onChange={set('cls')}>
            <option value="">Any class</option>
            {course?.classes.map((t, i) => <option key={t} value={`${i + 1}. ${t}`}>{i + 1}. {t}</option>)}
          </select>
        </label>
        <label className="os-wide">When suits you<input value={f.when} maxLength={60} placeholder="e.g. Weekdays after 6 pm" onChange={set('when')} /></label>
        <label className="os-wide">Anything your tutor should know (optional)<input value={f.note} maxLength={300} onChange={set('note')} /></label>
      </div>
      {err && <p className="os-err" role="alert">{err}</p>}
      {ok && <p className="os-ok" role="status">{ok}</p>}
      <button type="submit" className="os-btn os-btn--brand" disabled={busy}>{busy ? 'Booking…' : 'Book my session'}</button>
    </form>
  )
}

function Dashboard({ session }) {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const load = useCallback(() => {
    api('/api/me').then((r) => (r.ok ? setData(r) : setErr(r.error || 'Could not load your records.')))
  }, [])
  useEffect(() => { load() }, [load])
  const name = session.user.user_metadata?.full_name || session.user.email

  // progress: every course the student has booked, with its bookings and best exam result
  const progress = data ? [...new Set(data.bookings.map((b) => b.course_slug))].map((slug) => {
    const course = courseBySlug(slug)
    const mine = data.bookings.filter((b) => b.course_slug === slug)
    const tries = data.results.filter((r) => r.course_slug === slug)
    const best = tries.reduce((a, r) => (!a || r.score / r.total > a.score / a.total ? r : a), null)
    return { slug, title: course?.title || mine[0].course, total: course?.classes.length || 0, booked: mine.length, done: mine.filter((b) => b.status === 'done').length, best, tries: tries.length }
  }) : []

  return (
    <>
      <div className="os-tutor"><h1>Hello, {name.split(' ')[0]}</h1><button type="button" className="os-btn os-btn--plain" onClick={() => supabase.auth.signOut()}>Log out</button></div>
      {err && <p className="os-err" role="alert">{err}</p>}
      <div className="os-sched">
        <BookForm onBooked={load} />
        <div className="os-card">
          <h2>My bookings</h2>
          {!data ? <p className="os-hint">Loading…</p> : data.bookings.length ? (
            <ul className="os-mylist">
              {data.bookings.map((b) => (
                <li key={b.id}>
                  <span><b>{b.course}</b><small>{b.cls ? `Class ${b.cls}` : 'Any class'}{b.when_text ? `, ${b.when_text}` : ''}, booked {day(b.created_at)}</small></span>
                  <em className={`os-status os-status--${b.status}`}>{STATUS[b.status] || b.status}</em>
                </li>
              ))}
            </ul>
          ) : <p className="os-hint">No bookings yet. Book your first session here.</p>}
        </div>
      </div>
      <div className="os-card os-progress">
        <h2>My progress</h2>
        {!data ? <p className="os-hint">Loading…</p> : progress.length ? progress.map((p) => (
          <div className="os-prog" key={p.slug}>
            <div>
              <b>{p.title}</b>
              <small>{p.done} of {p.total} classes done, {p.booked} booked</small>
              <div className="os-bar" aria-hidden="true"><i style={{ width: `${p.total ? Math.min(100, (p.done / p.total) * 100) : 0}%` }} /></div>
            </div>
            <div className="os-prog__exam">
              {p.best ? <span className={p.best.passed ? 'os-pass' : 'os-fail'}>Final exam: {p.best.score}/{p.best.total} {p.best.passed ? 'Passed' : 'Not yet passed'}</span> : <span className="os-hint">Final exam not taken</span>}
              <Link className="os-btn os-btn--soft os-btn--sm" to={`/student/exam/${p.slug}`}>{p.tries ? 'Retake final exam' : 'Take final exam'}</Link>
            </div>
          </div>
        )) : <p className="os-hint">Your courses and final exam results will show here once you book.</p>}
      </div>
    </>
  )
}

export default function Student() {
  const { session, recovering, doneRecovering } = useSession()
  return (
    <section className="os-page">
      <div className="container">
        <Link to="/online_study" className="os-back">Back to courses</Link>
        {!supabase ? (
          <><h1>Student area</h1><p>Student accounts are being set up. Please check back soon.</p></>
        ) : session === undefined ? <p className="os-hint">Loading…</p>
          : recovering && session ? <NewPassword onDone={doneRecovering} />
          : session ? <Dashboard session={session} />
          : (
            <>
              <h1>Student area</h1>
              <p className="os-lead">Log in to book your sessions, follow your progress and take each course's final exam.</p>
              <AuthForms />
            </>
          )}
      </div>
    </section>
  )
}
