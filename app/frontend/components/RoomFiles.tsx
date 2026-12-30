import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link, router, usePage } from "@inertiajs/react"
import { ArrowRight, FileText, Plus, Trash2 } from "lucide-react"
import { ErrorText } from "@/components/ui"
import { extensionOf, megabytes } from "@/lib/files"
import { loadPdfEngine } from "@/lib/pdf"

export type RoomFile = {
  key: string
  href: string
  title: string
  /** null until it's been opened here. */
  last_page: number | null
  page_count: number | null
  opened: boolean
  /** Only PDFs added just for reading can be removed here. */
  remove_href: string | null
}

/** Every PDF the student can read here, and the box to add another. */
export function RoomFiles({ files, uploadsLeft, bytesUsed, bytesLimit, onAdd, children }: {
  files: RoomFile[]
  uploadsLeft: number
  /** How big the PDFs added here are together, and how big they can be. */
  bytesUsed: number
  bytesLimit: number
  /** Called with a PDF that fits, to open and keep. */
  onAdd: (file: File) => void
  /** The timer and sounds, beside the title. */
  children: ReactNode
}) {
  const errors = usePage().props.errors as Record<string, string | string[]>
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [problem, setProblem] = useState<string>()
  const shownProblem = problem ?? [errors.file].flat()[0]

  // Gets the reader ready while they choose, so the PDF opens straight away.
  useEffect(() => { loadPdfEngine().catch(() => {}) }, [])

  const add = (file?: File) => {
    if (!file || uploadsLeft === 0) return
    if (extensionOf(file.name) !== "pdf") return setProblem("Only PDFs open here for now. Save it as a PDF first.")
    // The app checks this too. Here it saves them a long upload that would be turned down.
    if (file.size > bytesLimit) return setProblem(`That PDF is ${megabytes(file.size)}. The most you can keep here is ${megabytes(bytesLimit)}.`)
    if (bytesUsed + file.size > bytesLimit) {
      return setProblem(`That PDF is ${megabytes(file.size)} and you have ${megabytes(bytesLimit - bytesUsed)} left. Remove one first, or pick a smaller one.`)
    }

    onAdd(file)
  }

  const remove = (file: RoomFile) => {
    if (confirm(`Remove "${file.title}"? This can't be undone.`)) router.delete(file.remove_href!, { preserveState: true, preserveScroll: true })
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Study room</h1>
          <p className="mt-1 text-stone-500">Pick a PDF to read it full screen.</p>
        </div>
        <div className="room-on-page relative z-20 flex items-center gap-3 max-sm:w-full">{children}</div>
      </div>

      <input ref={input} type="file" accept=".pdf,application/pdf" className="hidden"
        onChange={(e) => { add(e.target.files?.[0]); e.target.value = "" }} />
      <button type="button" disabled={uploadsLeft === 0} onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); add(e.dataTransfer.files[0]) }}
        className={`mt-8 flex w-full items-center gap-4 rounded-2xl border-2 border-dashed p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
          dragging ? "border-stone-900 bg-marker-soft" : "border-stone-300 bg-white enabled:hover:border-stone-900"
        }`}>
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-marker text-stone-900"><Plus className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">
            {uploadsLeft === 0 ? "You've added all your PDFs" : "Open a PDF"}
          </span>
          <span className="block text-sm text-stone-500">
            {uploadsLeft === 0 ? "Remove one below to add another." : "Choose a file or drop it here. It doesn't use up a study set."}
          </span>
        </span>
      </button>
      {shownProblem && <div role="alert" className="mt-3"><ErrorText>{shownProblem}</ErrorText></div>}

      {files.length > 0 && (
        <section aria-labelledby="your-pdfs">
          <h2 id="your-pdfs" className="mt-10 mb-3 text-lg font-bold tracking-tight">Your PDFs</h2>
          <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200/70">
            {files.map((file) => (
              <li key={file.key} className="group flex items-center transition hover:bg-stone-50">
                <Link href={file.href} preserveState className="flex min-w-0 flex-1 items-center gap-4 py-3.5 pl-5">
                  <Progress file={file} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{file.title}</span>
                    <span className="block text-sm text-stone-500">{progressOf(file)}</span>
                  </span>
                  <ArrowRight className="mr-5 size-4 shrink-0 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-stone-900" />
                </Link>
                {file.remove_href && (
                  <button type="button" onClick={() => remove(file)} aria-label={`Remove ${file.title}`} title="Remove"
                    className="mr-3 -ml-2 grid size-9 shrink-0 place-items-center rounded-xl text-stone-400 transition hover:bg-red-50 hover:text-red-600">
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-4 text-xs text-stone-500">
        PowerPoint or Word? Save it as a PDF first, then open it here.
        {bytesUsed > 0 && ` You've used ${megabytes(bytesUsed)} of ${megabytes(bytesLimit)}.`}
      </p>
    </>
  )
}

const RING = 2 * Math.PI * 16

/** A file icon with a ring around it that fills up as they read. */
function Progress({ file: { opened, last_page, page_count } }: { file: RoomFile }) {
  const part = opened && last_page && page_count ? Math.min(last_page / page_count, 1) : 0
  return (
    <span className="relative grid size-10 shrink-0 place-items-center text-stone-500">
      <svg viewBox="0 0 36 36" aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2" className="stroke-stone-200" />
        {part > 0 && <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2" strokeLinecap="round" strokeDasharray={`${part * RING} ${RING}`} className="stroke-emerald-500" />}
      </svg>
      <FileText className="size-4" />
    </span>
  )
}

function progressOf({ opened, last_page, page_count }: RoomFile) {
  if (opened && last_page) return page_count ? `Page ${last_page} of ${page_count}` : `Page ${last_page}`
  return page_count ? `${page_count} page${page_count === 1 ? "" : "s"}` : "Not opened yet"
}
