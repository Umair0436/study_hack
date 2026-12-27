import { useCallback, useEffect, useRef, useState } from "react"
import { Head, Link, router, usePage } from "@inertiajs/react"
import { AlertCircle, ArrowLeft, Coffee, Files } from "lucide-react"
import { BreakScreen } from "@/components/BreakScreen"
import { PdfReader } from "@/components/PdfReader"
import { GLASS, PHASE_LABEL, SceneMenu, SoundMenu, TimerPill } from "@/components/RoomControls"
import { RoomFiles, type RoomFile } from "@/components/RoomFiles"
import { Scene } from "@/components/Scene"
import { sendJSON } from "@/lib/api"
import { clock, useFocusTimer } from "@/lib/focusTimer"
import { savedScene, savePicture, saveScene, type SceneId } from "@/lib/scenes"
import { chime, wakeSound, wakeSoundOnTouch } from "@/lib/sounds"
import type { SharedProps } from "@/types"

type Reading = { id: number; title: string; last_page: number; bytes: number }

/** The study room: a PDF to read, with a focus timer, sounds and a background to study in. */
export default function Room({ reading, files, uploads_left, bytes_used, bytes_limit }: {
  reading: Reading | null
  files: RoomFile[]
  uploads_left: number
  bytes_used: number
  bytes_limit: number
}) {
  const userId = usePage<SharedProps>().props.current_user!.id
  const [{ scene, picture }, setLook] = useState(() => savedScene(userId))
  const [pictureProblem, setPictureProblem] = useState<string>()
  const { onPage, notSaved } = useSavedPage(reading?.id)

  const focus = useFocusTimer(chime)
  useEffect(() => focus.running ? wakeSoundOnTouch() : undefined, [focus.running])
  const resting = focus.phase !== "focus"
  const { fullScreen, setFullScreen, breakScreen, setBreakScreen } = useFullScreen(resting && focus.running)
  // The list of PDFs is never full screen.
  const onlyPdf = fullScreen && reading !== null
  // While the break runs, and once it's over until they start to focus again.
  const onBreak = breakScreen && resting === focus.running
  // The timer was changed in another tab, so this break is done here too.
  useEffect(() => { if (breakScreen && !onBreak) setBreakScreen(false) })

  const timer = { ...focus, start: () => { wakeSound(); focus.start(); setBreakScreen(resting) } }
  const time = clock(timer.left)
  // Also seen from another tab, for when the sound is off.
  const news = timer.running ? `${time} · ${PHASE_LABEL[timer.phase]}` : timer.breakDue ? "Time for a break" : onBreak ? "Break's over" : undefined
  // Going on a break fades everything out. Coming back from one shows it straight away.
  const away = onBreak ? "invisible opacity-0 transition-[opacity,visibility] duration-500 motion-reduce:transition-none" : ""

  const pick = (to: SceneId) => {
    saveScene(userId, to)
    setPictureProblem(undefined)
    setLook((look) => ({ ...look, scene: to }))
  }
  const addPicture = async (file: File) => {
    try {
      const saved = await savePicture(userId, file)
      setLook({ scene: "picture", picture: saved })
      saveScene(userId, "picture")
      setPictureProblem(undefined)
    } catch (error) {
      setPictureProblem((error as Error).message)
    }
  }

  return (
    <div className="study-room fixed inset-0 flex flex-col overflow-hidden bg-room">
      <Head title={news ?? reading?.title ?? "Study room"} />
      {(!onlyPdf || onBreak) && <Scene scene={scene} picture={picture} />}

      {/* Hidden, not removed, so going full screen doesn't stop the sound. */}
      <header className={`relative z-20 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 p-3 ${onlyPdf ? "hidden" : "grid"} ${away}`}>
        <div className={`flex min-w-0 items-center gap-1 justify-self-start p-1 ${GLASS}`}>
          <Link href="/" aria-label="Back to dashboard" title="Back to dashboard" className={linkClass}><ArrowLeft className="size-4" /></Link>
          <p className="truncate px-1 text-sm font-semibold max-md:hidden">{reading?.title ?? "Study room"}</p>
          {reading && <Link href="/room" preserveState aria-label="Other PDFs" title="Other PDFs" className={linkClass}><Files className="size-4" /></Link>}
        </div>
        <TimerPill timer={timer} />
        <div className={`flex items-center gap-1 justify-self-end p-1 sm:relative ${GLASS}`}>
          <SoundMenu />
          <SceneMenu scene={scene} picture={picture} problem={pictureProblem} onPick={pick} onPicture={(file) => void addPicture(file)} />
        </div>
      </header>

      {notSaved && (
        <p role="alert" className={`relative z-10 mx-3 mb-3 flex shrink-0 items-center gap-2 self-center px-4 py-2 text-sm ${GLASS} ${away}`}>
          <AlertCircle className="size-4 shrink-0 text-red-300" /> Your page isn't being saved. Check your connection, or log in again in another tab.
        </p>
      )}

      <main className={`relative min-h-0 flex-1 ${away}`}>
        {reading
          ? <PdfReader key={reading.id} url={`/room/${reading.id}/file`} bytes={reading.bytes} startPage={reading.last_page} onPage={onPage}
              fullScreen={fullScreen} onFullScreen={setFullScreen} extra={onlyPdf && (timer.running || resting) ? <BarTimer time={time} onBreak={timer.running ? undefined : timer.start} /> : undefined} />
          : <RoomFiles files={files} uploadsLeft={uploads_left} bytesUsed={bytes_used} bytesLimit={bytes_limit} />}
      </main>

      {onBreak && <BreakScreen timer={timer} scene={scene} reading={reading !== null} onFocus={timer.start} onLeave={() => setBreakScreen(false)} />}
    </div>
  )
}

