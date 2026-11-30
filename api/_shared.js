// Shared helpers for the /api functions. Files starting with "_" are not
// published as their own address on Vercel.
import { timingSafeEqual } from 'node:crypto'
import { RoomServiceClient } from 'livekit-server-sdk'
import { createClient } from '@supabase/supabase-js'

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

export const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n)

// ── Supabase (student accounts, bookings, exam results) ─────
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are server-only. Returns null until they are set.
let admin = null
export function db() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  admin ||= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  return admin
}

// The signed-in student, from the "Authorization: Bearer <token>" header, or null
export async function student(req) {
  const sb = db()
  const token = String(req.headers?.authorization || '').replace(/^Bearer\s+/i, '')
  if (!sb || !token) return null
  const { data, error } = await sb.auth.getUser(token)
  if (error || !data?.user) return null
  const u = data.user
  return { id: u.id, email: u.email, name: clip(u.user_metadata?.full_name, 60) || u.email, phone: clip(u.user_metadata?.phone, 20) }
}

// ── Email to the tutor (Resend) ─────────────────────────────
// RESEND_API_KEY and TUTOR_EMAIL. MAIL_FROM is optional: until you verify your own domain in
// Resend, it must stay "onboarding@resend.dev", which can only send to your Resend account's email.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
export async function mailTutor(subject, lines) {
  const key = process.env.RESEND_API_KEY, to = process.env.TUTOR_EMAIL
  if (!key || !to) return false
  const from = process.env.MAIL_FROM || 'Pearl Developers <onboarding@resend.dev>'
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">${lines.map(([k, v]) => `<p style="margin:0 0 6px"><b>${esc(k)}:</b> ${esc(v || '-')}</p>`).join('')}</div>`
  const text = lines.map(([k, v]) => `${k}: ${v || '-'}`).join('\n')
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [to], subject, html, text }) })
    return r.ok
  } catch {
    return false
  }
}
