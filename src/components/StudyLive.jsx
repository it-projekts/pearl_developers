// Study Online: classes running right now, booking a session, and the booking queue.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { length } from '../lib/lessons.js'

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
  const [down, setDown] = useState(false) // the database is not connected yet
  useEffect(() => {
    fetch('/api/bookings').then(async (r) => {
      if (r.status === 503) { setDown(true); setQueue([]); return }
      const d = await r.json()
      setQueue(d.queue || [])
    }).catch(() => setQueue([]))
  }, [])

  return (
    <div className="os-book">
      <div className="os-panel" id="book">
        <h2>Book a session</h2>
        <p className="os-hint">Create a free student account, then book any course or class. Your tutor is told at once, and you can follow your progress and take each course’s final exam.</p>
        <div className="os-row">
          <Link className="os-btn os-btn--brand" to="/student">Log in to book</Link>
          <Link className="os-btn os-btn--soft" to="/student">Create an account</Link>
        </div>
      </div>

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
