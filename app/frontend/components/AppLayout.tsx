import { useEffect, useState, type ReactNode } from "react"
import { Link, router, usePage } from "@inertiajs/react"
import { CheckCircle2, Loader2, LogOut, Menu, Plus, X } from "lucide-react"
import { Logo, deckColour } from "@/components/ui"
import type { SharedProps } from "@/types"

export function AppLayout({ children, activeDeckId }: { children: ReactNode; activeDeckId?: number }) {
  const { current_user, decks, flash } = usePage<SharedProps>().props
  const [menuOpen, setMenuOpen] = useState(false)
  const [notice, setNotice] = useState(flash.notice)

  useEffect(() => {
    setNotice(flash.notice)
    if (!flash.notice) return
    const timer = setTimeout(() => setNotice(undefined), 3500)
    return () => clearTimeout(timer)
  }, [flash.notice])

  const initials = (current_user?.name ?? "?").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()

  const sidebar = (
    <nav className="flex h-full flex-col p-4">
      <div className="px-2 pt-1 pb-6"><Logo /></div>

      <Link
        href="/"
        onClick={() => setMenuOpen(false)}
        className="flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
      >
        <Plus className="size-4" strokeWidth={2.5} /> New deck
      </Link>

      <p className="px-2 pt-8 pb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">Your decks</p>
      <div className="-mx-1 flex-1 space-y-0.5 overflow-y-auto px-1">
        {decks.length === 0 && <p className="px-2 text-sm text-stone-400">Upload a PDF to make your first deck.</p>}
        {decks.map((deck) => {
          const colour = deckColour(deck.id)
          const active = deck.id === activeDeckId
          return (
            <Link
              key={deck.id}
              href={`/decks/${deck.id}`}
              onClick={() => setMenuOpen(false)}
              className={`group flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition ${
                active ? "bg-white font-semibold text-stone-900 shadow-sm ring-1 ring-stone-200" : "text-stone-600 hover:bg-white/70 hover:text-stone-900"
              }`}
            >
              <span className={`grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${colour.bg} ${colour.text}`}>
                {deck.title.trim()[0]?.toUpperCase() ?? "D"}
              </span>
              <span className="min-w-0 flex-1 truncate">{deck.title}</span>
              {deck.status === "processing" && <Loader2 className="size-3.5 shrink-0 animate-spin text-stone-500" />}
              {deck.status === "ready" && deck.card_count > 0 && (
                <span className="shrink-0 text-xs text-stone-400">{deck.card_count}</span>
              )}
            </Link>
          )
        })}
      </div>

      <div className="mt-3 flex items-center gap-3 rounded-xl bg-white p-2.5 ring-1 ring-stone-200">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-marker text-xs font-bold text-stone-900">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{current_user?.name}</p>
          <p className="truncate text-xs text-stone-400">{current_user?.email_address}</p>
        </div>
        <button
          onClick={() => router.delete("/session")}
          className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-900"
          aria-label="Log out"
          title="Log out"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </nav>
  )

  return (
    <div className="min-h-screen md:grid md:grid-cols-[272px_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-stone-200/70 bg-stone-100/60 md:block">{sidebar}</aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200/70 bg-white/80 px-4 py-3 backdrop-blur md:hidden">
        <Logo />
        <button onClick={() => setMenuOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-stone-100">
          <Menu className="size-5" />
        </button>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="relative w-80 max-w-[85%] bg-stone-50 shadow-2xl animate-fade-up">
            <button onClick={() => setMenuOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 rounded-lg p-1.5 hover:bg-stone-200">
              <X className="size-5" />
            </button>
            {sidebar}
          </div>
          <div className="flex-1 bg-stone-900/30 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />
        </div>
      )}

      <main className="px-5 py-8 md:px-12 md:py-12">
        <div className="mx-auto max-w-4xl animate-fade-up">{children}</div>
      </main>

      {notice && (
        <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-stone-900 px-4 py-3 text-sm font-medium text-white shadow-xl animate-fade-up">
          <CheckCircle2 className="size-4 text-emerald-400" /> {notice}
        </div>
      )}
    </div>
  )
}
