import { useMemo } from 'react'

/*
 * Small hand-made pixel-art pieces. Everything is plain SVG drawn on a coarse
 * grid with crisp edges, so it stays sharp at any screen density and needs no
 * image files. Colours come from CSS classes, so light and dark themes can
 * repaint the same shapes (day sky vs. night sky).
 */

const W = 160
const H = 58

type Run = { x: number; y: number; h: number }

// Height of a mountain range at column x: the highest of several triangular
// peaks. Integer slopes give the classic stair-stepped pixel ridge.
function ridge(x: number, peaks: [number, number, number][]) {
  let best = 0
  for (const [px, ph, slope] of peaks) best = Math.max(best, ph - Math.floor(Math.abs(x - px) / slope))
  return best
}

// Cheap deterministic noise so the ridges look hand-placed, not perfectly straight.
const jitter = (x: number) => ((x * 7919) % 13) % 3 === 0 ? 1 : 0

function toPath(runs: Run[]) {
  return runs.map((r) => `M${r.x} ${r.y}h1v${r.h}h-1z`).join('')
}

const TREE = ['..#..', '..#..', '.###.', '.###.', '#####', '..#..']

function buildLandscape() {
  const far: Run[] = []
  const farSnow: Run[] = []
  const near: Run[] = []
  const nearSnow: Run[] = []
  const nearShade: Run[] = []
  const hills: Run[] = []
  const trees: Run[] = []

  const farPeaks: [number, number, number][] = [
    [14, 24, 2],
    [52, 30, 2],
    [96, 27, 2],
    [140, 31, 2],
  ]
  const nearPeaks: [number, number, number][] = [
    [30, 30, 1],
    [78, 37, 1],
    [118, 29, 1],
    [158, 22, 1],
  ]

  for (let x = 0; x < W; x++) {
    // Far, hazy range.
    const fh = ridge(x, farPeaks) + jitter(x)
    if (fh > 0) {
      const top = H - fh
      const snow = Math.max(0, fh - 22 + jitter(x + 3))
      if (snow) farSnow.push({ x, y: top, h: snow })
      far.push({ x, y: top + snow, h: fh - snow })
    }

    // Near range with snow caps and a shaded east face.
    const nh = ridge(x, nearPeaks)
    if (nh > 0) {
      const top = H - nh
      const snow = Math.max(0, Math.min(nh - 24 + ((x * 5) % 3), 7))
      if (snow > 0) nearSnow.push({ x, y: top, h: snow })
      // Shade the right-hand slope of each peak.
      const nearest = nearPeaks.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a))
      const run = { x, y: top + Math.max(snow, 0), h: nh - Math.max(snow, 0) }
      ;(x > nearest[0] ? nearShade : near).push(run)
    }

    // Rolling foothills.
    const hh = 7 + Math.round(2 * Math.sin(x / 9) + Math.sin(x / 4.3))
    hills.push({ x, y: H - hh, h: hh })
  }

  // Pine trees on the foothills: a 5-px tall triangle with a 1-px trunk.
  const treeXs = [4, 9, 21, 25, 44, 49, 53, 67, 88, 92, 104, 109, 126, 131, 135, 150, 155]
  for (const tx of treeXs) {
    const base = H - (7 + Math.round(2 * Math.sin(tx / 9) + Math.sin(tx / 4.3)))
    TREE.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++)
        if (row[rx] === '#') trees.push({ x: tx + rx - 2, y: base - TREE.length + ry + 1, h: 1 })
    })
  }

  return {
    far: toPath(far),
    farSnow: toPath(farSnow),
    near: toPath(near),
    nearShade: toPath(nearShade),
    nearSnow: toPath(nearSnow),
    hills: toPath(hills),
    trees: toPath(trees),
  }
}

const STARS: [number, number][] = [
  [8, 3], [23, 9], [37, 2], [61, 6], [70, 1], [101, 4], [112, 10], [127, 2], [146, 7], [154, 3], [86, 8], [45, 12],
]

/** Wide mountain panorama used as the header backdrop. Decorative only. */
export function PixelLandscape() {
  const art = useMemo(buildLandscape, [])
  return (
    <svg
      className="px-landscape"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <g className="px-stars">
        {STARS.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
        ))}
      </g>
      {/* Sun by day, moon by night: a chunky pixel disc. */}
      <path className="px-sun" d="M131 3h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1v-4h1v-1h1z" />
      <path className="px-cloud" d="M80 21h6v-1h4v1h2v1h3v2h-17v-2h2z M142 25h5v-1h3v1h2v2h-12v-1h2z" />
      <path className="px-far" d={art.far} />
      <path className="px-far-snow" d={art.farSnow} />
      <path className="px-near" d={art.near} />
      <path className="px-near-shade" d={art.nearShade} />
      <path className="px-near-snow" d={art.nearSnow} />
      <path className="px-hills" d={art.hills} />
      <path className="px-trees" d={art.trees} />
    </svg>
  )
}

// Tiny bitmap icons: '#' is filled with currentColor, '.' is empty.
const ICONS = {
  crown: ['#...#...#', '##.###.##', '#########', '#########', '.#######.'],
  flag: ['##....', '####..', '######', '####..', '##....', '#.....', '#.....'],
  peak: ['...#...', '..###..', '.#####.', '#######'],
  disk: ['######..', '#.##.##.', '#.##.###', '#......#', '#.####.#', '#.#..#.#', '#.####.#', '########'],
  camera: ['...###...', '#########', '###...###', '##.###.##', '##.###.##', '###...###', '#########'],
  calendar: ['.#.....#.', '#########', '#########', '#.......#', '#.##.##.#', '#.......#', '#.##.##.#', '#.......#', '#########'],
  star: ['....#....', '...###...', '#########', '.#######.', '..#####..', '.###.###.', '.#.....#.'],
  gear: ['....#....', '.#.###.#.', '..#####..', '.##...##.', '###...###', '.##...##.', '..#####..', '.#.###.#.', '....#....'],
} as const

export type IconName = keyof typeof ICONS

/** A pixel icon sized in ems so it scales with the text next to it. */
export function PixelIcon({ name, className }: { name: IconName; className?: string }) {
  const rows = ICONS[name]
  const w = rows[0].length
  const h = rows.length
  let d = ''
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '#') d += `M${x} ${y}h1v1h-1z`
  })
  return (
    <svg
      className={`px-icon ${className ?? ''}`}
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: `${(w / h) * 0.9}em`, height: '0.9em' }}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} fill="currentColor" />
    </svg>
  )
}
