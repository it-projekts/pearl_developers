import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { company } from '../data/site.js'
import { askPass, length, lessonUrl, loadLessons, readyText, saveTutorKey, startedText, tutorKey, when, whatsapp } from '../lib/lessons.js'

// the live room (LiveKit) is only downloaded when someone joins
const LiveRoom = lazy(() => import('../components/LiveRoom.jsx'))

const problems = {
  NotAllowedError: 'Your browser blocked the camera and microphone. Allow them from the icon beside the web address, then try again.',
  NotFoundError: 'No camera or microphone was found on this device.',
  NotReadableError: 'Another app is using your camera or microphone. Close it and try again.',
}
const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
const hd = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: 'user' }

// Camera + microphone, or whichever of the two works
async function openDevices() {
  if (!navigator.mediaDevices) throw Object.assign(new Error(), { name: 'Unsupported' })
  const get = (c) => navigator.mediaDevices.getUserMedia(c)
  try {
    return [await get({ audio, video: hd }), '']
  } catch (e) {
    if (e.name === 'NotAllowedError') throw e
    try {
      return [await get({ audio }), 'Camera unavailable. You can join with sound only.']
    } catch {
      try {
        return [await get({ video: hd }), 'Microphone unavailable. Others will not hear you.']
      } catch {
        throw e
      }
    }
  }
}

