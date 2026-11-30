// Vercel function: the classes running right now, for the "Live now" list on Study Online.
// Each class comes with its join link and short code, so visitors can join from "Live now".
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
        const title = m.title || 'Online class'
        const path = `/online_study/class/${r.name}#${new URLSearchParams({ t: title, m: String(m.mins || 0) })}`
        return { title, mins: m.mins || 0, startedAt: m.startedAt || null, seatsLeft: Math.max(0, MAX_PEOPLE - 1 - r.numParticipants), path, code: r.name.split('-').pop() }
      })
      .sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)))
    return res.status(200).json({ classes })
  } catch {
    return res.status(200).json({ classes: [], error: 'Could not load the live classes.' })
  }
}
