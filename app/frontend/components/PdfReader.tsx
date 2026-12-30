import { memo, useEffect, useRef, useState, type ReactNode } from "react"
import type { PDFViewer } from "pdfjs-dist/legacy/web/pdf_viewer.mjs"
import { AlertCircle, Loader2, Maximize, Minimize, Minus, Plus } from "lucide-react"
import { GLASS, IconButton } from "@/components/RoomControls"
import { loadPdfEngine, PART, pdfParts, pdfProblem, type PdfSource } from "@/lib/pdf"

// A page is made as wide as the reader, up to this many pixels. The background shows beside it.
const MAX_WIDTH = 980
// In full screen only upright pages have a limit, so their text doesn't get huge. Slides fill the screen.
const MAX_WIDTH_FULL_SCREEN = 1300
// How many pages are drawn before the student gets to them. PDF.js itself only does one.
// It keeps 10 drawn pages, so this has to stay well under that.
const PAGES_AHEAD = 4
// In files bigger than this, which can have thousands of pages, a page is only prepared once it's near the screen.
const LONG = 10 * 1024 * 1024
// How long to wait for a part of the PDF before saying that something may be wrong. It keeps trying after that.
const SLOW_AFTER = 10_000

/** Makes the viewer draw the next few pages once the ones on screen are done. */
function drawAhead(viewer: PDFViewer) {
  const queue = viewer.renderingQueue!
  const nearest = queue.getHighestPriority.bind(queue)
  queue.getHighestPriority = (visible, views, down, ...rest) => {
    const view = nearest(visible, views, down, ...rest)
    const { first, last } = visible as { first?: { id: number }; last?: { id: number } }
    if (view || !first || !last) return view
    for (let i = 1; i <= PAGES_AHEAD; i++) {
      // Views are counted from 0 and pages from 1.
      const next = views[(down ? last.id + i : first.id - i) - 1]
      if (next && !queue.isViewFinished(next)) return next
    }
    return null
  }
}

function fit(viewer: PDFViewer, fullScreen: boolean) {
  viewer.currentScaleValue = "page-width"
  const { width, height } = viewer.getPageView(viewer.currentPageNumber - 1) as { width: number; height: number }
  const most = !fullScreen ? MAX_WIDTH : width > height ? Infinity : MAX_WIDTH_FULL_SCREEN
  if (width > most) viewer.currentScale *= most / width
}

