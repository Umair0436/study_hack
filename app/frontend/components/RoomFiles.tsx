import { useRef, useState } from "react"
import { Link, router, usePage } from "@inertiajs/react"
import { FileText, Plus, Trash2 } from "lucide-react"
import { GLASS } from "@/components/RoomControls"
import { extensionOf, megabytes } from "@/lib/files"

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
export function RoomFiles({ files, uploadsLeft, bytesUsed, bytesLimit }: {
  files: RoomFile[]
  uploadsLeft: number
  /** How big the PDFs added here are together, and how big they can be. */
  bytesUsed: number
  bytesLimit: number
}) {
  const errors = usePage().props.errors as Record<string, string | string[]>
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [problem, setProblem] = useState<string>()
  /** How much has been sent, while a PDF is uploading. */
  const [percent, setPercent] = useState<number>()
  const uploading = percent !== undefined
  const shownProblem = problem ?? [errors.file].flat()[0]

  const upload = (file?: File) => {
    if (!file || uploading) return
    if (extensionOf(file.name) !== "pdf") return setProblem("Only PDFs open here for now. Save it as a PDF first.")
    // The app checks this too. Here it saves them a long upload that would be turned down.
    if (file.size > bytesLimit) return setProblem(`That PDF is ${megabytes(file.size)}. The most you can keep here is ${megabytes(bytesLimit)}.`)
    if (bytesUsed + file.size > bytesLimit) {
      return setProblem(`That PDF is ${megabytes(file.size)} and you have ${megabytes(bytesLimit - bytesUsed)} left. Remove one first, or pick a smaller one.`)
    }

    setProblem(undefined)
    router.post("/room", { file }, {
      forceFormData: true,
      // Keeps the timer and the sound as they are.
      preserveState: true,
      onStart: () => setPercent(0),
      onProgress: (progress) => setPercent(progress?.percentage ?? 0),
      onFinish: () => setPercent(undefined),
    })
  }

  const remove = (file: RoomFile) => {
    if (confirm(`Remove "${file.title}"? This can't be undone.`)) router.delete(file.remove_href!, { preserveState: true, preserveScroll: true })
  }

  return (
    <div className="h-full overflow-y-auto px-3 pt-4 pb-10 sm:pt-[8vh]">
      <div className={`mx-auto max-w-xl p-5 sm:p-7 ${GLASS}`}>
        <h1 className="text-2xl font-bold tracking-tight">What are you reading?</h1>

        <input ref={input} type="file" accept=".pdf,application/pdf" className="hidden"
          onChange={(e) => { upload(e.target.files?.[0]); e.target.value = "" }} />
        <button type="button" disabled={uploading || uploadsLeft === 0} onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files[0]) }}
          className={`mt-5 flex w-full items-center gap-4 rounded-2xl p-4 text-left transition disabled:cursor-not-allowed ${
            dragging ? "bg-glow/25 ring-2 ring-glow" : "bg-snow/8 enabled:hover:bg-snow/15"
          }`}>
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-glow text-room"><Plus className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">
              {uploading ? (percent < 100 ? `Uploading… ${Math.round(percent)}%` : "Almost there…") : uploadsLeft === 0 ? "You've added all your PDFs" : "Open a PDF"}
            </span>
            <span className="block text-sm text-snow/60">
              {uploadsLeft === 0 ? "Remove one below to add another." : "Choose a file or drop it here. It doesn't use up a study set."}
            </span>
            {uploading && (
              <span className="mt-2 block h-1 overflow-hidden rounded-full bg-snow/15">
                <span className="block h-full rounded-full bg-glow transition-all" style={{ width: `${percent}%` }} />
              </span>
            )}
          </span>
        </button>
        {shownProblem && <p role="alert" className="mt-3 text-sm text-red-300">{shownProblem}</p>}

        {files.length > 0 && (
          <ul className="mt-5 -mx-2">
            {files.map((file) => (
              <li key={file.key} className="group flex items-center rounded-xl transition hover:bg-snow/8">
                <Link href={file.href} preserveState className="flex min-w-0 flex-1 items-center gap-4 px-2 py-2.5">
                  <Progress file={file} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{file.title}</span>
                    <span className="block text-xs text-snow/60">{progressOf(file)}</span>
                  </span>
                </Link>
                {file.remove_href && (
                  <button type="button" onClick={() => remove(file)} aria-label={`Remove ${file.title}`} title="Remove"
                    className="mr-1 grid size-9 shrink-0 place-items-center rounded-xl text-snow/40 transition hover:bg-snow/10 hover:text-red-300">
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-5 text-xs text-snow/50">
          PowerPoint or Word? Save it as a PDF first, then open it here.
          {bytesUsed > 0 && ` You've used ${megabytes(bytesUsed)} of ${megabytes(bytesLimit)}.`}
        </p>
      </div>
    </div>
  )
}

const RING = 2 * Math.PI * 16

/** A file icon with a ring around it that fills up as they read. */
function Progress({ file: { opened, last_page, page_count } }: { file: RoomFile }) {
  const part = opened && last_page && page_count ? Math.min(last_page / page_count, 1) : 0
  return (
    <span className="relative grid size-10 shrink-0 place-items-center text-snow/70">
      <svg viewBox="0 0 36 36" aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2" className="stroke-snow/15" />
        {part > 0 && <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2" strokeLinecap="round" strokeDasharray={`${part * RING} ${RING}`} className="stroke-glow" />}
      </svg>
      <FileText className="size-4" />
    </span>
  )
}

function progressOf({ opened, last_page, page_count }: RoomFile) {
  if (opened && last_page) return page_count ? `Page ${last_page} of ${page_count}` : `Page ${last_page}`
  return page_count ? `${page_count} page${page_count === 1 ? "" : "s"}` : "Not opened yet"
}
