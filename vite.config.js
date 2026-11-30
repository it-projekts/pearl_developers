import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// In development, answer /api/token with the same code Vercel runs (api/token.js),
// using the LiveKit keys from a local .env.local file.
function devApi() {
  return {
    name: 'dev-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv('development', process.cwd(), 'LIVEKIT_'))
      server.middlewares.use('/api/token', async (req, res) => {
        const { default: handler } = await server.ssrLoadModule('/api/token.js')
        const query = Object.fromEntries(new URL(req.url, 'http://x').searchParams)
        let code = 200
        const reply = {
          setHeader: (k, v) => res.setHeader(k, v),
          status: (c) => { code = c; return reply },
          json: (body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)) },
        }
        await handler(Object.assign(req, { query }), reply)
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
