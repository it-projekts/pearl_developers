// Vercel function: passes to lesson rooms on LiveKit, and ending a class.
// Only the tutor can open (start) or end a class; students can join only while it is running.
// Environment variables in Vercel (Project → Settings → Environment Variables):
//   LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET  from your LiveKit Cloud project
//   TUTOR_PASSCODE                                    a private passcode only the tutor knows
// Called with POST and a JSON body so the passcode never appears in web addresses or logs:
//   { check: true, host }                      → is this the tutor passcode?
//   { room, name, host?, title?, mins? }       → a pass to the room (tutor opens it)
//   { end: true, room, host }                  → close the class for everyone
import { AccessToken } from 'livekit-server-sdk'
import { MAX_PEOPLE, ROOM, clip, isTutor, live, readBody } from './_shared.js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' })
  const lk = live()
  if (!lk) return res.status(503).json({ error: 'The live classroom is not set up yet.' })

  let body
  try { body = await readBody(req) } catch { return res.status(400).json({ error: 'Bad request.' }) }
  const room = String(body.room || '')
  const name = clip(body.name, 50) || 'Guest'
  const host = body.host ? String(body.host) : ''

  if (body.check) {
    if (!process.env.TUTOR_PASSCODE) return res.status(503).json({ error: 'The tutor passcode is not set up yet.' })
    return isTutor(host) ? res.status(200).json({ ok: true }) : res.status(401).json({ error: 'That passcode is not right.' })
  }

  if (!ROOM.test(room)) return res.status(400).json({ error: 'This lesson link is not valid.' })
  if (host && !isTutor(host)) return res.status(401).json({ error: 'That tutor passcode is not right.' })
  const tutor = Boolean(host)

  try {
    if (body.end) {
      if (!tutor) return res.status(403).json({ error: 'Only the tutor can end the class.' })
      await lk.rooms.deleteRoom(room).catch(() => {})
      return res.status(200).json({ ok: true })
    }

    if (tutor) {
      // the tutor opens the class (does nothing if it is already open); the details show in "Live now"
      const meta = JSON.stringify({ title: clip(body.title, 90) || 'Online class', mins: Math.max(0, Math.min(600, Number(body.mins) || 0)), startedAt: new Date().toISOString() })
      await lk.rooms.createRoom({ name: room, maxParticipants: MAX_PEOPLE, emptyTimeout: 10 * 60, metadata: meta }).catch(() => {})
    } else {
      // students may only join a class the tutor has started and is still running
      const [open] = await lk.rooms.listRooms([room])
      if (!open || !open.numParticipants) {
        return res.status(409).json({ error: 'This class has not started yet. You will get a WhatsApp message with the link when the tutor starts it.', waiting: true })
      }
    }

    const at = new AccessToken(lk.key, lk.secret, {
      identity: `${tutor ? 'tutor' : 'student'}-${name.replace(/[^\w .-]/g, '').slice(0, 30) || 'guest'}-${Math.random().toString(36).slice(2, 8)}`,
      name: tutor ? `${name} (Tutor)` : name,
      attributes: { role: tutor ? 'tutor' : 'student' },
      ttl: '4h',
    })
    // canUpdateOwnMetadata lets people raise and lower their hand
    at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true, canUpdateOwnMetadata: true, roomAdmin: tutor })
    return res.status(200).json({ url: lk.url, token: await at.toJwt(), tutor })
  } catch {
    return res.status(500).json({ error: 'Could not open the classroom. Please try again.' })
  }
}
