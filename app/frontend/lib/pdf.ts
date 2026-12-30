// PDF.js, the PDF reader inside Firefox. It's big, so it's only loaded when a PDF is opened.
// The "legacy" build also works on phones and browsers that are a few years old.
import rendererUrl from "pdfjs-dist/legacy/build/pdf.renderer.min.mjs?url"
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"

// Files some PDFs need: fonts they mention but don't include, and readers for the pictures in scanned pages.
const EXTRAS = import.meta.glob<string>([
  "../../../node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}",
  "../../../node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm",
], { query: "?url&no-inline", import: "default", eager: true })

const extraUrls = new Map(Object.entries(EXTRAS).map(([path, url]) => [path.split("/").pop(), url]))

/** Hands PDF.js those files. Their addresses change with every build, so it can't work them out itself. */
class ExtraFiles {
  async fetch({ filename }: { filename: string }) {
    const url = extraUrls.get(filename)
    const response = url && await fetch(url)
    if (!response || !response.ok) throw new Error(`Couldn't load ${filename}`)
    return new Uint8Array(await response.arrayBuffer())
  }
}

async function load() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs")
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  // Draws the pages away from the page itself, so scrolling doesn't wait for them.
  pdfjs.GlobalWorkerOptions.rendererSrc = rendererUrl
  // The viewer looks for the engine as it loads, so it has to come second.
  const [viewer] = await Promise.all([
    import("pdfjs-dist/legacy/web/pdf_viewer.mjs"),
    import("pdfjs-dist/legacy/web/pdf_viewer.css"),
  ])
  return { pdfjs, viewer, ExtraFiles }
}

let engine: ReturnType<typeof load> | undefined

export function loadPdfEngine() {
  // Forgotten if it fails, so trying again really tries again.
  engine ??= load().catch((error) => {
    engine = undefined
    throw error
  })
  return engine
}

/** A PDF on the student's own computer, or one kept by the app. */
export type PdfSource = File | { url: string; bytes: number }

// How much is asked for at a time. PDF.js's own 64 KB means a lot of waiting for the server.
export const PART = 512 * 1024
// How many parts after the one being read are loaded before they're needed.
const PARTS_AHEAD = 4

/**
 * Gives PDF.js the parts of a PDF it asks for, so the first page shows without waiting for the whole file.
 * We load them ourselves because PDF.js also downloads the whole file at the same address, and Chrome then
 * holds back each part for up to 20 seconds.
 */
export function pdfParts(source: PdfSource, signal: AbortSignal) {
  if (source instanceof File) {
    return { bytes: source.size, ready: Promise.resolve(), read: async (from: number, to: number) => new Uint8Array(await source.slice(from, to).arrayBuffer()) }
  }

  const { url, bytes } = source
  // By where they start. Empty once PDF.js has them, because it keeps its own copy.
  const parts = new Map<number, Promise<Uint8Array> | null>()
  let needed = 0
  let loadingAhead = false

  const load = (from: number, keepTrying = true) => {
    const part = loadPart(url, from, Math.min(from + PART, bytes), signal, keepTrying)
    parts.set(from, part)
    // Forgotten if it fails, so asking again really asks again.
    part.catch(() => parts.delete(from))
    return part
  }

  // One at a time, and only while PDF.js isn't waiting for something else.
  const loadAhead = async (next: number) => {
    if (loadingAhead) return
    loadingAhead = true
    try {
      for (let from = next; from < Math.min(next + PARTS_AHEAD * PART, bytes) && !needed; from += PART) {
        if (!parts.has(from)) await load(from)
      }
    } catch { /* It's asked for again when it's needed. */ }
    loadingAhead = false
  }

  // Every PDF is opened from its start and its end, where the list of what's in it is.
  const ready = load(0, false)
  const end = Math.floor((bytes - 1) / PART) * PART
  if (end > 0) void load(end)

  return {
    bytes,
    /** Fails if the PDF can't be opened at all. */
    ready: ready.then(() => {}),
    /** PDF.js always starts at the start of a part, but can ask for several at once. */
    read: async (from: number, to: number) => {
      const starts = Array.from({ length: Math.ceil((to - from) / PART) }, (_, i) => from + i * PART)
      const all = new Uint8Array(to - from)
      needed++
      try {
        await Promise.all(starts.map(async (start) => {
          all.set(await (parts.get(start) ?? load(start)), start - from)
          parts.set(start, null)
        }))
      } finally {
        needed--
      }
      void loadAhead(to)
      return all
    },
  }
}

/** Keeps trying while the connection is gone, so a page they scrolled to appears once it's back. */
async function loadPart(url: string, from: number, to: number, signal: AbortSignal, keepTrying: boolean) {
  for (let tries = 1; ; tries++) {
    try {
      const response = await fetch(url, {
        // Asking for JSON makes the app answer with an error once the log-in has run out, not with the log-in page.
        headers: { Accept: "application/json", Range: `bytes=${from}-${to - 1}` },
        cache: "no-store",
        signal,
      })
      if (response.status !== 206) throw Object.assign(new Error(`The PDF answered ${response.status}`), { status: response.status })
      return new Uint8Array(await response.arrayBuffer())
    } catch (error) {
      const { status = 0 } = error as { status?: number }
      if (signal.aborted || (status >= 400 && status < 500) || (!keepTrying && tries === 3)) throw error
      await new Promise((resolve) => setTimeout(resolve, Math.min(tries, 5) * 1000))
    }
  }
}

/** What to tell the student when a PDF doesn't open. */
export function pdfProblem(error: unknown) {
  const { name, status } = error as { name?: string; status?: number }
  if (name === "PasswordException") return "This PDF is locked with a password. Save a copy without the password and add that one."
  if (name === "InvalidPDFException") return "This PDF is damaged, so it can't be opened."
  if (name === "NotReadableError" || name === "NotFoundError") return "Your browser can't read that file any more. Refresh the page and open it again."
  if (status === 401) return "You've been logged out. Log in again to keep reading."
  if (status === 404) return "This PDF isn't here any more."
  return "The PDF didn't load. Check your connection and try again."
}
