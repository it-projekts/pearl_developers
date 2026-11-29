// Renders a seamless loop of flowing iridescent "pearl silk" for the footer wordmark
// and pipes raw frames into ffmpeg. Usage: node scripts/wordmark-video.cjs public/footer-wordmark.mp4
const { spawn } = require('child_process')
const out = process.argv[2]
const W = 2000, H = 140, FPS = 30, SECS = 10, N = FPS * SECS
const TAU = Math.PI * 2

// cyclic pearl palette: mint, teal, lilac, pink, white-gold, back to mint
const stops = ['#5fd6bf', '#2f9fb0', '#7c6fe0', '#b6a5ea', '#ffc6e2', '#fff1d6', '#9fe3d4', '#5fd6bf'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255))
const pal = (t) => {
  t = ((t % 1) + 1) % 1
  const f = t * (stops.length - 1), i = Math.floor(f), k = f - i, s = k * k * (3 - 2 * k)
  const a = stops[i], b = stops[i + 1]
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]
}

// sparkles at fixed spots, each twinkling a whole number of times per loop
let seed = 11
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const sparks = Array.from({ length: 170 }, () => ({ x: rnd() * W, y: rnd() * H, k: 1 + Math.floor(rnd() * 3), ph: rnd() * TAU, r: 1.2 + rnd() * 2.2 }))

const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out], { stdio: ['pipe', 'inherit', 'inherit'] })

const buf = Buffer.alloc(W * H * 3)
const img = new Float32Array(W * H * 3)
;(async () => {
  for (let n = 0; n < N; n++) {
    const th = (TAU * n) / N // loop phase: every moving term uses whole multiples of it
    const loop = n / N
    for (let py = 0; py < H; py++) {
      const y = py / H
      for (let px = 0; px < W; px++) {
        const x = (px / W) * 14
        // domain-warped flow, like silk being pulled sideways
        const wx = x + 0.55 * Math.sin(2.6 * y + 0.45 * x + th) + 0.25 * Math.sin(1.1 * x - 3 * y - 2 * th)
        const wy = y + 0.35 * Math.sin(0.8 * x + th + 1.7) + 0.12 * Math.sin(2.3 * x + 3 * th)
        const v = Math.sin(1.25 * wx + 3.2 * wy - th) + 0.6 * Math.sin(0.7 * wx - 4.1 * wy + 2 * th + 0.8) + 0.35 * Math.sin(2.9 * wx + 1.3 * wy - 3 * th)
        // colours drift along the word, one full turn of the palette per loop
        let [r, g, b] = pal(v * 0.18 + x * 0.045 - loop)
        // silk sheen: bright creases and soft darker folds
        const crease = Math.cos(v * 3.1)
        const shade = 0.84 + 0.26 * crease + 0.22 * Math.pow(Math.max(0, crease), 12)
        // one bright light sweep crosses the word each loop
        const sx = -2 + loop * 18
        const d = x + 2.2 * (y - 0.5) - sx
        const sweep = 0.42 * Math.exp(-d * d * 1.6)
        const i = (py * W + px) * 3
        img[i] = r * shade + sweep
        img[i + 1] = g * shade + sweep
        img[i + 2] = b * shade + sweep * 0.95
      }
    }
    // twinkles: a soft glow and a four-point star
    for (const s of sparks) {
      const a = Math.pow(Math.max(0, Math.sin(th * s.k + s.ph)), 14)
      if (a < 0.02) continue
      const R = Math.ceil(s.r * 6)
      for (let dy = -R; dy <= R; dy++) {
        const yy = Math.round(s.y + dy)
        if (yy < 0 || yy >= H) continue
        for (let dx = -R; dx <= R; dx++) {
          const xx = Math.round(s.x + dx)
          if (xx < 0 || xx >= W) continue
          const glow = Math.exp(-(dx * dx + dy * dy) / (s.r * s.r * 1.4))
          const star = Math.exp(-Math.abs(dy) / 0.7) * Math.exp(-Math.abs(dx) / (s.r * 2)) + Math.exp(-Math.abs(dx) / 0.7) * Math.exp(-Math.abs(dy) / (s.r * 2))
          const add = a * (glow * 0.9 + star * 0.7)
          const i = (yy * W + xx) * 3
          img[i] += add
          img[i + 1] += add
          img[i + 2] += add
        }
      }
    }
    for (let i = 0; i < img.length; i++) buf[i] = Math.max(0, Math.min(255, Math.round(Math.pow(Math.min(1.4, img[i]) / 1.4 * 1.4, 1) * 255 / 1.0 > 255 ? 255 : img[i] * 255)))
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r))
    if (n % 60 === 0) process.stderr.write(`frame ${n}/${N}\n`)
  }
  ff.stdin.end()
})()
