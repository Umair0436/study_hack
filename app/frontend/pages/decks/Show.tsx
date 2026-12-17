import { useCallback, useEffect, useState } from "react"
import { Head, Link, router } from "@inertiajs/react"
import { AlertCircle, ArrowRight, GraduationCap, ChevronLeft, ChevronRight, FileText, Layers, RotateCcw, Sparkles, Trash2 } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { Button, deckColour } from "@/components/ui"
import { FlipCard, type FlashCard } from "@/components/FlipCard"

type Deck = {
  id: number
  title: string
  status: "processing" | "ready" | "failed"
  error_message: string | null
  page_count: number | null
  word_count: number
  text_preview: string
  created_at: string
}

type Card = FlashCard

type LastSession = { total: number; known_first_try: number; percent: number; created_at: string } | null

export default function DeckShow({ deck, cards, last_session }: { deck: Deck; cards: Card[]; last_session: LastSession }) {
  const [generating, setGenerating] = useState(false)
  const colour = deckColour(deck.id)

  // While the AI works in the background, check back every 2 seconds.
  useEffect(() => {
    if (deck.status !== "processing") return
    const timer = setInterval(() => router.reload({ only: ["deck", "cards", "decks"] }), 2000)
    return () => clearInterval(timer)
  }, [deck.status])

  const generate = () => {
    router.post(`/decks/${deck.id}/generate`, {}, {
      onStart: () => setGenerating(true),
      onFinish: () => setGenerating(false),
    })
  }

  const remove = () => {
    if (confirm(`Delete "${deck.title}"? This can't be undone.`)) router.delete(`/decks/${deck.id}`)
  }

  return (
    <AppLayout activeDeckId={deck.id}>
      <Head title={deck.title} />

      <div className="flex items-start gap-4">
        <span className={`grid size-14 shrink-0 place-items-center rounded-2xl text-xl font-bold ${colour.bg} ${colour.text}`}>
          {deck.title.trim()[0]?.toUpperCase() ?? "D"}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight break-words md:text-3xl">{deck.title}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            {deck.page_count != null && (
              <Chip icon={<FileText className="size-3.5" />}>{deck.page_count} page{deck.page_count === 1 ? "" : "s"}</Chip>
            )}
            <Chip>{deck.word_count.toLocaleString()} words</Chip>
            {cards.length > 0 && <Chip icon={<Layers className="size-3.5" />}>{cards.length} cards</Chip>}
          </div>
        </div>
        <Button variant="danger" onClick={remove} aria-label="Delete deck" title="Delete deck" className="px-2.5">
          <Trash2 className="size-4" />
        </Button>
      </div>

      <div className="mt-10">
        {deck.status === "processing" && <Generating />}

        {deck.status === "failed" && (
          <StatusBox tone="error" icon={<AlertCircle className="size-7" />} title="Couldn't make flashcards" text={deck.error_message ?? undefined}>
            <Button size="lg" onClick={generate} disabled={generating}><RotateCcw className="size-4" /> Try again</Button>
          </StatusBox>
        )}

        {deck.status === "ready" && cards.length === 0 && (
          <StatusBox icon={<Sparkles className="size-7" />} title="Your notes are ready" text="Let the AI turn them into flashcards.">
            <Button size="lg" onClick={generate} disabled={generating}><Sparkles className="size-4" /> Make flashcards</Button>
          </StatusBox>
        )}

        {deck.status === "ready" && cards.length > 0 && (
          <StudyBanner deckId={deck.id} cardCount={cards.length} last={last_session} />
        )}

        {deck.status === "ready" && cards.length > 0 && (
          <CardViewer key={cards.map((c) => c.id).join("-")} cards={cards} onRegenerate={generate} generating={generating} />
        )}
      </div>
    </AppLayout>
  )
}

