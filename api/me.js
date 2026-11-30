// Vercel function: a signed-in student's own bookings and exam results (their progress).
import { db, student } from './_shared.js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') return res.status(405).json({ error: 'Use GET.' })
  const sb = db()
  if (!sb) return res.status(503).json({ error: 'Student accounts are not set up yet.' })
  const me = await student(req)
  if (!me) return res.status(401).json({ error: 'Please log in.' })
  try {
    const [b, r] = await Promise.all([
      sb.from('bookings').select('id, course_slug, course, cls, when_text, status, created_at').eq('student_id', me.id).order('created_at', { ascending: false }),
      sb.from('exam_results').select('course_slug, course, score, total, passed, taken_at').eq('student_id', me.id).order('taken_at', { ascending: false }),
    ])
    if (b.error || r.error) throw b.error || r.error
    return res.status(200).json({ me, bookings: b.data, results: r.data })
  } catch {
    return res.status(500).json({ error: 'Could not load your records. Please try again.' })
  }
}
