// Vercel function: class bookings, kept in Supabase.
//   GET                                          → the public queue (first names, course, preferred time)
//   POST { action: 'add', ... }  + student login → a student books a session; the tutor gets an email
//   POST { action: 'list', host }                → the tutor's full list (contact details included)
//   POST { action: 'status', host, id, status }  → the tutor marks a booking scheduled, done or cancelled
import { courses } from '../src/data/courses.js'
import { clip, db, isTutor, mailTutor, readBody, student } from './_shared.js'

const STATUSES = ['waiting', 'scheduled', 'done', 'cancelled']

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const sb = db()
  if (!sb) return res.status(503).json({ error: 'Booking is not set up yet. Please try again later.' })

  try {
    if (req.method === 'GET') {
      const { data, error } = await sb.from('bookings').select('id, student_name, course, cls, when_text, created_at')
        .in('status', ['waiting', 'scheduled']).order('created_at').limit(100)
      if (error) throw error
      return res.status(200).json({ queue: data.map((b) => ({ id: b.id, name: b.student_name.split(' ')[0], course: b.course, cls: b.cls, when: b.when_text, createdAt: b.created_at })) })
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use GET or POST.' })
    const body = await readBody(req)

    if (body.action === 'add') {
      const me = await student(req)
      if (!me) return res.status(401).json({ error: 'Please log in as a student to book.' })
      const course = courses.find((c) => c.slug === body.course)
      if (!course) return res.status(400).json({ error: 'Please choose a course.' })
      const cls = clip(body.cls, 120)
      if (cls && !course.classes.some((t, i) => cls === `${i + 1}. ${t}`)) return res.status(400).json({ error: 'Please choose a class from the list.' })
      const { count } = await sb.from('bookings').select('id', { count: 'exact', head: true }).eq('student_id', me.id).eq('status', 'waiting')
      if (count >= 5) return res.status(429).json({ error: 'You already have 5 bookings waiting. Please wait for your tutor to schedule them.' })
      const row = { student_id: me.id, student_name: me.name, email: me.email, phone: me.phone, course_slug: course.slug, course: course.title, cls, when_text: clip(body.when, 60), note: clip(body.note, 300) }
      const { data, error } = await sb.from('bookings').insert(row).select('id').single()
      if (error) throw error
      const mailed = await mailTutor(`New booking: ${course.title}${cls ? ` (class ${cls})` : ''}`, [
        ['Student', me.name], ['Email', me.email], ['Phone / WhatsApp', me.phone], ['Course', course.title], ['Class', cls || 'Any class'],
        ['When suits them', row.when_text], ['Note', row.note], ['Booked', new Date().toUTCString()],
      ])
      return res.status(200).json({ ok: true, id: data.id, mailed })
    }

    if (!isTutor(body.host)) return res.status(401).json({ error: 'Only the tutor can do that.' })
    if (body.action === 'list') {
      const { data, error } = await sb.from('bookings').select('*').order('created_at', { ascending: false }).limit(300)
      if (error) throw error
      return res.status(200).json({ bookings: data })
    }
    if (body.action === 'status') {
      if (!STATUSES.includes(body.status)) return res.status(400).json({ error: 'Unknown status.' })
      const { error } = await sb.from('bookings').update({ status: body.status }).eq('id', clip(body.id, 40))
      if (error) throw error
      return res.status(200).json({ ok: true })
    }
    return res.status(400).json({ error: 'Unknown action.' })
  } catch {
    return res.status(500).json({ error: 'Could not reach the bookings. Please try again.' })
  }
}
