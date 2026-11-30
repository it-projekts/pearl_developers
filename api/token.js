// Vercel function: hands out a short-lived pass to join one lesson room on LiveKit.
// Needs three environment variables in Vercel (Project → Settings → Environment Variables):
//   LIVEKIT_URL         e.g. wss://your-project.livekit.cloud
//   LIVEKIT_API_KEY
//   LIVEKIT_API_SECRET
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk'

const ROOM = /^pearl-[a-z0-9-]{10,60}$/ // same rule as the lesson links
const MAX_PEOPLE = 6 // up to 5 in a lesson, plus one spare seat for a reconnect

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') return res.status(405).json({ error: 'Use GET.' })

  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env
  if (!url || !key || !secret) return res.status(503).json({ error: 'The live classroom is not set up yet.' })

  const room = String(req.query.room || '')
  const name = String(req.query.name || '').trim().slice(0, 50) || 'Guest'
  if (!ROOM.test(room)) return res.status(400).json({ error: 'This lesson link is not valid.' })

  try {
    // make sure the room exists with a seat limit (does nothing if it is already open)
    const rooms = new RoomServiceClient(url.replace(/^ws/, 'http'), key, secret)
    await rooms.createRoom({ name: room, maxParticipants: MAX_PEOPLE, emptyTimeout: 10 * 60 }).catch(() => {})

    const at = new AccessToken(key, secret, {
      identity: `${name.replace(/[^\w .-]/g, '').slice(0, 30) || 'guest'}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      ttl: '4h',
    })
    at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true })
    return res.status(200).json({ url, token: await at.toJwt() })
  } catch {
    return res.status(500).json({ error: 'Could not open the classroom. Please try again.' })
  }
}