// Shown to the tutor during a class: the join link, ready to send on WhatsApp
function InvitePanel({ room, title, start, mins, before }) {
  const [copied, setCopied] = useState(false)
  const lesson = { room, title, start: start || new Date().toISOString(), mins }
  const everyone = loadLessons().find((l) => l.room === room)?.people || []
  const people = everyone.filter((p) => !/@/.test(p.contact))
  const mails = everyone.filter((p) => /@/.test(p.contact)).map((p) => p.contact)
  const text = startedText(lesson)
  const digits = (v) => { const d = v.replace(/D/g, ''); return d.startsWith('0') ? `256${d.slice(1)}` : d }
  const copy = async () => {
    try { await navigator.clipboard.writeText(lessonUrl(lesson)); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { window.prompt('Copy this link', lessonUrl(lesson)) }
  }
  return (
    <div className="os-invite">
      <div>
        {before ? <><b>Your class link.</b> Press “Start and join the class” below, then send this link. Students can join while the class runs (up to 5 people).</> : <><b>Your class is live.</b> Students join with this link while it runs (up to 5 people).</>}
        <code>{lessonUrl(lesson)}</code>
        <span className="os-code-tag">Class code: <b>{room.split('-').pop()}</b></span>
      </div>
      <div className="os-share">
        <button type="button" className="os-chip" onClick={copy}>{copied ? 'Link copied' : 'Copy link'}</button>
        <a className="os-chip os-chip--wa" href={whatsapp('', text)} target="_blank" rel="noreferrer">Notify on WhatsApp</a>
        <a className="os-chip" href={`mailto:${mails.map(encodeURIComponent).join(',')}?subject=${encodeURIComponent(`Online class: ${title}`)}&body=${encodeURIComponent(text)}`}>{mails.length ? `Email ${mails.length} ${mails.length === 1 ? 'person' : 'people'}` : 'Notify by email'}</a>
        {people.map((p) => <a key={p.contact} className="os-chip" href={whatsapp(digits(p.contact), text)} target="_blank" rel="noreferrer">WhatsApp {p.name}</a>)}
      </div>
    </div>
  )
}

export default function Classroom() {
  const { room } = useParams()
  const { hash } = useLocation()
  const info = new URLSearchParams(hash.slice(1))
  const testOnly = room === 'check'
  const valid = testOnly || /^pearl-[a-z0-9-]{10,60}$/.test(room)
  const title = testOnly ? 'Test your camera and sound' : (info.get('t') || 'Online lesson').slice(0, 90)
  const start = info.get('d') && !Number.isNaN(Date.parse(info.get('d'))) ? info.get('d') : null
  const mins = Number(info.get('m')) || 0

  const video = useRef(null)
  const bar = useRef(null)
  const stream = useRef(null)
  const stopMeter = useRef(() => {})
  const alive = useRef(true)
  const [state, setState] = useState('idle') // idle | asking | on | error
  const [msg, setMsg] = useState('')
  const [has, setHas] = useState({ cam: false, mic: false })
  const [cam, setCam] = useState(true)
  const [mic, setMic] = useState(true)
  const [name, setName] = useState('')
  const [joined, setJoined] = useState(false)
  const [quality, setQuality] = useState('')
  const [live, setLive] = useState(null) // { url, token } once the join pass arrives
  const [busy, setBusy] = useState(false)
  const [tutor, setTutor] = useState(() => Boolean(tutorKey())) // this device is signed in as the tutor
  const [waiting, setWaiting] = useState(false) // a student arrived before the tutor started the class

  const stop = useCallback(() => {
    stopMeter.current()
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }, [])
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; stop() }
  }, [stop])

  const turnOn = async () => {
    stop()
    setState('asking')
    setMsg('')
    let s, note
    try {
      [s, note] = await openDevices()
    } catch (e) {
      if (!alive.current) return
      setState('error')
      setMsg(problems[e.name] || 'This browser could not open your camera and microphone. Try Chrome or Edge.')
      return
    }
    if (!alive.current) {
      s.getTracks().forEach((t) => t.stop())
      return
    }
    stream.current = s
    const v = s.getVideoTracks()[0]
    const a = s.getAudioTracks()[0]
    const set = v?.getSettings()
    setHas({ cam: !!v, mic: !!a })
    setCam(!!v)
    setMic(!!a)
    setMsg(note)
    setQuality(set?.width ? `${set.width} × ${set.height}` : '')
    setState('on')
    if (video.current) {
      video.current.srcObject = s
      video.current.play().catch(() => {})
    }
    if (!a) return
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const an = ctx.createAnalyser()
    an.fftSize = 512
    ctx.createMediaStreamSource(s).connect(an)
    const buf = new Uint8Array(an.fftSize)
    let raf
    const tick = () => {
      an.getByteTimeDomainData(buf)
      let sum = 0
      for (const x of buf) sum += ((x - 128) / 128) ** 2
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, Math.sqrt(sum / buf.length) * 5)})`
      raf = requestAnimationFrame(tick)
    }
    tick()
    stopMeter.current = () => {
      cancelAnimationFrame(raf)
      ctx.close().catch(() => {})
      stopMeter.current = () => {}
    }
  }

  const flipCam = () => {
    stream.current?.getVideoTracks().forEach((t) => { t.enabled = !cam })
    setCam(!cam)
  }
  const flipMic = () => {
    stream.current?.getAudioTracks().forEach((t) => { t.enabled = !mic })
    setMic(!mic)
  }
  const chime = () => {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    ;[523, 659, 784].forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const t = ctx.currentTime + i * 0.22
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.03)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
      o.connect(g).connect(ctx.destination)
      o.start(t)
      o.stop(t + 0.4)
    })
    setTimeout(() => ctx.close().catch(() => {}), 1500)
  }

  // ask our server for a pass to this room, then open the live lesson right here
  const join = async () => {
    setBusy(true)
    setMsg('')
    try {
      const host = tutorKey()
      const data = await askPass({ room, name: name.trim() || (host ? 'Tutor' : 'Guest'), host: host || undefined, title, mins }) // topic and length show in Live now
      setWaiting(Boolean(data.waiting))
      if (data.status === 401 && host) saveTutorKey('') // a changed passcode: ask for it again on the start page
      if (!data.ok || !data.token) throw new Error(data.error || 'The live classroom is not available right now.')
      stop() // free the camera and microphone for the lesson
      setState('idle')
      setLive({ url: data.url, token: data.token, tutor: data.tutor })
      setJoined(true)
    } catch (e) {
      setMsg(e.message)
    } finally {
      setBusy(false)
    }
  }
  const [ended, setEnded] = useState(false)
  const leave = useCallback((why) => { setLive(null); setNote(''); setEnded(why === 'ended') }, [])
  // tutor only: close the class for everyone
  const endClass = useCallback(async () => {
    const r = await askPass({ end: true, room, host: tutorKey() }).catch(() => ({ ok: false }))
    return r.ok
  }, [room])
  // stable handlers so the live room is not rebuilt when this page redraws
  const [note, setNote] = useState('')
  const roomError = useCallback((e) => {
    // camera or microphone trouble is not a lost connection: stay in the lesson and say what happened
    if (/^(NotFound|NotAllowed|NotReadable|Overconstrained|Abort)Error$/.test(e?.name || '') || /device|permission/i.test(e?.message || '')) {
      setNote(problems[e.name] || 'Your camera or microphone could not start. You can still watch, listen and chat.')
      return
    }
    setLive(null)
    setMsg(e?.message ? `The connection dropped: ${e.message}` : 'The connection dropped.')
  }, [])
  // a missing camera or microphone should not end the lesson: you can still watch, listen and chat
  const deviceError = useCallback((failure) => { if (failure) setNote('Your camera or microphone could not start. You can still watch, listen and chat.') }, [])
  // what the lesson starts with: what worked in the check, or try both if the check was skipped
  const micOn = has.mic || state !== 'on' ? mic : false
  const camOn = has.cam || state !== 'on' ? cam : false

  if (!valid) {
    return (
      <section className="os-page">
        <div className="container">
          <h1>This lesson link is not valid</h1>
          <p>Ask the person who invited you to send it again.</p>
          <Link to="/online_study" className="os-btn os-btn--brand">See the courses</Link>
        </div>
      </section>
    )
  }
  return (
    <section className="os-page">
      <div className="container">
        <Link to="/online_study" className="os-back">Back to courses</Link>
        <h1>{title}</h1>
        {start && <p className="os-when">{when(start)}, {length(mins)}</p>}
        {tutor && !live && !testOnly && (
          <>
            <p className="os-asTutor">This device is signed in as the tutor, so you see the class link and End class. Students never see these. <button type="button" onClick={() => { saveTutorKey(''); setTutor(false) }}>Sign out to join as a student</button></p>
            <InvitePanel room={room} title={title} start={start} mins={mins} before />
          </>
        )}
        {live ? (
          <>
          {note && <p className="os-err os-note" role="status">{note}</p>}
          {live.tutor && <InvitePanel room={room} title={title} start={start} mins={mins} />}
          <Suspense fallback={<div className="os-room os-room--wait"><p role="status">Opening the classroom…</p></div>}>
            <LiveRoom url={live.url} token={live.token} mic={micOn} cam={camOn} tutor={live.tutor} onEnd={endClass} onLeave={leave} onError={roomError} onDevice={deviceError} />
          </Suspense>
          </>
        ) : (
          <div className="os-lobby">
            <div className="os-screen">
              <video ref={video} muted playsInline className={state === 'on' && cam ? '' : 'is-off'} />
              {state !== 'on' && (
                <div className="os-screen__msg">
                  <p role="status">{state === 'error' ? msg : state === 'asking' ? 'Choose Allow when your browser asks.' : ended ? 'The class has ended. Thank you for joining!' : joined ? 'You left the lesson. Press Join lesson to go back in.' : 'See and hear yourself before you join.'}</p>
                  {state !== 'asking' && <button type="button" className="os-btn os-btn--white" onClick={turnOn}>{state === 'error' ? 'Try again' : 'Turn on camera and microphone'}</button>}
                </div>
              )}
              {state === 'on' && !cam && <div className="os-screen__msg"><p>Your camera is off.</p></div>}
              {state === 'on' && cam && quality && <span className="os-quality">{quality}</span>}
            </div>
            <div className="os-card os-checks">
              {!testOnly && (
                <div className="os-joinbox">
                  <h2>{tutor ? 'Start the class' : 'Join the class'}</h2>
                  <label>Your name<input value={name} maxLength={50} autoComplete="name" onChange={(e) => setName(e.target.value)} /></label>
                  {msg && state !== 'on' && state !== 'error' && <p className="os-err" role="alert">{msg}</p>}
                  <button type="button" className="os-btn os-btn--brand" onClick={join} disabled={busy}>{busy ? 'Joining…' : tutor ? 'Start and join the class' : 'Join lesson'}</button>
                  {waiting && <a className="os-btn os-btn--soft" href={whatsapp(company.whatsapp, readyText(title))} target="_blank" rel="noreferrer">Tell the tutor I'm ready</a>}
                  <p className="os-hint">Inside the class: raise your hand, share your screen, chat{tutor ? ' and end the class' : ''} from the bars above and below the video. Up to 5 people.</p>
                </div>
              )}
              <h2>Check your setup</h2>
              {state === 'on' && (
                <>
                  {msg && <p className="os-err" role="status">{msg}</p>}
                  <div className="os-row">
                    <button type="button" className="os-btn os-btn--soft" disabled={!has.cam} onClick={flipCam}>{cam ? 'Turn camera off' : 'Turn camera on'}</button>
                    <button type="button" className="os-btn os-btn--soft" disabled={!has.mic} onClick={flipMic}>{mic ? 'Mute microphone' : 'Unmute microphone'}</button>
                  </div>
                  <div className="os-meter"><span>Speak to test your microphone</span><div><i ref={bar} /></div></div>
                </>
              )}
              <button type="button" className="os-btn os-btn--soft" onClick={chime}>Play test sound</button>
              <details className="os-tips">
                <summary>For a clear picture and sound</summary>
                <ul>
                  <li>Use headphones to stop echo.</li>
                  <li>Face a window or lamp.</li>
                  <li>Sit near your router and close other downloads.</li>
                  <li>If the connection is weak, turn your camera off first.</li>
                </ul>
              </details>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