/** The timer in full screen, where the rest of it is hidden: the time left, or a button once it's time for a break. */
function BarTimer({ time, onBreak }: { time: string; onBreak?: () => void }) {
  if (!onBreak) return <span className="border-r border-snow/15 px-3 text-sm font-semibold tabular-nums">{time}</span>
  return (
    <button type="button" onClick={onBreak} aria-label="Start break" title="Start break"
      className="mr-2 flex h-9 shrink-0 items-center gap-2 rounded-xl bg-glow px-3 text-sm font-semibold whitespace-nowrap text-room transition hover:bg-snow">
      <Coffee className="size-4" /> <span className="max-sm:hidden">Start break</span>
    </button>
  )
}

const linkClass = "grid size-9 shrink-0 place-items-center rounded-xl text-snow/70 transition hover:bg-snow/10 hover:text-snow"

/**
 * Only the PDF on the screen, or only the break. Both use the browser's own full screen too, where there is one
 * (iPhones don't have it). After a break they get back what they had before it.
 */
function useFullScreen(startOnBreak: boolean) {
  const [fullScreen, setPdf] = useState(false)
  const [breakScreen, setBreak] = useState(startOnBreak)
  const wanted = useRef(false)

  // Pressing Esc leaves the browser's full screen without telling our buttons.
  useEffect(() => {
    const follow = () => {
      if (document.fullscreenElement) return
      setPdf(false)
      setBreak(false)
    }
    document.addEventListener("fullscreenchange", follow)
    return () => {
      document.removeEventListener("fullscreenchange", follow)
      if (document.fullscreenElement) void document.exitFullscreen()
    }
  }, [])

  const fill = useCallback((on: boolean) => {
    wanted.current = on
    const leave = () => { if (!wanted.current && document.fullscreenElement) void document.exitFullscreen() }
    if (!on) leave()
    // If it's refused, it only fills the window. If they've left again by the time it's allowed, it has to go.
    else if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().then(leave, () => {})
  }, [])

  const setFullScreen = useCallback((on: boolean) => {
    setPdf(on)
    fill(on)
  }, [fill])

  const setBreakScreen = (on: boolean) => {
    setBreak(on)
    fill(on || fullScreen)
  }

  return { fullScreen, setFullScreen, breakScreen, setBreakScreen }
}

const SAVE_AFTER = 800

/** Saves the page they're on once they've stopped on it for a moment. */
function useSavedPage(readingId?: number) {
  const [notSaved, setNotSaved] = useState(false)
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; send: () => void }>(null)

  const onPage = useCallback((page: number, pages: number) => {
    if (!readingId) return
    if (waiting.current) clearTimeout(waiting.current.timer)

    const send = () => {
      waiting.current = null
      void sendJSON("PATCH", `/room/${readingId}`, { last_page: page, page_count: pages }).then((saved) => setNotSaved(!saved))
    }
    const timer = setTimeout(() => {
      send()
      // The browser's Back button brings back this page as it was, so it has to know the new page too.
      router.replaceProp("reading.last_page", page)
    }, SAVE_AFTER)
    waiting.current = { timer, send }
  }, [readingId])

  // Leaving, or opening another PDF, saves the page straight away.
  useEffect(() => () => {
    if (!waiting.current) return
    clearTimeout(waiting.current.timer)
    waiting.current.send()
  }, [readingId])

  return { onPage, notSaved }
}
