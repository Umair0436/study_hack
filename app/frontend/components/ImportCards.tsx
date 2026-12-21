import { useForm } from "@inertiajs/react"
import { Button, Field } from "@/components/ui"

// Same rules as the server's CardTextImporter, so the count below matches what gets added.
const SEPARATORS = ["\t", " - ", " – ", " — ", " = ", ": "]

function countCards(text: string) {
  const seen = new Set<string>()
  let skipped = 0
  for (const raw of text.split("\n")) {
    const line = raw.trim()
    if (!line) continue
    const sep = SEPARATORS.find((s) => line.includes(s))
    const [question, ...rest] = sep ? line.split(sep) : [line]
    const answer = rest.join(sep ?? "")
    if (sep && question.trim() && answer.trim()) {
      // A card pasted twice only counts once.
      seen.add(`${question.trim().replace(/\s+/g, " ").toLowerCase()}\n${answer.trim().replace(/\s+/g, " ").toLowerCase()}`)
    } else skipped++
  }
  return { cards: seen.size, skipped }
}

/**
 * Paste many cards at once: one per line, question and answer split by " - ", a tab, " = " or ": ".
 * With a deckId the cards go into that set; without one this makes a new set and asks for its name.
 */
export function ImportCards({ deckId, onDone }: { deckId?: number; onDone?: () => void }) {
  const newSet = deckId === undefined
  const form = useForm({ title: "", text: "" })
  const { cards, skipped } = countCards(form.data.text)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (newSet) form.post("/sets/paste")
    else form.post(`/sets/${deckId}/cards/import`, { preserveScroll: true, onSuccess: onDone })
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {newSet && (
        <Field
          label="Name of the set"
          value={form.data.title}
          onChange={(e) => form.setData("title", e.target.value)}
          placeholder="Biology Chapter 3"
          maxLength={120}
          required
          autoFocus
          error={form.errors.title}
        />
      )}
      <label className="block">
        <span className="text-sm font-medium text-stone-700">Paste your cards</span>
        <span className="block text-sm text-stone-500">One card per line. Put " - " between the question and the answer.</span>
        <textarea
          value={form.data.text}
          onChange={(e) => form.setData("text", e.target.value)}
          rows={8}
          required
          autoFocus={!newSet}
          placeholder={"Capital of France - Paris\nPowerhouse of the cell - Mitochondria\nH2O - Water"}
          className="mt-2 w-full resize-y rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 font-mono text-sm placeholder:text-stone-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
        />
        {form.errors.text && <span className="mt-1 block text-xs text-red-600">{form.errors.text}</span>}
      </label>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <p className="mr-auto text-sm text-stone-500" aria-live="polite">
          {cards > 0 && <span className="font-semibold text-stone-900">{cards} card{cards === 1 ? "" : "s"} found</span>}
          {skipped > 0 && <span>{cards > 0 ? " · " : ""}{skipped} line{skipped === 1 ? "" : "s"} skipped</span>}
        </p>
        {onDone && <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>}
        <Button type="submit" disabled={form.processing || cards === 0 || (newSet && !form.data.title.trim())}>
          {form.processing
            ? (newSet ? "Making set…" : "Adding…")
            : newSet ? "Make set" : cards > 0 ? `Add ${cards} card${cards === 1 ? "" : "s"}` : "Add cards"}
        </Button>
      </div>
    </form>
  )
}
