// Vercel function: the booking queue for online classes.
//   GET                                   → the public queue (first names, course, preferred time)
//   POST { action: 'add', ... }           → a visitor books a session
//   POST { action: 'list', host }         → the tutor's full queue (with WhatsApp numbers)
//   POST { action: 'remove', host, id }   → the tutor removes a booking
// Needs an Upstash Redis store connected in Vercel (Storage → Upstash for Redis).
import { randomBytes } from 'node:crypto'
import { clip, isTutor, readBody, store } from './_shared.js'

const KEY = 'pearl:bookings'
const MAX = 200 // a full queue refuses new bookings instead of growing without end

const all = async (db) => {
  const flat = (await db('HGETALL', KEY)) || []
  const list = []
  for (let i = 1; i < flat.length; i += 2) { try { list.push(JSON.parse(flat[i])) } catch { /* skip */ } }
  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const db = store()
  if (!db) return res.status(503).json({ error: 'Booking is not set up yet. Please book on WhatsApp for now.' })

  try {
    if (req.method === 'GET') {
      const list = await all(db)
      return res.status(200).json({ queue: list.map((b) => ({ id: b.id, name: b.name.split(' ')[0], course: b.course, cls: b.cls, when: b.when, createdAt: b.createdAt })) })
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use GET or POST.' })

    const body = await readBody(req)
    if (body.action === 'add') {
      if (body.website) return res.status(200).json({ ok: true }) // filled only by spam robots
      const b = { id: randomBytes(6).toString('hex'), name: clip(body.name, 60), phone: clip(body.phone, 20), course: clip(body.course, 80), cls: clip(body.cls, 120), when: clip(body.when, 60), note: clip(body.note, 300), createdAt: new Date().toISOString() }
      if (!b.name || !b.course) return res.status(400).json({ error: 'Please give your name and choose a course.' })
      if (b.phone.replace(/\D/g, '').length < 9) return res.status(400).json({ error: 'Please give a WhatsApp number we can reach.' })
      if ((await db('HLEN', KEY)) >= MAX) return res.status(429).json({ error: 'The queue is full right now. Please message us on WhatsApp.' })
      await db('HSET', KEY, b.id, JSON.stringify(b))
      return res.status(200).json({ ok: true, id: b.id })
    }

    if (!isTutor(body.host)) return res.status(401).json({ error: 'Only the tutor can see the full queue.' })
    if (body.action === 'list') return res.status(200).json({ queue: await all(db) })
    if (body.action === 'remove') {
      await db('HDEL', KEY, clip(body.id, 20))
      return res.status(200).json({ ok: true })
    }
    return res.status(400).json({ error: 'Unknown action.' })
  } catch {
    return res.status(500).json({ error: 'Could not reach the booking queue. Please try again.' })
  }
}
