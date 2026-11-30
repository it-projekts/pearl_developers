// Vercel function: the classes running right now, for the "Live now" list on Study Online.
// Shows topic, start time and free places only, never the join link.
import { MAX_PEOPLE, ROOM, live } from './_shared.js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=15')
  if (req.method !== 'GET') return res.status(405).json({ error: 'Use GET.' })
  const lk = live()
  if (!lk) return res.status(200).json({ classes: [] })
  try {
    const rooms = await lk.rooms.listRooms()
    const classes = rooms
      .filter((r) => ROOM.test(r.name) && r.numParticipants > 0)
      .map((r) => {
        let m = {}
        try { m = JSON.parse(r.metadata || '{}') } catch { /* no details */ }
        return { title: m.title || 'Online class', mins: m.mins || 0, startedAt: m.startedAt || null, seatsLeft: Math.max(0, MAX_PEOPLE - 1 - r.numParticipants) }
      })
      .sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)))
    return res.status(200).json({ classes })
  } catch {
    return res.status(200).json({ classes: [], error: 'Could not load the live classes.' })
  }
}
