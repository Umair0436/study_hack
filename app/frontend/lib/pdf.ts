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

/** What to tell the student when a PDF doesn't open. */
export function pdfProblem(error: unknown) {
  const { name, status } = error as { name?: string; status?: number }
  if (name === "PasswordException") return "This PDF is locked with a password. Save a copy without the password and add that one."
  if (name === "InvalidPDFException") return "This PDF is damaged, so it can't be opened."
  if (status === 401) return "You've been logged out. Log in again to keep reading."
  if (status === 404) return "This PDF isn't here any more."
  return "The PDF didn't load. Check your connection and try again."
}