/** A PDF you scroll through. Only the pages near the screen are drawn, so long ones stay quick. */
export const PdfReader = memo(function PdfReader({ source, startPage, onPage, fullScreen, onFullScreen, extra }: {
  /** Keep it the same between renders. */
  source: PdfSource
  startPage: number
  /** Called with the page on screen and how many there are. Keep it the same between renders. */
  onPage: (page: number, pages: number) => void
  fullScreen: boolean
  onFullScreen: (on: boolean) => void
  /** Shown at the start of the page bar. */
  extra?: ReactNode
}) {
  const container = useRef<HTMLDivElement>(null)
  const viewer = useRef<PDFViewer>(null)
  // Where to open. Later changes to the page come from scrolling, not from here. Trying again changes it.
  const [opening, setOpening] = useState({ page: startPage })
  const [page, setPage] = useState(startPage)
  const [pages, setPages] = useState(0)
  const [percent, setPercent] = useState(100)
  const [problem, setProblem] = useState<string>()
  const [slow, setSlow] = useState(false)
  // Whether the page follows the width of the reader. Zooming turns that off.
  const fitted = useRef(true)
  const full = useRef(fullScreen)

  useEffect(() => {
    const box = container.current!
    const leaving = new AbortController()
    const { signal } = leaving
    let close = () => {}

    const failed = (error: unknown) => {
      if (signal.aborted) return
      console.error(error)
      setProblem(pdfProblem(error))
    }

    const late = new Set<Promise<unknown>>()
    /** Lets the student know while this takes too long. */
    const watch = <T,>(loading: Promise<T>) => {
      const timer = setTimeout(() => {
        if (signal.aborted) return
        late.add(loading)
        setSlow(true)
      }, SLOW_AFTER)
      return loading.finally(() => {
        clearTimeout(timer)
        if (late.delete(loading) && !signal.aborted) setSlow(late.size > 0)
      })
    }

    const open = async () => {
      const parts = pdfParts(source, signal)
      const [{ pdfjs, viewer: web, ExtraFiles }] = await watch(Promise.all([loadPdfEngine(), parts.ready]))
      if (signal.aborted) return

      const range = new pdfjs.PDFDataRangeTransport(parts.bytes, null)
      range.requestDataRange = (from, to) => {
        watch(parts.read(from, to)).then((part) => { if (!signal.aborted) range.onDataRange(from, part) }).catch(failed)
      }
      const loading = pdfjs.getDocument({
        range,
        disableStream: true,
        disableAutoFetch: parts.bytes > LONG,
        rangeChunkSize: PART,
        // Lets the graphics chip draw. Without it each page takes more than twice as long to show.
        enableHWA: true,
        BinaryDataFactory: ExtraFiles,
        useWorkerFetch: false,
      })
      close = () => void loading.destroy()

      const pdf = await loading.promise
      if (signal.aborted) return

      const eventBus = new web.EventBus()
      const linkService = new web.PDFLinkService({ eventBus, externalLinkTarget: web.LinkTarget.BLANK })
      const shown = new web.PDFViewer({
        container: box,
        eventBus,
        linkService,
        removePageBorders: true,
        annotationMode: pdfjs.AnnotationMode.ENABLE,
      })
      linkService.setViewer(shown)
      drawAhead(shown)
      close = () => {
        viewer.current = null
        shown.setDocument(null)
        linkService.setDocument(null)
        void loading.destroy()
      }

      eventBus.on("pagesinit", () => {
        fit(shown, full.current)
        shown.currentPageNumber = Math.min(opening.page, pdf.numPages)
        viewer.current = shown
        setPages(pdf.numPages)
        setPage(shown.currentPageNumber)
        onPage(shown.currentPageNumber, pdf.numPages)
        // So the arrow keys and space bar scroll the PDF straight away.
        if (document.activeElement === document.body) box.focus({ preventScroll: true })
      })
      eventBus.on("pagechanging", ({ pageNumber }: { pageNumber: number }) => {
        setPage(pageNumber)
        // Before the first page is in place this is only the viewer starting at page 1.
        if (viewer.current) onPage(pageNumber, pdf.numPages)
      })
      eventBus.on("scalechanging", ({ scale }: { scale: number }) => setPercent(Math.round(scale * 100)))

      shown.setDocument(pdf)
      linkService.setDocument(pdf)

      // Until every page is known the viewer takes them all to be the size of the first. When they aren't,
      // the page they left off on moves, so go back to it unless they've started reading.
      let reading = false
      for (const event of ["wheel", "pointerdown", "touchstart", "keydown"]) {
        box.addEventListener(event, () => { reading = true }, { once: true, passive: true, signal })
      }
      await shown.pagesPromise
      if (!signal.aborted && !reading && !shown.hasEqualPageSizes) shown.currentPageNumber = Math.min(opening.page, pdf.numPages)
    }

    open().catch(failed)

    // Pinching on a trackpad zooms the PDF and not the whole page.
    box.addEventListener("wheel", (e) => {
      if (!e.ctrlKey || !viewer.current) return
      e.preventDefault()
      fitted.current = false
      viewer.current.updateScale({ scaleFactor: Math.exp(-e.deltaY / 100), drawingDelay: 300, origin: [e.clientX, e.clientY] })
    }, { passive: false, signal })

    // Keeps the page fitted when the window changes size, unless they've zoomed.
    const resized = new ResizeObserver(() => {
      if (viewer.current && fitted.current) fit(viewer.current, full.current)
    })
    resized.observe(box)

    return () => {
      leaving.abort()
      resized.disconnect()
      close()
    }
  }, [source, opening, onPage])

  // Going in or out of full screen fits the page again.
  useEffect(() => {
    full.current = fullScreen
    fitted.current = true
    if (viewer.current) fit(viewer.current, full.current)
    container.current?.focus({ preventScroll: true })
  }, [fullScreen])

  const zoom = (change: (viewer: PDFViewer) => void) => {
    if (!viewer.current) return
    fitted.current = false
    change(viewer.current)
  }

  const goTo = (number: number) => {
    if (viewer.current) viewer.current.currentPageNumber = Math.min(Math.max(number, 1), pages)
  }

  return (
    <div className="relative h-full text-snow">
      {/* PDF.js fills this in, and needs it placed exactly like this. */}
      <div ref={container} tabIndex={0} aria-label="PDF pages" className="pdf-pages absolute inset-0 overflow-auto outline-none">
        <div className="pdfViewer" />
      </div>

      {!problem && (slow || !pages) && (
        <p role="status" className={`absolute left-1/2 z-10 flex w-max max-w-[92%] -translate-x-1/2 items-center gap-3 px-5 py-3 text-sm font-medium ${pages ? "bottom-18" : "top-1/3"} ${GLASS}`}>
          <Loader2 className="size-4 shrink-0 animate-spin" />
          {slow ? "This is taking longer than usual. Check your connection. We're still trying." : "Opening your PDF…"}
        </p>
      )}
      {problem && (
        <div role="alert" className={`absolute top-1/4 left-1/2 w-80 max-w-[90%] -translate-x-1/2 p-6 text-center ${GLASS}`}>
          <AlertCircle className="mx-auto size-6 text-red-300" />
          <p className="mt-3 text-sm">{problem}</p>
          <button type="button" onClick={() => { setProblem(undefined); setSlow(false); setPages(0); setOpening({ page }) }}
            className="mt-4 rounded-xl bg-snow px-4 py-2 text-sm font-semibold text-room transition hover:bg-glow">
            Try again
          </button>
        </div>
      )}

      {pages > 0 && (
        <div className={`absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center p-1 ${GLASS}`}>
          {extra}
          <PageBox key={page} page={page} pages={pages} onGo={goTo} />
          <span className="mx-1 h-5 w-px bg-snow/15" />
          <IconButton label="Zoom out" onClick={() => zoom((v) => v.decreaseScale())}><Minus className="size-4" /></IconButton>
          <button type="button" onClick={() => zoom((v) => { fitted.current = true; fit(v, full.current) })} aria-label={`Zoom is ${percent}%. Fit the page again`} title="Fit the page again"
            className="w-12 rounded-lg py-1.5 text-center text-xs font-semibold text-snow/70 tabular-nums transition hover:text-snow">
            {percent}%
          </button>
          <IconButton label="Zoom in" onClick={() => zoom((v) => v.increaseScale())}><Plus className="size-4" /></IconButton>
          <span className="mx-1 h-5 w-px bg-snow/15" />
          <IconButton label={fullScreen ? "Leave full screen" : "Full screen"} onClick={() => onFullScreen(!fullScreen)}>
            {fullScreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
          </IconButton>
        </div>
      )}
    </div>
  )
})

/** "12 / 184". Type a number and press Enter to jump there. Starts again (by its key) when the page changes. */
function PageBox({ page, pages, onGo }: { page: number; pages: number; onGo: (page: number) => void }) {
  const [typed, setTyped] = useState(String(page))
  const go = () => {
    const number = parseInt(typed, 10)
    if (number && number !== page) onGo(number)
    setTyped(String(page))
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); go() }} className="flex items-center gap-1.5 pr-2 pl-1 text-sm font-semibold tabular-nums">
      <input
        value={typed}
        onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))}
        onFocus={(e) => e.target.select()}
        onBlur={() => setTyped(String(page))}
        inputMode="numeric"
        aria-label="Page number"
        title="Type a page and press Enter"
        className="w-13 rounded-lg border-0 bg-snow/10 px-1 py-1.5 text-center text-sm font-semibold text-snow focus:bg-snow/20 focus:ring-2 focus:ring-glow"
      />
      <span className="whitespace-nowrap text-snow/60">/ {pages}</span>
    </form>
  )
}
