import { useRef, useState } from "react"
import { useForm } from "@inertiajs/react"
import { FileText, Plus, UploadCloud, X } from "lucide-react"
import { Button } from "@/components/ui"

const ACCEPTED = ["pdf", "docx", "pptx", "txt", "md"]
// Only these have pages (or slides) you can pick from.
const PAGED = ["pdf", "pptx"]
// Match FlashcardGenerator::CARD_COUNT and MAX_CARDS on the server.
const DEFAULT_CARDS = 10
const MAX_CARDS = 50

function extensionOf(name: string) {
  return name.split(".").pop()?.toLowerCase() ?? ""
}

function sizeOf(file: File) {
  return file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`
}

/** Why a file can't be used, or undefined if its type is fine. */
function typeError(name: string) {
  const ext = extensionOf(name)
  if (ext === "doc" || ext === "ppt") return "Old Office files (.doc, .ppt) can't be read. Save it as .docx, .pptx or PDF first."
  if (!ACCEPTED.includes(ext)) return "Upload a PDF, Word (.docx), PowerPoint (.pptx) or text file."
}

function sameFile(a: File, b: File) {
  return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified
}

/** The upload box. Takes one file or several; each file becomes its own study set. */
export function PdfUploader({ setsLeft }: { setsLeft: number }) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [localErrors, setLocalErrors] = useState<string[]>([])
  const [someOnly, setSomeOnly] = useState(false)
  const form = useForm<{ pdf: File[]; page_from: string; page_to: string; card_count: string }>({ pdf: [], page_from: "", page_to: "", card_count: "" })

  const serverErrors = ([] as string[]).concat(form.errors.pdf ?? [])
  const errors = localErrors.length > 0 ? localErrors : serverErrors
  const files = form.data.pdf
  const outOfSets = setsLeft === 0
  // Picking pages only makes sense for one file at a time.
  const single = files.length === 1 ? files[0] : undefined
  const paged = single ? PAGED.includes(extensionOf(single.name)) : false
  const unit = single && extensionOf(single.name) === "pptx" ? "slide" : "page"

  // A page range belongs to one file, so it's forgotten when the list changes.
  const setFiles = (list: File[]) => {
    setSomeOnly(false)
    form.setData((data) => ({ ...data, pdf: list, page_from: "", page_to: "" }))
  }

  const add = (picked: File[]) => {
    if (picked.length === 0 || form.processing) return
    form.clearErrors()
    const problems: string[] = []
    const list = [...files]
    let leftOut = 0
    for (const file of picked) {
      const problem = typeError(file.name)
      if (problem) problems.push(picked.length === 1 ? problem : `${file.name}: ${problem}`)
      else if (list.some((f) => sameFile(f, file))) continue
      else if (list.length >= setsLeft) leftOut++
      else list.push(file)
    }
    if (leftOut > 0) {
      problems.push(`You have ${setsLeft} study set${setsLeft === 1 ? "" : "s"} left, so ${leftOut} file${leftOut === 1 ? " wasn't" : "s weren't"} added.`)
    }
    setLocalErrors(problems)
    if (list.length > files.length) setFiles(list)
  }

  const remove = (file: File) => {
    form.clearErrors()
    setLocalErrors([])
    setFiles(files.filter((f) => f !== file))
  }

  const submit = () => {
    if (files.length === 0) return
    const { page_from, page_to } = form.data
    if (someOnly && page_from && page_to && Number(page_from) > Number(page_to)) {
      setLocalErrors([`The first ${unit} has to come before the last one.`])
      return
    }
    const cards = form.data.card_count
    if (cards && (Number(cards) < 1 || Number(cards) > MAX_CARDS)) {
      setLocalErrors([`Pick between 1 and ${MAX_CARDS} cards.`])
      return
    }
    setLocalErrors([])
    form.transform((data) => (someOnly && paged ? data : { ...data, page_from: "", page_to: "" }))
    form.post("/sets", { forceFormData: true })
  }

  const pageInput = (key: "page_from" | "page_to", label: string, placeholder: string) => (
    <label className="flex items-center gap-2">
      <span className="text-stone-500">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        value={form.data[key]}
        placeholder={placeholder}
        disabled={form.processing}
        onChange={(e) => { setLocalErrors([]); form.setData(key, e.target.value.replace(/\D/g, "")) }}
        className="w-20 rounded-xl border border-stone-300 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900 focus:ring-2 focus:ring-marker"
      />
    </label>
  )

  return (
    <div id="upload" className="scroll-mt-28">
      <input ref={input} id="upload-file" type="file" multiple accept={ACCEPTED.map((e) => `.${e}`).join(",")} className="hidden"
        onChange={(e) => {
          add(Array.from(e.target.files ?? []))
          // Lets the same file be picked again after removing it.
          e.target.value = ""
        }} />

      {files.length === 0 ? (
        <button
          type="button"
          disabled={outOfSets}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); add(Array.from(e.dataTransfer.files)) }}
          className={`group w-full rounded-3xl border-2 border-dashed px-6 py-14 text-center transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
            dragging
              ? "scale-[1.01] border-stone-900 bg-marker-soft"
              : "border-stone-300 bg-white hover:border-stone-900"
          }`}
        >
          <span className={`mx-auto grid size-16 place-items-center rounded-2xl transition-all ${
            dragging ? "bg-marker text-stone-900" : "bg-stone-100 text-stone-700 group-hover:-translate-y-1 group-hover:bg-marker group-hover:text-stone-900"
          }`}>
            <UploadCloud className="size-8" />
          </span>
          <p className="mt-5 text-lg font-semibold text-stone-900">
            {outOfSets ? "You've made all your study sets" : dragging ? "Drop them here" : "Drop your notes here"}
          </p>
          <p className="mt-1 text-sm text-stone-500">
            {outOfSets ? "You can still study them and paste your own cards." : (
              <>or <span className="font-semibold text-stone-900 underline decoration-marker decoration-4 underline-offset-2">browse your files</span></>
            )}
          </p>
          <p className="mt-4 text-xs text-stone-400">PDF · Word · PowerPoint · Text · Pick several at once</p>
        </button>
      ) : (
        <div className="rounded-3xl bg-white p-5 ring-1 ring-stone-200">
          <ul className="space-y-4">
            {files.map((file) => (
              <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-red-50 text-red-500">
                  <FileText className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-stone-900">{file.name}</p>
                  <p className="text-sm text-stone-400">{sizeOf(file)} · {extensionOf(file.name).toUpperCase()}</p>
                </div>
                {!form.processing && (
                  <button type="button" onClick={() => remove(file)} aria-label={`Remove ${file.name}`} className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-900">
                    <X className="size-5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {!form.processing && files.length < setsLeft && (
            <button type="button" onClick={() => input.current?.click()} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-stone-500 transition hover:text-stone-900">
              <Plus className="size-4" /> Add more files
            </button>
          )}
          {files.length > 1 && (
            <p className="mt-4 text-sm text-stone-500">
              Each file becomes its own study set. To use only some pages of a file, upload it by itself.
            </p>
          )}
          {paged && (
            <div className="mt-5 rounded-2xl bg-stone-50 p-4 text-sm">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Which ${unit}s to use`}>
                {[false, true].map((only) => (
                  <button
                    key={String(only)}
                    type="button"
                    role="radio"
                    aria-checked={someOnly === only}
                    disabled={form.processing}
                    onClick={() => { setSomeOnly(only); setLocalErrors([]) }}
                    className={`rounded-full px-4 py-1.5 font-semibold transition ${
                      someOnly === only ? "bg-stone-900 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:ring-stone-900"
                    }`}
                  >
                    {only ? `Only some ${unit}s` : `All ${unit}s`}
                  </button>
                ))}
              </div>
              {someOnly && (
                <div className="mt-4">
                  <div className="flex flex-wrap items-center gap-4">
                    {pageInput("page_from", `From ${unit}`, "1")}
                    {pageInput("page_to", "to", "end")}
                  </div>
                  <p className="mt-2 text-xs text-stone-400">
                    Only in your exam? Pick just those {unit}s. Leave "to" empty to go to the end.
                  </p>
                </div>
              )}
            </div>
          )}
          {form.processing && (
            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-stone-100">
              <div className="h-full rounded-full bg-stone-900 transition-all" style={{ width: `${form.progress?.percentage ?? 15}%` }} />
            </div>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-sm">
              <span className="text-stone-500">{files.length > 1 ? "Cards in each set?" : "How many cards?"}</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_CARDS}
                value={form.data.card_count}
                placeholder={String(DEFAULT_CARDS)}
                disabled={form.processing}
                onChange={(e) => { setLocalErrors([]); form.setData("card_count", e.target.value.replace(/\D/g, "")) }}
                className="w-20 rounded-xl border border-stone-300 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900 focus:ring-2 focus:ring-marker"
              />
              <span className="text-xs text-stone-400">up to {MAX_CARDS}</span>
            </label>
            <Button size="lg" onClick={submit} disabled={form.processing || outOfSets}>
              {form.processing
                ? files.length > 1 ? "Reading your files…" : "Reading your file…"
                : files.length > 1 ? `Make ${files.length} study sets` : "Make flashcards"}
            </Button>
          </div>
        </div>
      )}

      <div className="mt-3 flex items-start justify-between gap-4 text-sm">
        <div role="alert" className="min-w-0 space-y-1 break-words text-red-600">
          {errors.map((message) => <p key={message}>{message}</p>)}
        </div>
        <span className="shrink-0 text-stone-400">
          {outOfSets ? "No study sets left" : `${setsLeft} study set${setsLeft === 1 ? "" : "s"} left`}
        </span>
      </div>
    </div>
  )
}
