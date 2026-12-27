import { useCallback, useEffect, useRef, useState } from "react"

// The Pomodoro way of studying: focus for 25 minutes, rest for 5, and take a longer break after 4 of them.
export type Phase = "focus" | "short" | "long"
export const MINUTES: Record<Phase, number> = { focus: 25, short: 5, long: 15 }
export const SESSIONS = 4

export type Timer = {
  phase: Phase
  /** When this phase ends, while the clock is running. */
  endsAt: number | null
  /** Milliseconds left, while it isn't. */
  left: number
  /** Focus sessions finished since the last long break. */
  done: number
}

export const lengthOf = (phase: Phase) => MINUTES[phase] * 60_000
const waiting = (phase: Phase, done: number): Timer => ({ phase, endsAt: null, left: lengthOf(phase), done })

export const NEW_TIMER = waiting("focus", 0)

export const leftOf = (timer: Timer, now: number) => Math.max(0, timer.endsAt === null ? timer.left : timer.endsAt - now)
export const start = (timer: Timer, now: number): Timer => ({ ...timer, endsAt: now + timer.left })
export const pause = (timer: Timer, now: number): Timer => ({ ...timer, endsAt: null, left: leftOf(timer, now) })
export const restart = (timer: Timer): Timer => waiting(timer.phase, timer.done)

/** What comes after this phase. It waits to be started, so a break you walk away from doesn't turn into a focus session. */
export function next(timer: Timer, finished: boolean): Timer {
  if (timer.phase === "long") return waiting("focus", 0)
  if (timer.phase === "short") return waiting("focus", timer.done)

  // A focus session that was skipped doesn't count.
  const done = timer.done + (finished ? 1 : 0)
  return waiting(done >= SESSIONS ? "long" : "short", done)
}

/** "24:59". A second that has started still shows, so it begins at 25:00 and ends when it reaches 0:00. */
export function clock(ms: number) {
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

const KEY = "focus-timer"

/** The timer saved in this browser. One that ran out while the student was away is finished. */
function load(): Timer {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Timer | null
    if (!saved || !(saved.phase in MINUTES)) return NEW_TIMER
    return saved.endsAt !== null && saved.endsAt <= Date.now() ? next(saved, true) : saved
  } catch {
    return NEW_TIMER
  }
}

function save(timer: Timer) {
  try {
    localStorage.setItem(KEY, JSON.stringify(timer))
  } catch { /* It still works, it just won't be here after a refresh. */ }
}

/**
 * The timer in the study room. It goes by the real time, so it stays right when the tab is in the background,
 * the page is refreshed or the student goes to their flashcards for a while.
 */
export function useFocusTimer(onFinish: () => void) {
  const [timer, setTimer] = useState(load)
  const [now, setNow] = useState(Date.now)
  const finished = useRef(onFinish)
  useEffect(() => { finished.current = onFinish })

  const change = useCallback((to: Timer) => {
    save(to)
    setNow(Date.now())
    setTimer(to)
  }, [])

  useEffect(() => {
    if (timer.endsAt === null) return
    const tick = setInterval(() => {
      const time = Date.now()
      // Only when the seconds change, so the page isn't redrawn for nothing.
      if (time < timer.endsAt!) return setNow((shown) => clock(timer.endsAt! - shown) === clock(timer.endsAt! - time) ? shown : time)
      change(next(timer, true))
      finished.current()
    }, 250)
    return () => clearInterval(tick)
  }, [timer, change])

  // Another tab with the study room open changed it.
  useEffect(() => {
    const follow = (e: StorageEvent) => {
      if (e.key !== KEY) return
      setNow(Date.now())
      setTimer(load())
    }
    window.addEventListener("storage", follow)
    return () => window.removeEventListener("storage", follow)
  }, [])

  return {
    phase: timer.phase,
    done: timer.done,
    running: timer.endsAt !== null,
    /** A focus session is over and the break after it hasn't started. */
    breakDue: timer.phase !== "focus" && timer.endsAt === null && timer.left === lengthOf(timer.phase),
    left: leftOf(timer, now),
    start: () => change(start(timer, Date.now())),
    pause: () => change(pause(timer, Date.now())),
    restart: () => change(restart(timer)),
    skip: () => change(next(timer, false)),
  }
}

export type FocusTimer = ReturnType<typeof useFocusTimer>
