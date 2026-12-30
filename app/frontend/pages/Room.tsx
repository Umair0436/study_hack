import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react"
import { Head, Link, router, usePage } from "@inertiajs/react"
import { AlertCircle, ArrowLeft, Coffee } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { BreakScreen } from "@/components/BreakScreen"
import { PdfReader } from "@/components/PdfReader"
import { GLASS, PHASE_LABEL, SceneMenu, SoundMenu, TimerPill } from "@/components/RoomControls"
import { RoomFiles, type RoomFile } from "@/components/RoomFiles"
import { Scene } from "@/components/Scene"
import { sendJSON } from "@/lib/api"
import { clock, useFocusTimer } from "@/lib/focusTimer"
import { askBeforeLeaving } from "@/lib/leaving"
import { savedScene, savePicture, saveScene, type SceneId } from "@/lib/scenes"
import { chime, useRoomSound, wakeSound, wakeSoundOnTouch } from "@/lib/sounds"
import type { SharedProps } from "@/types"

type Reading = { id: number; title: string; last_page: number; bytes: number }

/**
 * The study room. Choosing a PDF is a normal page of the app. Reading it fills the screen, with a background to study in.
 * Both are this one page, so the focus timer, the sound and a PDF being sent carry on from one to the other.
 */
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
  /** The page on screen, once the PDF is open. */
  const seen = useRef<Seen>(null)
  const { added, add } = useAddedPdf(reading, seen)
  const { onPage, notSaved } = useSavedPage(reading, added !== undefined, seen)
  const title = reading?.title ?? added?.file.name.replace(/\.pdf$/i, "")
  // Straight from their computer if they've just added it, so nothing has to be downloaded.
  const { id, bytes } = reading ?? {}
  const kept = useMemo(() => id && bytes ? { url: `/room/${id}/file`, bytes } : undefined, [id, bytes])
  const source = added?.file ?? kept
  const open = source !== undefined

  const sound = useRoomSound()
  const focus = useFocusTimer(chime)
  useEffect(() => focus.running ? wakeSoundOnTouch() : undefined, [focus.running])
  const resting = focus.phase !== "focus"
  const { fullScreen, setFullScreen, breakScreen, setBreakScreen } = useFullScreen(open && resting && focus.running)
  // The list of PDFs is never full screen.
  const onlyPdf = fullScreen && open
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
    <>
      <Head title={news ?? title ?? "Study room"} />

      {!open && (
        // Stays under a break, so it's just as they left it afterwards.
        <div inert={onBreak}>
          <AppLayout>
            <RoomFiles files={files} uploadsLeft={uploads_left} bytesUsed={bytes_used} bytesLimit={bytes_limit} onAdd={add}>
              <TimerPill timer={timer} />
              <div className={`p-1 sm:relative ${GLASS}`}><SoundMenu sound={sound} /></div>
            </RoomFiles>
          </AppLayout>
        </div>
      )}

      {(open || onBreak) && (
        <div className="study-room fixed inset-0 z-50 flex flex-col overflow-hidden bg-room transition-opacity duration-500 motion-reduce:transition-none starting:opacity-0">
          {(!onlyPdf || onBreak) && <Scene scene={scene} picture={picture} />}

          {source && (
            <>
              <header className={`relative z-20 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 p-3 ${onlyPdf ? "hidden" : "grid"} ${away}`}>
                <div className={`flex min-w-0 items-center gap-1 justify-self-start p-1 ${GLASS}`}>
                  <Link href="/room" preserveState aria-label="Back to your PDFs" title="Back to your PDFs"
                    className="grid size-9 shrink-0 place-items-center rounded-xl text-snow/70 transition hover:bg-snow/10 hover:text-snow">
                    <ArrowLeft className="size-4" />
                  </Link>
                  <p className="truncate pr-3 pl-1 text-sm font-semibold max-md:hidden">{title}</p>
                </div>
                <TimerPill timer={timer} />
                <div className={`flex items-center gap-1 justify-self-end p-1 sm:relative ${GLASS}`}>
                  <SoundMenu sound={sound} />
                  <SceneMenu scene={scene} picture={picture} problem={pictureProblem} onPick={pick} onPicture={(file) => void addPicture(file)} />
                </div>
              </header>

              {notSaved && (
                <p role="alert" className={`relative z-10 mx-3 mb-3 flex shrink-0 items-center gap-2 self-center px-4 py-2 text-sm ${GLASS} ${away}`}>
                  <AlertCircle className="size-4 shrink-0 text-red-300" /> Your page isn't being saved. Check your connection, or log in again in another tab.
                </p>
              )}

              <main className={`relative min-h-0 flex-1 ${away}`}>
                <PdfReader key={added?.key ?? id} source={source} startPage={reading?.last_page ?? 1} onPage={onPage}
                  fullScreen={fullScreen} onFullScreen={setFullScreen} extra={onlyPdf && (timer.running || resting) ? <BarTimer time={time} onBreak={timer.running ? undefined : timer.start} /> : undefined} />
                {added && added.state !== "kept" && <Sending added={added} onRetry={() => add(added.file)} />}
              </main>
            </>
          )}

          {onBreak && <BreakScreen timer={timer} scene={scene} reading={open} onFocus={timer.start} onLeave={() => setBreakScreen(false)} />}
        </div>
      )}
    </>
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