function StudyBanner({ deckId, cardCount, last }: { deckId: number; cardCount: number; last: LastSession }) {
  return (
    <div className="mx-auto mb-10 flex max-w-xl items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-marker text-stone-900">
        <GraduationCap className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Test yourself</p>
        <p className="text-sm text-stone-500">
          {last
            ? `Last time: ${last.known_first_try}/${last.total} on the first try (${last.percent}%)`
            : `Go through all ${cardCount} cards and see what you know.`}
        </p>
      </div>
      <Link
        href={`/decks/${deckId}/study`}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
      >
        {last ? "Study again" : "Start"} <ArrowRight className="size-4" />
      </Link>
    </div>
  )
}

function CardViewer({ cards, onRegenerate, generating }: { cards: Card[]; onRegenerate: () => void; generating: boolean }) {
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const card = cards[index]

  const go = useCallback((next: number) => {
    setFlipped(false)
    setIndex((next + cards.length) % cards.length)
  }, [cards.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === " ") { e.preventDefault(); setFlipped((f) => !f) }
      if (e.key === "ArrowRight") go(index + 1)
      if (e.key === "ArrowLeft") go(index - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, go])

  return (
    <div>
      <div className="mx-auto mb-3 flex max-w-xl items-center justify-between">
        <p className="text-sm font-semibold text-stone-500">
          Card <span className="text-stone-900">{index + 1}</span> of {cards.length}
        </p>
        <button
          onClick={onRegenerate}
          disabled={generating}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50"
        >
          <RotateCcw className="size-3.5" /> New cards
        </button>
      </div>

      <FlipCard card={card} flipped={flipped} onFlip={() => setFlipped(!flipped)} />

      <div className="mx-auto mt-5 flex max-w-xl items-center justify-between">
        <Button variant="secondary" onClick={() => go(index - 1)} aria-label="Previous card" className="px-3">
          <ChevronLeft className="size-5" />
        </Button>
        <div className="flex gap-1.5">
          {cards.map((c, i) => (
            <button
              key={c.id}
              onClick={() => go(i)}
              aria-label={`Card ${i + 1}`}
              className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-stone-900" : "w-2 bg-stone-300 hover:bg-stone-400"}`}
            />
          ))}
        </div>
        <Button variant="secondary" onClick={() => go(index + 1)} aria-label="Next card" className="px-3">
          <ChevronRight className="size-5" />
        </Button>
      </div>
      <p className="mt-4 hidden text-center text-xs text-stone-400 md:block">Tip: use ← → to move and Space to flip</p>
    </div>
  )
}

function Generating() {
  return (
    <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-stone-200/70">
      <div className="relative mx-auto h-24 w-36">
        <div className="absolute inset-x-4 top-0 h-20 rotate-[-8deg] animate-pulse rounded-2xl bg-stone-200" />
        <div className="absolute inset-x-2 top-1 h-20 rotate-[4deg] animate-pulse rounded-2xl bg-marker-soft [animation-delay:150ms]" />
        <div className="absolute inset-x-0 top-2 grid h-20 place-items-center rounded-2xl bg-marker text-stone-900 ring-1 ring-stone-900/10">
          <Sparkles className="size-7 animate-pulse" />
        </div>
      </div>
      <p className="mt-6 text-lg font-semibold">Making your flashcards…</p>
      <p className="mt-1 text-sm text-stone-500">The AI is reading your notes. This takes 10 to 30 seconds.</p>
    </div>
  )
}

function StatusBox({ icon, title, text, tone = "brand", children }: {
  icon: React.ReactNode
  title: string
  text?: string
  tone?: "brand" | "error"
  children?: React.ReactNode
}) {
  return (
    <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-stone-200/70">
      <span className={`mx-auto grid size-16 place-items-center rounded-2xl ${tone === "error" ? "bg-red-50 text-red-500" : "bg-marker text-stone-900"}`}>
        {icon}
      </span>
      <p className="mt-5 text-lg font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-sm text-stone-500">{text}</p>}
      <div className="mt-6">{children}</div>
    </div>
  )
}

function Chip({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-stone-500 ring-1 ring-stone-200">
      {icon}
      {children}
    </span>
  )
}
