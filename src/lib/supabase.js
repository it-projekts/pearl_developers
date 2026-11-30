// Student sign-in with Supabase. The URL and the "anon" key are public by design;
// all records are read and written through our own /api functions.
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY
export const supabase = url && anon ? createClient(url, anon) : null

// Call one of our /api functions as the signed-in student
export async function api(path, { method = 'GET', body } = {}) {
  const { data } = (await supabase?.auth.getSession()) || {}
  const token = data?.session?.access_token
  const r = await fetch(path, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await r.json().catch(() => ({}))
  return { ok: r.ok, status: r.status, ...json }
}
