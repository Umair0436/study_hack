import { useEffect, useState, type ReactNode } from "react"
import { Link, usePage } from "@inertiajs/react"
import { CheckCircle2, Loader2, Menu, Plus, X } from "lucide-react"
import { Logo, deckColour } from "@/components/ui"
import { ProfileMenu } from "@/components/ProfileMenu"
import type { SharedProps } from "@/types"

/** `wide` lets a page use the full width and centre its own parts (the home page does). */
export function AppLayout({ children, activeDeckId, wide = false }: { children: ReactNode; activeDeckId?: number; wide?: boolean }) {
  const { decks, flash, current_user } = usePage<SharedProps>().props
  const firstName = current_user?.name.split(" ")[0]
  const [menuOpen, setMenuOpen] = useState(false)
  const [notice, setNotice] = useState(flash.notice)

  useEffect(() => {
    setNotice(flash.notice)
    if (!flash.notice) return
    const timer = setTimeout(() => setNotice(undefined), 3500)
    return () => clearTimeout(timer)
  }, [flash.notice])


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
        {decks.length === 0 && <p className="px-2 text-sm text-stone-400">Upload your notes to make your first deck.</p>}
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

    </nav>
  )

  return (
    <div className="min-h-screen">
      {/* Pinned to the left: it never scrolls with the page. */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[272px] border-r border-stone-200/70 bg-stone-100/80 backdrop-blur md:block">{sidebar}</aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200/70 bg-white/80 px-4 py-3 backdrop-blur md:hidden">
        <Logo />
        <div className="flex items-center gap-2">
          <ProfileMenu />
          <button onClick={() => setMenuOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-stone-100">
            <Menu className="size-5" />
          </button>
        </div>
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

      <div className="md:pl-[272px]">
        {/* Top bar that stays put while the page scrolls (desktop). */}
        <header className="sticky top-0 z-10 hidden items-center justify-between border-b border-stone-200/60 bg-paper/80 px-12 py-4 backdrop-blur md:flex">
          <p className="text-xl font-bold tracking-tight text-stone-900">{firstName && <>Hi {firstName} 👋</>}</p>
          <ProfileMenu />
        </header>

        <main className="px-5 py-8 md:px-12 md:pt-8 md:pb-12">
          <div className={`animate-fade-up ${wide ? "" : "mx-auto max-w-4xl"}`}>{children}</div>
        </main>
      </div>

      {notice && (
        <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-stone-900 px-4 py-3 text-sm font-medium text-white shadow-xl animate-fade-up">
          <CheckCircle2 className="size-4 text-emerald-400" /> {notice}
        </div>
      )}
    </div>
  )
}
