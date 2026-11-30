// A course's final exam for a signed-in student. Marked on the server.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, supabase } from '../lib/supabase.js'

export default function Exam() {
  const { slug } = useParams()
  const [exam, setExam] = useState(null)
  const [err, setErr] = useState('')
  const [answers, setAnswers] = useState([])
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!supabase) return setErr('Exams are being set up. Please check back soon.')
    api('/api/exam', { method: 'POST', body: { action: 'questions', course: slug } }).then((r) => {
      if (!r.ok) return setErr(r.status === 401 ? 'Please log in as a student to take this exam.' : r.error || 'Could not load the exam.')
      setExam(r)
      setAnswers(Array(r.questions.length).fill(null))
    })
  }, [slug])

  const left = answers.filter((a) => a === null).length
  const submit = async (e) => {
    e.preventDefault()
    if (left) return setErr(`Please answer every question (${left} left).`)
    if (!window.confirm('Submit your answers now?')) return
    setBusy(true)
    setErr('')
    const r = await api('/api/exam', { method: 'POST', body: { action: 'submit', course: slug, answers } })
    setBusy(false)
    if (!r.ok) return setErr(r.error || 'Could not submit. Please try again.')
    setResult(r)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const retake = () => { setResult(null); setAnswers(Array(exam.questions.length).fill(null)) }

  return (
    <section className="os-page">
      <div className="container os-exam">
        <Link to="/student" className="os-back">Back to my progress</Link>
        <h1>{exam ? `${exam.course}: final exam` : 'Final exam'}</h1>
        {err && <p className="os-err" role="alert">{err}</p>}
        {err && /log in/i.test(err) && <Link className="os-btn os-btn--brand" to="/student">Log in</Link>}

        {result ? (
          <div className={`os-card os-result ${result.passed ? 'is-pass' : 'is-fail'}`} role="status">
            <h2>{result.passed ? 'You passed!' : 'Not passed yet'}</h2>
            <p className="os-score">{result.score} / {result.total} ({Math.round((result.score / result.total) * 100)}%)</p>
            <p>{result.passed ? 'Well done. Your result is saved in your progress.' : `You need ${Math.ceil(exam.pass * result.total)} correct answers to pass. Review the classes and try again.`}</p>
            {result.wrong.length > 0 && <p className="os-hint">Questions to review: {result.wrong.join(', ')}</p>}
            <div className="os-row">
              <Link className="os-btn os-btn--brand" to="/student">See my progress</Link>
              <button type="button" className="os-btn os-btn--soft" onClick={retake}>Take it again</button>
            </div>
          </div>
        ) : exam && (
          <form onSubmit={submit} noValidate>
            <p className="os-lead">{exam.questions.length} questions. Choose one answer for each. You pass with {Math.round(exam.pass * 100)}% or more, and you can retake it.</p>
            <ol className="os-questions">
              {exam.questions.map((q, i) => (
                <li key={i} className="os-card">
                  <fieldset>
                    <legend>{q.q}</legend>
                    {q.options.map((o, j) => (
                      <label key={j} className={`os-opt${answers[i] === j ? ' is-on' : ''}`}>
                        <input type="radio" name={`q${i}`} checked={answers[i] === j} onChange={() => setAnswers(answers.map((a, k) => (k === i ? j : a)))} />
                        <span>{o}</span>
                      </label>
                    ))}
                  </fieldset>
                </li>
              ))}
            </ol>
            <div className="os-submitbar">
              <span>{left ? `${left} left to answer` : 'All answered'}</span>
              <button type="submit" className="os-btn os-btn--brand" disabled={busy}>{busy ? 'Marking…' : 'Submit answers'}</button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
