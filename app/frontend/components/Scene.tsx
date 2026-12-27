import { memo, useId, type ReactNode } from "react"
import type { SceneId } from "@/lib/scenes"

/**
 * Fills its box with a drawn background, or with the student's own picture. Only for looks.
 * The moon and the sun are off to one side, so the PDF in the middle doesn't cover them.
 * Nothing in it moves, because redrawing the whole screen would make scrolling a PDF less smooth.
 */
export const Scene = memo(function Scene({ scene, picture }: { scene: SceneId; picture?: string | null }) {
  if (scene === "plain") return <div className="absolute inset-0 bg-paper" />
  if (scene === "picture") {
    return <div className="absolute inset-0 bg-stone-900 bg-cover bg-center" style={{ backgroundImage: picture ? `url("${picture}")` : undefined }} />
  }
  return { night: <Night />, sunset: <Sunset />, forest: <Forest />, rain: <Rain /> }[scene]
})

/** Always the same "random" numbers from 0 to 1, so a scene doesn't change each time it's drawn. */
function numbers(seed: number) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return value / 2147483647
  }
}

function Sky({ id, colours, children }: { id: string; colours: string[]; children: ReactNode }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          {colours.map((colour, i) => <stop key={i} offset={i / (colours.length - 1)} stopColor={colour} />)}
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill={`url(#${id}-sky)`} />
      {children}
    </svg>
  )
}

function Glow({ id, x, y, size, colour }: { id: string; x: number; y: number; size: number; colour: string }) {
  return (
    <>
      <radialGradient id={id}>
        <stop offset="0" stopColor={colour} stopOpacity="0.55" />
        <stop offset="1" stopColor={colour} stopOpacity="0" />
      </radialGradient>
      <circle cx={x} cy={y} r={size} fill={`url(#${id})`} />
    </>
  )
}

/** The outline of hills across the picture, from a few heights. */
function hills(heights: number[]) {
  const step = 1600 / (heights.length - 1)
  let path = `M0 900 L0 ${heights[0]}`
  for (let i = 1; i < heights.length; i++) {
    const middle = (i - 0.5) * step
    path += ` C${middle} ${heights[i - 1]} ${middle} ${heights[i]} ${i * step} ${heights[i]}`
  }
  return `${path} L1600 900 Z`
}

const STARS = (() => {
  const random = numbers(7)
  return Array.from({ length: 110 }, () => ({ x: random() * 1600, y: random() * 600, r: 0.6 + random() ** 3 * 1.8, bright: 0.35 + random() * 0.65 }))
})()

function Night() {
  const id = useId()
  return (
    <Sky id={id} colours={["#070b1d", "#141d40", "#2c3a6b"]}>
      {STARS.map((star, i) => <circle key={i} cx={star.x} cy={star.y} r={star.r} fill="#fff" opacity={star.bright} />)}
      <Glow id={`${id}-moon`} x={1420} y={220} size={250} colour="#dfe6ff" />
      <circle cx="1420" cy="220" r="48" fill="#f3f1e4" />
      <circle cx="1403" cy="207" r="9" fill="#e3e0d0" />
      <circle cx="1433" cy="235" r="12" fill="#e3e0d0" />
      <circle cx="1438" cy="200" r="6" fill="#e3e0d0" />
      <path d={hills([640, 560, 690, 590, 680, 600, 650])} fill="#1b2650" />
      <path d={hills([760, 700, 740, 660, 760, 710, 730])} fill="#111a3b" />
      <path d={hills([820, 850, 790, 840, 800, 850, 820])} fill="#0a1029" />
    </Sky>
  )
}

function Sunset() {
  const id = useId()
  return (
    <Sky id={id} colours={["#3a2560", "#a2436f", "#ee8560", "#fbd08d"]}>
      <Glow id={`${id}-sun`} x={1410} y={530} size={480} colour="#ffe9b8" />
      <circle cx="1410" cy="530" r="72" fill="#fff0c4" />
      <path d={hills([610, 540, 640, 570, 650, 530, 620])} fill="#b9566f" opacity="0.75" />
      <path d={hills([690, 660, 610, 700, 640, 690, 640])} fill="#7e3a64" />
      <path d={hills([750, 790, 730, 780, 740, 800, 750])} fill="#4b2650" />
      <path d={hills([860, 820, 870, 830, 860, 820, 850])} fill="#2a1737" />
    </Sky>
  )
}

/** A row of pine trees, as one shape. */
function pines(seed: number, base: number, tall: number) {
  const random = numbers(seed)
  let path = `M0 900 L0 ${base}`
  for (let x = -20; x < 1620;) {
    const width = tall * (0.34 + random() * 0.14)
    const height = tall * (0.65 + random() * 0.35)
    const middle = x + width / 2
    path += ` L${x.toFixed(0)} ${base}`
    // Three layers of branches up one side and down the other.
    for (const [out, up] of [[0.5, 0], [0.24, 0.34], [0.36, 0.34], [0.14, 0.66], [0.22, 0.66], [0, 1]]) path += ` L${(middle - out * width).toFixed(0)} ${(base - up * height).toFixed(0)}`
    for (const [out, up] of [[0.22, 0.66], [0.14, 0.66], [0.36, 0.34], [0.24, 0.34], [0.5, 0]]) path += ` L${(middle + out * width).toFixed(0)} ${(base - up * height).toFixed(0)}`
    x += width * (0.7 + random() * 0.35)
  }
  return `${path} L1600 ${base} L1600 900 Z`
}

const PINES = [
  { path: pines(3, 560, 170), colour: "#a9c4b1" },
  { path: pines(11, 660, 240), colour: "#7ba38a" },
  { path: pines(23, 780, 320), colour: "#477359" },
  { path: pines(42, 910, 400), colour: "#1f4433" },
]

function Forest() {
  const id = useId()
  return (
    <Sky id={id} colours={["#eef4e6", "#d5e5d6", "#b4cfbc"]}>
      <Glow id={`${id}-sun`} x={200} y={190} size={400} colour="#fffbe0" />
      {PINES.map((row) => <path key={row.colour} d={row.path} fill={row.colour} />)}
    </Sky>
  )
}

const LIGHTS = (() => {
  const random = numbers(99)
  const colours = ["#ffcf87", "#ff9d6b", "#8fc7ff", "#ffe6b0", "#e98aa6"]
  return Array.from({ length: 34 }, (_, i) => ({
    x: random() * 1600, y: 420 + random() * 440, r: 16 + random() * 46, colour: colours[i % colours.length], bright: 0.12 + random() * 0.3,
  }))
})()
const DROPS = (() => {
  const random = numbers(5)
  return Array.from({ length: 70 }, () => ({ x: random() * 1600, y: random() * 900, r: 1.5 + random() * 3.5, trail: random() ** 4 * 160 }))
})()

function Rain() {
  const id = useId()
  return (
    <Sky id={id} colours={["#1a2430", "#26384a", "#334a5c"]}>
      {LIGHTS.map((light, i) => <circle key={i} cx={light.x} cy={light.y} r={light.r} fill={light.colour} opacity={light.bright} />)}
      {/* Drops on the glass, and the trails some of them leave. */}
      {DROPS.map((drop, i) => (
        <g key={i} fill="#dcebf5">
          <rect x={drop.x - drop.r / 2} y={drop.y - drop.trail} width={drop.r} height={drop.trail} rx={drop.r / 2} opacity="0.12" />
          <ellipse cx={drop.x} cy={drop.y} rx={drop.r} ry={drop.r * 1.3} opacity="0.45" />
        </g>
      ))}
    </Sky>
  )
}
