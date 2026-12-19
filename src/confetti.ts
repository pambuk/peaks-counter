/*
 * Pixel confetti. One full-screen canvas drawn at a quarter of the screen's
 * resolution and scaled up with `image-rendering: pixelated`, so every piece
 * is a crisp, chunky block that matches the rest of the pixel theme. Pieces
 * "tumble" by switching between a few tiny bitmap shapes instead of rotating
 * smoothly, and the animation ticks at 30 fps for a slightly retro feel.
 * No dependencies; the canvas is removed again when the last piece is gone.
 */

const CELL = 4 // CSS pixels per confetti pixel
const FRAME_MS = 1000 / 30

// Pieces cycle through these frames to fake a spin: wide, square, tall, square.
const SHAPES: [number, number][][] = [
  [[0, 0], [1, 0]],
  [[0, 0]],
  [[0, 0], [0, 1]],
  [[0, 0]],
]
// A few pieces are little plus-shaped sparkles instead.
const SPARKLE: [number, number][] = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]

// Palette taken from the app theme: sky blue, meadow green, sun gold, snow, flag red.
const COLORS = ['#e8b030', '#ffd65a', '#3b9a57', '#6ea6e4', '#ffffff', '#e0503a', '#b06ee4']
const GOLD = ['#e8b030', '#ffd65a', '#fff2b0', '#9a6a08', '#ffffff']

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  color: string
  frame: number
  spin: number
  sparkle: boolean
  life: number
}

let canvas: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
let pieces: Piece[] = []
let raf = 0
let last = 0

function ensureCanvas() {
  if (canvas) return
  canvas = document.createElement('canvas')
  canvas.className = 'confetti'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  ctx = canvas.getContext('2d')
  resize()
  window.addEventListener('resize', resize)
}

function resize() {
  if (!canvas) return
  canvas.width = Math.ceil(window.innerWidth / CELL)
  canvas.height = Math.ceil(window.innerHeight / CELL)
  // Exact multiples of CELL, so every confetti pixel is the same size on screen.
  canvas.style.width = `${canvas.width * CELL}px`
  canvas.style.height = `${canvas.height * CELL}px`
}

function teardown() {
  window.removeEventListener('resize', resize)
  canvas?.remove()
  canvas = null
  ctx = null
  cancelAnimationFrame(raf)
  raf = 0
}

function step() {
  const h = canvas!.height
  for (const p of pieces) {
    p.vy += 0.09 // gravity
    p.vx *= 0.97 // air drag
    p.vy = Math.min(p.vy * 0.985, 1.6) // terminal flutter speed
    p.vx += (Math.random() - 0.5) * 0.08 // a bit of wobble
    p.x += p.vx
    p.y += p.vy
    p.spin += 1
    if (p.spin >= 3) {
      p.spin = 0
      p.frame = (p.frame + 1) % SHAPES.length
    }
    p.life -= 1
  }
  pieces = pieces.filter((p) => p.y < h + 4 && p.life > 0)
}

function draw() {
  const c = ctx!
  c.clearRect(0, 0, canvas!.width, canvas!.height)
  for (const p of pieces) {
    // Blink out at the end instead of fading: alpha would break the pixel look.
    if (p.life < 20 && p.life % 4 < 2) continue
    c.fillStyle = p.color
    const x = Math.round(p.x)
    const y = Math.round(p.y)
    for (const [dx, dy] of p.sparkle ? SPARKLE : SHAPES[p.frame]) c.fillRect(x + dx, y + dy, 1, 1)
  }
}

function loop(t: number) {
  if (!pieces.length) return teardown()
  if (t - last >= FRAME_MS) {
    // Catch up at most a few ticks if the tab was busy, so nothing teleports.
    const ticks = Math.min(3, Math.floor((t - last) / FRAME_MS))
    for (let i = 0; i < ticks; i++) step()
    draw()
    last = t
  }
  raf = requestAnimationFrame(loop)
}

export interface BurstOptions {
  /** Bigger, gold-heavy burst, e.g. for a new Korona Gór Polski peak. */
  big?: boolean
}

/** Shoot pixel confetti from an element (usually the button that was tapped). */
export function burstFrom(el: Element | null | undefined, opts: BurstOptions = {}) {
  const r = el?.getBoundingClientRect()
  const x = r ? r.left + r.width / 2 : window.innerWidth / 2
  const y = r ? r.top + r.height / 2 : window.innerHeight / 2
  burst(x, y, opts)
}

/** Shoot pixel confetti from a point given in CSS pixels. */
export function burst(x: number, y: number, { big = false }: BurstOptions = {}) {
  if (typeof window === 'undefined') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  ensureCanvas()
  if (!ctx) return teardown()

  const cx = x / CELL
  const cy = y / CELL
  const count = big ? 140 : 60
  const palette = big ? [...GOLD, ...COLORS] : COLORS
  for (let i = 0; i < count; i++) {
    // Mostly upwards, fanning out to both sides.
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * (big ? 2.4 : 1.8)
    const speed = (big ? 3 : 2.2) + Math.random() * (big ? 3 : 2.2)
    pieces.push({
      x: cx + (Math.random() - 0.5) * 3,
      y: cy + (Math.random() - 0.5) * 2,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color: palette[(Math.random() * palette.length) | 0],
      frame: (Math.random() * SHAPES.length) | 0,
      spin: (Math.random() * 3) | 0,
      sparkle: Math.random() < (big ? 0.15 : 0.08),
      life: 70 + ((Math.random() * 50) | 0),
    })
  }
  if (!raf) {
    last = performance.now() - FRAME_MS
    raf = requestAnimationFrame(loop)
  }
}
