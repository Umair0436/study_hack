import { useEffect, useRef, useState, type ReactNode } from "react"
import { AudioLines, CloudRain, Flame, ImagePlus, Images, Pause, Plane, Play, RotateCcw, SkipForward, Volume2, Waves, type LucideIcon } from "lucide-react"
import { Scene } from "@/components/Scene"
import { clock, lengthOf, SESSIONS, type FocusTimer, type Phase } from "@/lib/focusTimer"
import { playSound, setSoundVolume, SOUNDS, stopSound, type SoundId } from "@/lib/sounds"
import { SCENES, type SceneId } from "@/lib/scenes"

/** The look of everything that floats over the background. Dark, so it can be read on any picture. */
const PANEL = "rounded-2xl text-snow shadow-lg shadow-black/20 ring-1 ring-snow/10"
export const GLASS = `${PANEL} bg-room/90`

export const PHASE_LABEL: Record<Phase, string> = { focus: "Focus", short: "Short break", long: "Long break" }

export function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label}
      className="grid size-9 shrink-0 place-items-center rounded-xl text-snow/70 transition hover:bg-snow/10 hover:text-snow disabled:opacity-30">
      {children}
    </button>
  )
}

/**
 * A button with a small panel that opens under it. Closes on a click anywhere else, Esc, or going full screen.
 * The panel lines up with the nearest "relative" box around it, or fills the width on a phone.
 */
function Menu({ label, button, buttonClass, side, children }: {
  label: string
  button: ReactNode
  buttonClass: string
  side: "center" | "right"
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", close)
    document.addEventListener("keydown", close)
    document.addEventListener("fullscreenchange", close)
    return () => {
      document.removeEventListener("pointerdown", close)
      document.removeEventListener("keydown", close)
      document.removeEventListener("fullscreenchange", close)
    }
  }, [open])

  return (
    <div ref={box}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={label} title={label} className={buttonClass}>{button}</button>
      {open && (
        <section aria-label={label} className={`absolute top-full z-30 w-72 animate-fade-up bg-room p-4 max-sm:inset-x-3 max-sm:w-auto motion-reduce:animate-none sm:mt-2 ${PANEL} ${
          side === "center" ? "sm:left-1/2 sm:-ml-36" : "sm:right-0"
        }`}>
          {children}
        </section>
      )}
    </div>
  )
}

const roundButton = (on: boolean) => `grid size-9 place-items-center rounded-xl transition ${on ? "bg-glow text-room" : "text-snow/70 hover:bg-snow/10 hover:text-snow"}`

