import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// In development, answer /api/<name> with the same code Vercel runs (api/<name>.js),
// using the keys from a local .env.local file.
function devApi() {
  return {
    name: 'dev-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv('development', process.cwd(), ['LIVEKIT_', 'TUTOR_', 'SUPABASE_', 'VITE_SUPABASE_', 'RESEND_', 'MAIL_']))
      server.middlewares.use('/api', async (req, res, next) => {
        const name = (req.url || '').split('?')[0].split('/').filter(Boolean)[0] || ''
        if (!/^[a-z]+$/.test(name)) return next()
        let handler
        try { ({ default: handler } = await server.ssrLoadModule(`/api/${name}.js`)) } catch { return next() }
        let code = 200
        const reply = {
          setHeader: (k, v) => res.setHeader(k, v),
          status: (c) => { code = c; return reply },
          json: (body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)) },
        }
        await handler(req, reply) // the handlers read the JSON body themselves
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), devApi()],
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three', '@react-three/fiber', '@react-three/drei'],
          vendor: ['react', 'react-dom', 'react-router-dom', 'framer-motion'],
        },
      },
    },
  },
})
