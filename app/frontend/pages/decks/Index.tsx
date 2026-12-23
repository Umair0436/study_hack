import { useEffect, useMemo, useState } from "react"
import { Head, Link, router, usePage } from "@inertiajs/react"
import { ArrowRight, Layers, Loader2, Search } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { NewSetButton } from "@/components/NewSetButton"
import { deckColour } from "@/components/ui"
import { countdownLabel, ReadinessBar, urgencyClass } from "@/components/Exam"

type StudySet = {
  id: number
  title: string
  status: "processing" | "ready" | "failed"
  card_count: number
  page_count: number | null
  created_at: string
  known_count: number
  percent_known: number
  last_studied_at: string | null
  exam_on: string | null
  exam_days_left: number | null
}

type Sort = "recent" | "exam" | "name"

const SORTS: { value: Sort; label: string }[] = [
  { value: "recent", label: "Newest" },
  { value: "exam", label: "Exam soonest" },
  { value: "name", label: "A to Z" },
]

/** "today", "yesterday", "3 days ago", "2 weeks ago". */
function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return "today"
  if (days === 1) return "yesterday"
  if (days < 14) return `${days} days ago`
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`
  return `${Math.floor(days / 30)} months ago`
}

export default function StudySets({ sets }: { sets: StudySet[] }) {
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<Sort>("recent")

  // Files left out of an upload of several. Kept here because the refresh below clears the page's errors.
  const { errors } = usePage<{ errors: { pdf?: string[] } }>().props
  const [skipped] = useState(errors?.pdf ?? [])

  // While the AI works in the background, check back every 2 seconds.
  const making = sets.some((s) => s.status === "processing")
  useEffect(() => {
    if (!making) return
    const timer = setInterval(() => router.reload({ only: ["sets", "decks"] }), 2000)
    return () => clearInterval(timer)
  }, [making])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? sets.filter((s) => s.title.toLowerCase().includes(q)) : [...sets]
    if (sort === "name") list.sort((a, b) => a.title.localeCompare(b.title))
    if (sort === "exam") {
      // Only sets with an exam today or later, soonest first.
      return list
        .filter((s) => s.exam_days_left != null && s.exam_days_left >= 0)
        .sort((a, b) => a.exam_days_left! - b.exam_days_left!)
    }
    return list
  }, [sets, query, sort])

  return (
    <AppLayout wide>
      <Head title="Study sets" />
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Study sets</h1>
            <p className="mt-1 text-stone-500">
              {sets.length === 0 ? "Your flashcards, grouped by the notes they came from." : `${sets.length} set${sets.length === 1 ? "" : "s"} from your notes.`}
            </p>
          </div>
          <NewSetButton onDashboard={false} />
        </div>

        {skipped.length > 0 && (
          <div role="alert" className="mt-6 space-y-1 rounded-xl bg-red-50 px-4 py-3 text-sm break-words text-red-700 ring-1 ring-red-200">
            <p className="font-semibold">{skipped.length === 1 ? "1 file wasn't added" : `${skipped.length} files weren't added`}</p>
            {skipped.map((message) => <p key={message}>{message}</p>)}
          </div>
        )}

        {sets.length === 0 ? (
          <div className="mt-10 rounded-3xl bg-white p-12 text-center ring-1 ring-stone-200/70">
            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-marker text-stone-900">
              <Layers className="size-7" />
            </span>
            <p className="mt-5 text-lg font-semibold">No study sets yet</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-stone-500">Upload your notes or slides and the AI turns them into a set of flashcards.</p>
            <Link href="/#upload" className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-black">
              Upload notes <ArrowRight className="size-4" />
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Search study sets</span>
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your sets"
                  className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pr-3.5 pl-10 text-sm placeholder:text-stone-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
                />
              </label>
              <div className="flex rounded-xl bg-stone-100 p-1" role="radiogroup" aria-label="Sort">
                {SORTS.map(({ value, label }) => (
                  <button
                    key={value}
                    role="radio"
                    aria-checked={sort === value}
                    onClick={() => setSort(value)}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      sort === value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {shown.length === 0 ? (
              <p className="mt-10 text-center text-sm text-stone-500">
                {query.trim()
                  ? `No ${sort === "exam" ? "sets with an exam" : "sets"} match “${query.trim()}”.`
                  : "No upcoming exams. Open a study set and set its exam date to see it here."}
              </p>
            ) : (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((set) => <SetCard key={set.id} set={set} />)}
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  )
}

function SetCard({ set }: { set: StudySet }) {
  const colour = deckColour(set.id)
  const upcoming = set.exam_days_left != null && set.exam_days_left >= 0

  return (
    <Link
      href={`/sets/${set.id}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-white p-5 ring-1 ring-stone-200/70 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-stone-200/70"
    >
      <span className={`absolute inset-x-0 top-0 h-1 ${colour.solid}`} />
      <div className="flex items-start justify-between gap-2">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold ${colour.bg} ${colour.text}`}>
          {set.title.trim()[0]?.toUpperCase() ?? "S"}
        </span>
        {upcoming && (
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${urgencyClass(set.exam_days_left!)}`}>
            {countdownLabel(set.exam_days_left!)}
          </span>
        )}
      </div>

      <p className="mt-4 line-clamp-2 font-semibold text-stone-900">{set.title}</p>

      {set.status === "processing" ? (
        <p className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm text-stone-600"><Loader2 className="size-3.5 animate-spin" /> Making cards</p>
      ) : set.status === "failed" ? (
        <p className="mt-auto pt-4 text-sm text-red-500">Needs a retry</p>
      ) : (
        <div className="mt-auto pt-4">
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-stone-500">{set.card_count} card{set.card_count === 1 ? "" : "s"}</span>
            <span className="font-semibold">{set.percent_known}% known</span>
          </div>
          <ReadinessBar percent={set.percent_known} className="mt-1.5" />
          <p className="mt-3 flex items-center justify-between text-xs text-stone-400">
            {set.last_studied_at ? `Studied ${ago(set.last_studied_at)}` : "Not studied yet"}
            <ArrowRight className="size-4 transition group-hover:translate-x-0.5 group-hover:text-stone-900" />
          </p>
        </div>
      )}
    </Link>
  )
}