/** The time and a start button. Clicking the time shows the rest. */
export function TimerPill({ timer }: { timer: FocusTimer }) {
  const { phase, running, left, done, breakDue } = timer
  const toggle = running ? timer.pause : timer.start
  const name = running ? "Pause" : phase === "focus" ? "Start focus" : "Start break"

  return (
    <div className={`flex items-center gap-1 p-1 sm:relative ${GLASS} ${breakDue ? "outline-2 outline-offset-2 outline-glow" : ""}`}>
      <button type="button" onClick={toggle} aria-label={name} title={name}
        className="grid size-9 place-items-center rounded-xl bg-glow text-room transition hover:bg-snow active:scale-95">
        {running ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
      </button>
      <Menu label="Focus timer" side="center" buttonClass="flex h-9 items-center gap-3 rounded-xl px-3 transition hover:bg-snow/10" button={
        <>
          <span role="timer" className="text-base font-bold tabular-nums">{clock(left)}</span>
          <span className={`text-xs font-medium whitespace-nowrap max-md:hidden ${breakDue ? "text-glow" : "text-snow/60"}`}>{breakDue ? "Time for a break" : PHASE_LABEL[phase]}</span>
          <Dots done={done} className="max-sm:hidden" />
        </>
      }>
        <p className="text-center text-sm font-medium text-snow/60">{PHASE_LABEL[phase]}</p>
        <p className="mt-1 text-center text-6xl font-bold tracking-tight tabular-nums">{clock(left)}</p>
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-snow/15">
          <div className="h-full rounded-full bg-glow" style={{ width: `${(1 - left / lengthOf(phase)) * 100}%` }} />
        </div>
        <div className="mt-4 flex items-center justify-between">
          <IconButton label="Start this one again" onClick={timer.restart} disabled={left === lengthOf(phase)}><RotateCcw className="size-4" /></IconButton>
          <button type="button" onClick={toggle} className="min-w-32 rounded-xl bg-glow px-5 py-2.5 text-sm font-semibold text-room transition hover:bg-snow">{name}</button>
          <IconButton label={phase === "focus" ? "Skip to the break" : "Skip the break"} onClick={timer.skip}><SkipForward className="size-4" /></IconButton>
        </div>
        <p className="mt-4 flex items-center justify-center gap-2 border-t border-snow/10 pt-3 text-xs text-snow/60">
          <Dots done={done} /> {done} of {SESSIONS} before a long break
        </p>
      </Menu>
    </div>
  )
}

function Dots({ done, className = "" }: { done: number; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex gap-1 ${className}`}>
      {Array.from({ length: SESSIONS }, (_, i) => <span key={i} className={`size-1.5 rounded-full ${i < done ? "bg-glow" : "bg-snow/25"}`} />)}
    </span>
  )
}

const SOUND_ICONS: Record<SoundId, LucideIcon> = { rain: CloudRain, waves: Waves, fire: Flame, deep: Plane }
const VOLUME_KEY = "room-volume"

export function SoundMenu() {
  const [on, setOn] = useState<SoundId>()
  const [volume, setVolume] = useState(() => {
    const saved = Number(localStorage.getItem(VOLUME_KEY) ?? 50)
    return saved >= 0 && saved <= 100 ? saved : 50
  })

  // Leaving the study room turns the sound off, since there's no button for it anywhere else.
  useEffect(() => stopSound, [])

  const toggle = (id: SoundId) => {
    if (on === id) stopSound()
    else playSound(id, volume)
    setOn(on === id ? undefined : id)
  }

  const changeVolume = (to: number) => {
    setVolume(to)
    setSoundVolume(to)
    try {
      localStorage.setItem(VOLUME_KEY, String(to))
    } catch { /* It just won't be remembered. */ }
  }

  return (
    <Menu label="Sounds" side="right" buttonClass={roundButton(on !== undefined)} button={<AudioLines className="size-4" />}>
      <div className="grid grid-cols-2 gap-2">
        {SOUNDS.map(({ id, label }) => {
          const Icon = SOUND_ICONS[id]
          return (
            <button key={id} type="button" aria-pressed={on === id} onClick={() => toggle(id)}
              className={`flex flex-col items-start gap-3 rounded-xl p-3 text-sm font-semibold transition ${on === id ? "bg-glow text-room" : "bg-snow/8 text-snow/80 hover:bg-snow/15 hover:text-snow"}`}>
              <Icon className="size-5" /> {label}
            </button>
          )
        })}
      </div>
      <label className="mt-4 flex items-center gap-3 text-snow/60">
        <Volume2 className="size-4 shrink-0" />
        <input type="range" min={0} max={100} value={volume} onChange={(e) => changeVolume(Number(e.target.value))}
          aria-label="Sound volume" className="h-1 w-full cursor-pointer accent-glow" />
      </label>
    </Menu>
  )
}

export function SceneMenu({ scene, picture, problem, onPick, onPicture }: {
  scene: SceneId
  picture: string | null
  problem?: string
  onPick: (scene: SceneId) => void
  onPicture: (file: File) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const choices: { id: SceneId; label: string }[] = picture ? [...SCENES, { id: "picture", label: "Yours" }] : SCENES

  return (
    <Menu label="Background" side="right" buttonClass={roundButton(false)} button={<Images className="size-4" />}>
      <div className="grid grid-cols-2 gap-3">
        {choices.map(({ id, label }) => (
          <button key={id} type="button" onClick={() => onPick(id)} aria-pressed={scene === id} className="group text-left">
            <span className={`relative block h-18 overflow-hidden rounded-xl transition ${scene === id ? "ring-2 ring-glow ring-offset-2 ring-offset-room" : "ring-1 ring-snow/15 group-hover:ring-snow/50"}`}>
              <Scene scene={id} picture={picture} />
            </span>
            <span className={`mt-1.5 block text-xs font-medium ${scene === id ? "text-snow" : "text-snow/60"}`}>{label}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => input.current?.click()}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-snow/8 px-3 py-2.5 text-sm font-semibold text-snow/80 transition hover:bg-snow/15 hover:text-snow">
        <ImagePlus className="size-4" /> {picture ? "Change your picture" : "Use your own picture"}
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => {
        const file = e.target.files?.[0]
        if (file) onPicture(file)
        e.target.value = ""
      }} />
      {problem && <p role="alert" className="mt-2 text-sm text-red-300">{problem}</p>}
    </Menu>
  )
}
