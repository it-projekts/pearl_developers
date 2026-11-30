// Shared helpers for the /api functions. Files starting with "_" are not
// published as their own address on Vercel.
import { timingSafeEqual } from 'node:crypto'
import { RoomServiceClient } from 'livekit-server-sdk'

export const ROOM = /^pearl-[a-z0-9-]{10,60}$/ // same rule as the lesson links
export const MAX_PEOPLE = 6 // up to 5 in a lesson, plus one spare seat for a reconnect

export const live = () => {
  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env
  if (!url || !key || !secret) return null
  return { url, key, secret, rooms: new RoomServiceClient(url.replace(/^ws/, 'http'), key, secret) }
}

// Is this the tutor passcode? (compared in constant time)
export const isTutor = (given) => {
  const real = process.env.TUTOR_PASSCODE
  if (!real || !given) return false
  const x = Buffer.from(String(given)), y = Buffer.from(real)
  return x.length === y.length && timingSafeEqual(x, y)
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}')
  let raw = ''
  for await (const chunk of req) raw += chunk
  return JSON.parse(raw || '{}')
}

// Upstash Redis over plain HTTPS (added in Vercel under Storage → Upstash for Redis).
// Returns null when no store is connected yet.
export function store() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  return async (...command) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(command) })
    const data = await r.json()
    if (!r.ok || data.error) throw new Error(data.error || 'store error')
    return data.result
  }
}

export const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n)
