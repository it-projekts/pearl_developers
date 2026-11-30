// Vercel function: a course's final exam, for signed-in students who booked that course.
//   POST { action: 'questions', course } → the questions, without the answers
//   POST { action: 'submit', course, answers: [index, ...] } → marked here, saved, score returned
// The tutor sees every result through { action: 'results', host }.
import { courses } from '../src/data/courses.js'
import { exams } from './_exams.js'
import { db, isTutor, readBody, student } from './_shared.js'

export const PASS_MARK = 0.6 // 60% or more passes

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' })
  const sb = db()
  if (!sb) return res.status(503).json({ error: 'Exams are not set up yet.' })
  let body
  try { body = await readBody(req) } catch { return res.status(400).json({ error: 'Bad request.' }) }

  try {
    if (body.action === 'results') {
      if (!isTutor(body.host)) return res.status(401).json({ error: 'Only the tutor can see all results.' })
      const { data, error } = await sb.from('exam_results').select('*').order('taken_at', { ascending: false }).limit(300)
      if (error) throw error
      return res.status(200).json({ results: data })
    }

    const me = await student(req)
    if (!me) return res.status(401).json({ error: 'Please log in as a student.' })
    const course = courses.find((c) => c.slug === body.course)
    const questions = exams[body.course]
    if (!course || !questions?.length) return res.status(404).json({ error: 'This course has no final exam yet.' })
    const { count } = await sb.from('bookings').select('id', { count: 'exact', head: true }).eq('student_id', me.id).eq('course_slug', course.slug).neq('status', 'cancelled')
    if (!count) return res.status(403).json({ error: 'Book this course first. Its final exam opens once you have booked it.' })

    if (body.action === 'questions') {
      return res.status(200).json({ course: course.title, pass: PASS_MARK, questions: questions.map(([q, options]) => ({ q, options })) })
    }
    if (body.action === 'submit') {
      const answers = Array.isArray(body.answers) ? body.answers : []
      if (answers.length !== questions.length || answers.some((a) => ![0, 1, 2, 3].includes(a))) return res.status(400).json({ error: 'Please answer every question.' })
      const wrong = []
      questions.forEach(([, , right], i) => { if (answers[i] !== right) wrong.push(i + 1) })
      const score = questions.length - wrong.length
      const passed = score / questions.length >= PASS_MARK
      const { error } = await sb.from('exam_results').insert({ student_id: me.id, student_name: me.name, email: me.email, course_slug: course.slug, course: course.title, score, total: questions.length, passed })
      if (error) throw error
      // the numbers of the questions missed, but not the right answers, so the exam stays fair for retakes
      return res.status(200).json({ score, total: questions.length, passed, wrong })
    }
    return res.status(400).json({ error: 'Unknown action.' })
  } catch {
    return res.status(500).json({ error: 'Could not load the exam. Please try again.' })
  }
}
