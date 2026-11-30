// Vercel function: hands out a short-lived pass to one lesson room on LiveKit.
// Only the tutor can open (start) a class; students can join only while it is running.
// Environment variables in Vercel (Project → Settings → Environment Variables):
//   LIVEKIT_URL         e.g. wss://your-project.livekit.cloud
//   LIVEKIT_API_KEY
//   LIVEKIT_API_SECRET
//   TUTOR_PASSCODE      a private passcode only the tutor knows (12+ characters)
// Called with POST and a JSON body { room, name, host? } so the passcode never appears in web addresses or logs.
import { timingSafeEqual } from 'node:crypto'
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk'

const ROOM = /^pearl-[a-z0-9-]{10,60}$/ // same rule as the lesson links
const MAX_PEOPLE = 6 // up to 5 in a lesson, plus one spare seat for a reconnect

const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b))
  return x.length === y.length && timingSafeEqual(x, y)
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}')
  let raw = ''
  for await (const chunk of req) raw += chunk
  return JSON.parse(raw || '{}')
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' })

  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret, TUTOR_PASSCODE: passcode } = process.env
  if (!url || !key || !secret) return res.status(503).json({ error: 'The live classroom is not set up yet.' })

  let body
  try { body = await readBody(req) } catch { return res.status(400).json({ error: 'Bad request.' }) }
  const room = String(body.room || '')
  const name = String(body.name || '').trim().slice(0, 50) || 'Guest'
  const host = body.host ? String(body.host) : ''

  // "check" only confirms a tutor passcode (used by the tutor's start page)
  if (body.check) {
    if (!passcode) return res.status(503).json({ error: 'The tutor passcode is not set up yet.' })
    return same(host, passcode) ? res.status(200).json({ ok: true }) : res.status(401).json({ error: 'That passcode is not right.' })
  }

  if (!ROOM.test(room)) return res.status(400).json({ error: 'This lesson link is not valid.' })
  if (host && (!passcode || !same(host, passcode))) return res.status(401).json({ error: 'That tutor passcode is not right.' })
  const isTutor = Boolean(host)

  try {
    const rooms = new RoomServiceClient(url.replace(/^ws/, 'http'), key, secret)
    if (isTutor) {
      // the tutor opens the class (does nothing if it is already open)
      await rooms.createRoom({ name: room, maxParticipants: MAX_PEOPLE, emptyTimeout: 10 * 60 }).catch(() => {})
    } else {
      // students may only join a class the tutor has started and is still running
      const [open] = await rooms.listRooms([room])
      if (!open || !open.numParticipants) {
        return res.status(409).json({ error: 'This class has not started yet. You will get a WhatsApp message with the link when the tutor starts it.', waiting: true })
      }
    }

    const at = new AccessToken(key, secret, {
      identity: `${isTutor ? 'tutor' : 'student'}-${name.replace(/[^\w .-]/g, '').slice(0, 30) || 'guest'}-${Math.random().toString(36).slice(2, 8)}`,
      name: isTutor ? `${name} (Tutor)` : name,
      ttl: '4h',
    })
    at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true, roomAdmin: isTutor })
    return res.status(200).json({ url, token: await at.toJwt(), tutor: isTutor })
  } catch {
    return res.status(500).json({ error: 'Could not open the classroom. Please try again.' })
  }
}