/** Above the page bar while a new PDF is on its way to the app. */
function Sending({ added: { state, percent }, onRetry }: { added: Added; onRetry: () => void }) {
  const failed = state === "failed"
  return (
    <div role={failed ? "alert" : undefined} className={`absolute bottom-18 left-1/2 z-10 w-max max-w-[92%] -translate-x-1/2 px-4 py-2 text-center text-sm ${GLASS}`}>
      {failed ? (
        <>
          Your PDF wasn't saved. Check your connection.{" "}
          <button type="button" onClick={onRetry} className="font-semibold text-glow underline underline-offset-2">Try again</button>
        </>
      ) : (
        <>
          <span className="font-semibold tabular-nums">{percent < 100 ? `Saving ${Math.floor(percent)}%` : "Almost saved"}</span>
          <span className="text-snow/70"> · <span className="max-sm:hidden">You can read now. </span>Keep this page open.</span>
        </>
      )}
    </div>
  )
}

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

type Seen = { page: number; pages: number } | null

/** A PDF they've just picked. It opens from their computer straight away and is sent to the app while they read. */
type Added = { key: string; file: File; percent: number; state: "sending" | "failed" | "kept"; readingId?: number }

let opened = 0
// A new key opens the PDF again.
const newKey = () => `added-${++opened}`

function useAddedPdf(reading: Reading | null, seen: RefObject<Seen>) {
  const [added, setAdded] = useState<Added>()
  const waiting = added !== undefined && added.state !== "kept"
  const unsent = waiting && (added.state === "failed" || added.percent < 100)

  const send = (file: File) => {
    // Trying again leaves the PDF open where it is.
    const again = waiting && added.file === file
    if (!again) seen.current = null
    setAdded({ key: again ? added.key : newKey(), file, percent: 0, state: "sending" })

    router.post("/room", { file }, {
      forceFormData: true,
      // Keeps the timer, the sound and the open PDF as they are.
      preserveState: true,
      showProgress: false,
      onProgress: (progress) => setAdded((now) => now && { ...now, percent: progress?.percentage ?? 0 }),
      onSuccess: ({ props }) => {
        const kept = props.reading as Reading | null
        if (!kept) return
        // They'd added this one before. It starts again where they left off, unless they've already read on.
        const moveOn = kept.last_page > 1 && (seen.current?.page ?? 1) === 1
        const key = moveOn ? newKey() : undefined
        setAdded((now) => now && { ...now, state: "kept", readingId: kept.id, key: key ?? now.key })
      },
      // The list says what's wrong with it.
      onError: () => setAdded(undefined),
      // Shown beside the PDF instead, so they don't lose their place.
      onHttpException: () => false,
      onNetworkError: () => false,
      onFinish: ({ cancelled, interrupted }) => setAdded((now) => {
        if (now?.state !== "sending") return now
        return cancelled || interrupted ? undefined : { ...now, state: "failed" }
      }),
    })
  }

  // Going somewhere else stops the upload, so ask first.
  useEffect(() => {
    if (!waiting) return
    return askBeforeLeaving(() => {
      if (!confirm("Your PDF isn't saved yet. If you leave now, you'll have to add it again. Leave anyway?")) return false
      setAdded(undefined)
      return true
    })
  }, [waiting])
  useEffect(() => {
    if (!unsent) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [unsent])

  // Once it's kept it's one of their PDFs, so it's only used while that one is open.
  return { added: added && (waiting || added.readingId === reading?.id) ? added : undefined, add: send }
}

const SAVE_AFTER = 800

/** Saves the page they're on once they've stopped on it for a moment. A PDF they've just added can only be saved once the app has it. */
function useSavedPage(reading: Reading | null, justAdded: boolean, seen: RefObject<Seen>) {
  const [notSaved, setNotSaved] = useState(false)
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; send: () => void }>(null)
  const id = useRef<number>(undefined)
  const readingId = reading?.id

  const onPage = useCallback((page: number, pages: number) => {
    seen.current = { page, pages }
    const readingId = id.current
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
  }, [seen])

  useEffect(() => {
    id.current = readingId
    // What they read while it was being sent. One they'd added before keeps its page if they haven't moved.
    if (reading && justAdded && seen.current && (seen.current.page > 1 || reading.last_page === 1)) onPage(seen.current.page, seen.current.pages)

    return () => {
      // Leaving, or opening another PDF, saves the page straight away.
      if (waiting.current) {
        clearTimeout(waiting.current.timer)
        waiting.current.send()
      }
      // Forgotten once they leave this PDF, or it would be saved as the page of the next one. Without an id it's
      // the PDF being sent, which is about to get one.
      if (readingId) seen.current = null
    }
    // Only when another PDF opens, not each time its page is saved.
  }, [readingId])

  return { onPage, notSaved }
}
