import { useRef, useState } from "react"
import { useForm } from "@inertiajs/react"
import { FileText, Layers, UploadCloud, X } from "lucide-react"
import { Button } from "@/components/ui"
import { ACCEPTED, extensionOf, sameFile, sizeOf, typeError } from "@/lib/files"
import { duration } from "@/lib/plan"

export type UsableSet = { id: number; title: string; page_count: number | null }

const box = "rounded-2xl bg-white p-5 ring-1 ring-stone-200/70"
const inputClass = "w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-100"

/** Picks what goes in the plan (study sets, new files or both) and how much time there is. */
export function PlanForm({ sets, plansLeft, maxFiles, dailyMinutes, today }: {
  sets: UsableSet[]
  plansLeft: number
  maxFiles: number
  dailyMinutes: number[]
  today: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const form = useForm<{ deck_ids: number[]; files: File[]; exam_on: string; minutes_per_day: number }>({
    deck_ids: [], files: [], exam_on: "", minutes_per_day: 60,
  })
  const { deck_ids, files } = form.data
  const picked = deck_ids.length + files.length
  const full = picked >= maxFiles
  const errors = problems.length > 0 ? problems : ([] as string[]).concat(form.errors.files ?? [])

  const clear = () => {
    setProblems([])
    form.clearErrors()
  }

  const toggleSet = (id: number) => {
    clear()
    form.setData("deck_ids", deck_ids.includes(id) ? deck_ids.filter((other) => other !== id) : [...deck_ids, id])
  }

  const add = (chosen: File[]) => {
    if (chosen.length === 0 || form.processing) return
    clear()
    const found: string[] = []
    const list = [...files]
    let leftOut = 0
    for (const file of chosen) {
      const problem = typeError(file.name)
      if (problem) found.push(`${file.name}: ${problem}`)
      else if (list.some((other) => sameFile(other, file))) continue
      else if (deck_ids.length + list.length >= maxFiles) leftOut++
      else list.push(file)
    }
    if (leftOut > 0) found.push(`A plan can use up to ${maxFiles} files, so ${leftOut} ${leftOut === 1 ? "wasn't" : "weren't"} added.`)
    setProblems(found)
    form.setData("files", list)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    clear()
    form.post("/plan", { forceFormData: true })
  }

  if (plansLeft === 0) {
    return <p className={`mt-8 text-sm text-stone-500 ${box}`}>You've made all your study plans. You can still study your sets.</p>
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <section className={box} aria-labelledby="material-heading">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="material-heading" className="font-semibold">Your course material</h2>
          <span className="shrink-0 text-sm tabular-nums text-stone-400">{picked} of {maxFiles}</span>
        </div>
        <p className="mt-0.5 text-sm text-stone-500">Notes, slides, handouts and past papers. New files here don't use up a study set.</p>

        <input ref={input} type="file" multiple accept={ACCEPTED.map((ext) => `.${ext}`).join(",")} className="hidden" aria-label="Add course files"
          onChange={(e) => {
            add(Array.from(e.target.files ?? []))
            // Lets the same file be picked again after removing it.
            e.target.value = ""
          }} />
        <button
          type="button"
          disabled={full || form.processing}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); add(Array.from(e.dataTransfer.files)) }}
          className={`mt-4 flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-4 py-6 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
            dragging ? "border-stone-900 bg-marker-soft" : "border-stone-300 hover:border-stone-900"
          }`}
        >
          <UploadCloud className="size-5" /> {dragging ? "Drop them here" : "Add files"}
        </button>

        {files.length > 0 && (
          <ul className="mt-4 space-y-2">
            {files.map((file) => (
              <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center gap-3 text-sm">
                <FileText className="size-4 shrink-0 text-stone-400" />
                <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
                <span className="shrink-0 text-stone-400">{sizeOf(file)} · {extensionOf(file.name).toUpperCase()}</span>
                <button type="button" disabled={form.processing} onClick={() => { clear(); form.setData("files", files.filter((other) => other !== file)) }}
                  aria-label={`Remove ${file.name}`} className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-900">
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {sets.length > 0 && (
          <fieldset className="mt-5 border-t border-stone-100 pt-4">
            <legend className="sr-only">Study sets to use</legend>
            <p className="text-sm font-semibold">Or use notes from your study sets</p>
            <div className="mt-2 max-h-64 overflow-y-auto">
              {sets.map((set) => {
                const checked = deck_ids.includes(set.id)
                return (
                  <label key={set.id} className={`flex items-center gap-3 rounded-lg px-1 py-2 text-sm ${!checked && full ? "opacity-50" : "cursor-pointer hover:bg-stone-50"}`}>
                    <input type="checkbox" checked={checked} disabled={form.processing || (!checked && full)} onChange={() => toggleSet(set.id)}
                      className="size-4 rounded border-stone-300 bg-white text-stone-900 focus:ring-marker" />
                    <Layers className="size-4 shrink-0 text-stone-400" />
                    <span className="min-w-0 flex-1 truncate font-medium">{set.title}</span>
                    {set.page_count != null && <span className="shrink-0 text-stone-400">{set.page_count} page{set.page_count === 1 ? "" : "s"}</span>}
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}
      </section>

      <section className={box} aria-labelledby="time-heading">
        <h2 id="time-heading" className="font-semibold">Your time</h2>
        <p className="mt-0.5 text-sm text-stone-500">With an exam date you get a plan for each day. Without one you get a checklist.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TimeFields values={form.data} errors={form.errors} dailyMinutes={dailyMinutes} today={today}
            onExam={(date) => form.setData("exam_on", date)} onMinutes={(minutes) => form.setData("minutes_per_day", minutes)} />
        </div>
      </section>

      <div role="alert" className="space-y-1 text-sm break-words text-red-600">
        {errors.map((message) => <p key={message}>{message}</p>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <span className="text-sm text-stone-400">{plansLeft} plan{plansLeft === 1 ? "" : "s"} left</span>
        <Button type="submit" size="lg" disabled={form.processing || picked === 0}>
          {form.processing ? "Sending your files…" : "Make my study plan"}
        </Button>
      </div>
    </form>
  )
}

/** The exam date and daily time, used when making a plan and when changing one. */
export function TimeFields({ values, errors, onExam, onMinutes, dailyMinutes, today }: {
  values: { exam_on: string; minutes_per_day: number }
  errors: { exam_on?: string | string[]; minutes_per_day?: string | string[] }
  onExam: (date: string) => void
  onMinutes: (minutes: number) => void
  dailyMinutes: number[]
  today: string
}) {
  return (
    <>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Exam date <span className="font-normal text-stone-400">(optional)</span></span>
        <input type="date" min={today} value={values.exam_on} onChange={(e) => onExam(e.target.value)} className={inputClass} />
        {errors.exam_on && <span className="mt-1.5 block text-xs text-red-600">{errors.exam_on}</span>}
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Study time a day</span>
        <select value={values.minutes_per_day} onChange={(e) => onMinutes(Number(e.target.value))} className={inputClass}>
          {dailyMinutes.map((minutes) => <option key={minutes} value={minutes}>{duration(minutes)}</option>)}
        </select>
        {errors.minutes_per_day && <span className="mt-1.5 block text-xs text-red-600">{errors.minutes_per_day}</span>}
      </label>
    </>
  )
}
