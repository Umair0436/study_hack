import { useRef, useState } from "react"
import { useForm } from "@inertiajs/react"
import { FileText, UploadCloud, X } from "lucide-react"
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

export function PdfUploader({ uploadsLeft }: { uploadsLeft: number }) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [localError, setLocalError] = useState<string>()
  const [someOnly, setSomeOnly] = useState(false)
  const form = useForm<{ pdf: File | null; page_from: string; page_to: string; card_count: string }>({ pdf: null, page_from: "", page_to: "", card_count: "" })

  const serverError = Array.isArray(form.errors.pdf) ? form.errors.pdf[0] : form.errors.pdf
  const error = localError ?? serverError
  const file = form.data.pdf
  const outOfUploads = uploadsLeft === 0
  const paged = file ? PAGED.includes(extensionOf(file.name)) : false
  const unit = file && extensionOf(file.name) === "pptx" ? "slide" : "page"

  const pick = (picked?: File) => {
    form.clearErrors()
    setLocalError(undefined)
    if (!picked) return
    const ext = extensionOf(picked.name)
    if (ext === "doc" || ext === "ppt") {
      setLocalError("Old Office files (.doc, .ppt) can't be read. Save it as .docx, .pptx or PDF first.")
      return
    }
    if (!ACCEPTED.includes(ext)) {
      setLocalError("Upload a PDF, Word (.docx), PowerPoint (.pptx) or text file.")
      return
    }
    form.setData("pdf", picked)
  }

  const clear = () => {
    setSomeOnly(false)
    form.reset()
    form.clearErrors()
    setLocalError(undefined)
    if (input.current) input.current.value = ""
  }

  const submit = () => {
    if (!file) return
    const { page_from, page_to } = form.data
    if (someOnly && page_from && page_to && Number(page_from) > Number(page_to)) {
      setLocalError(`The first ${unit} has to come before the last one.`)
      return
    }
    const cards = form.data.card_count
    if (cards && (Number(cards) < 1 || Number(cards) > MAX_CARDS)) {
      setLocalError(`Pick between 1 and ${MAX_CARDS} cards.`)
      return
    }
    setLocalError(undefined)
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
        onChange={(e) => { setLocalError(undefined); form.setData(key, e.target.value.replace(/\D/g, "")) }}
        className="w-20 rounded-xl border border-stone-300 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900 focus:ring-2 focus:ring-marker"
      />
    </label>
  )

  const size = file
    ? file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`
    : ""

  return (
    <div id="upload" className="scroll-mt-28">
      <input ref={input} id="upload-file" type="file" accept={ACCEPTED.map((e) => `.${e}`).join(",")} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />

      {!file ? (
        <button
          type="button"
          disabled={outOfUploads}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]) }}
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
            {dragging ? "Drop it here" : "Drop your notes here"}
          </p>
          <p className="mt-1 text-sm text-stone-500">
            or <span className="font-semibold text-stone-900 underline decoration-marker decoration-4 underline-offset-2">browse your files</span>
          </p>
          <p className="mt-4 text-xs text-stone-400">PDF · Word · PowerPoint · Text</p>
        </button>
      ) : (
        <div className="rounded-3xl bg-white p-5 ring-1 ring-stone-200">
          <div className="flex items-center gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-red-50 text-red-500">
              <FileText className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-stone-900">{file.name}</p>
              <p className="text-sm text-stone-400">{size} · {extensionOf(file.name).toUpperCase()}</p>
            </div>
            {!form.processing && (
              <button onClick={clear} aria-label="Remove file" className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-900">
                <X className="size-5" />
              </button>
            )}
          </div>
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
                    onClick={() => { setSomeOnly(only); setLocalError(undefined) }}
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
              <span className="text-stone-500">How many cards?</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_CARDS}
                value={form.data.card_count}
                placeholder={String(DEFAULT_CARDS)}
                disabled={form.processing}
                onChange={(e) => { setLocalError(undefined); form.setData("card_count", e.target.value.replace(/\D/g, "")) }}
                className="w-20 rounded-xl border border-stone-300 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900 focus:ring-2 focus:ring-marker"
              />
              <span className="text-xs text-stone-400">up to {MAX_CARDS}</span>
            </label>
            <Button size="lg" onClick={submit} disabled={form.processing || outOfUploads}>
              {form.processing ? "Reading your file…" : "Make flashcards"}
            </Button>
          </div>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-4 text-sm">
        <span className="text-red-600">{error}</span>
        <span className="shrink-0 text-stone-400">
          {outOfUploads ? "No uploads left today" : `${uploadsLeft} upload${uploadsLeft === 1 ? "" : "s"} left today`}
        </span>
      </div>
    </div>
  )
}
