import { useEffect, useRef } from "react"
import { ArrowLeft, Play } from "lucide-react"
import { PHASE_LABEL } from "@/components/RoomControls"
import { clock, type FocusTimer } from "@/lib/focusTimer"
import type { SceneId } from "@/lib/scenes"

const TIP = { short: "Look away from the screen and stretch.", long: "Get up, drink some water and walk around." }

// How each background is darkened, so the light text can be read on it. In its own colour, or it turns grey.
const DIM: Record<SceneId, string> = {
  plain: "bg-[#111613]/90", night: "bg-room/20", sunset: "bg-[#2a1230]/50", forest: "bg-[#0c2a20]/70", rain: "bg-room/30", picture: "bg-room/60",
}

/** Covers the study room during a break, so there's only the background and the time left. Stays until they start the next focus session. */
export function BreakScreen({ timer: { phase, left }, scene, reading, onFocus, onLeave }: {
  timer: FocusTimer
  scene: SceneId
  /** Whether there's a PDF to go back to. */
  reading: boolean
  onFocus: () => void
  onLeave: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const leave = useRef(onLeave)
  useEffect(() => { leave.current = onLeave })

  useEffect(() => {
    box.current?.focus()
    const follow = (e: KeyboardEvent) => { if (e.key === "Escape") leave.current() }
    document.addEventListener("keydown", follow)
    return () => {
      document.removeEventListener("keydown", follow)
      // So the arrow keys and space bar scroll the PDF again.
      document.querySelector<HTMLElement>(".pdf-pages")?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label="Break" tabIndex={-1}
      className={`absolute inset-0 z-30 flex flex-col items-center px-6 pb-8 text-center text-snow outline-none transition-opacity duration-700 motion-reduce:transition-none starting:opacity-0 ${DIM[scene]}`}>
      <div className="flex flex-1 flex-col items-center justify-center">
        <p role="status" className="text-lg font-medium text-snow/90 sm:text-xl">{phase === "focus" ? "Break's over" : PHASE_LABEL[phase]}</p>
        {phase === "focus" ? (
          <>
            <p className="mt-3 text-4xl font-bold tracking-tight sm:text-6xl">Ready to focus?</p>
            <button type="button" onClick={onFocus}
              className="mt-8 flex items-center gap-2 rounded-2xl bg-glow px-7 py-3.5 text-base font-semibold text-room transition hover:bg-snow active:scale-95">
              <Play className="size-4 fill-current" /> Start focus
            </button>
          </>
        ) : (
          <>
            <p role="timer" className="mt-2 text-8xl font-bold tracking-tight tabular-nums sm:text-[11rem] sm:leading-none">{clock(left)}</p>
            <p className="mt-5 text-base text-snow/90 sm:text-lg">{TIP[phase]}</p>
          </>
        )}
      </div>
      <button type="button" onClick={onLeave}
        className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-snow/75 transition hover:bg-snow/10 hover:text-snow">
        <ArrowLeft className="size-4" /> {reading ? "Back to reading" : "Back to the study room"}
      </button>
    </div>
  )
}
