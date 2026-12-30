import { useEffect, useState, type ReactNode } from "react"
import { Link, usePage } from "@inertiajs/react"
import { BookOpen, CheckCircle2, Layers, LayoutDashboard, ListChecks, Loader2, Menu, Settings, X } from "lucide-react"
import { Logo, deckColour } from "@/components/ui"
import { ProfileMenu } from "@/components/ProfileMenu"
import { getTheme, setTheme } from "@/lib/theme"
import { countdownShort, urgencyClass } from "@/components/Exam"
import { greeting } from "@/lib/greeting"
import type { SharedProps } from "@/types"

/** `wide` lets a page use the full width and centre its own parts (the home page does). */
export function AppLayout({ children, activeDeckId, wide = false }: { children: ReactNode; activeDeckId?: number; wide?: boolean }) {
  const { props: { decks, deck_count, flash, current_user }, url } = usePage<SharedProps>()
  const onSettings = url.startsWith("/account")
  const firstName = current_user?.name.split(" ")[0]
  const [menuOpen, setMenuOpen] = useState(false)
  const [notice, setNotice] = useState(flash.notice)

  useEffect(() => {
    setNotice(flash.notice)
    if (!flash.notice) return
    const timer = setTimeout(() => setNotice(undefined), 3500)
    return () => clearTimeout(timer)
  }, [flash.notice])

  // The theme saved on the account follows you to every device (e.g. right after logging in).
  const accountTheme = current_user?.theme
  useEffect(() => {
    if (accountTheme && accountTheme !== getTheme()) setTheme(accountTheme)
  }, [accountTheme])


  const path = url.split(/[?#]/)[0]
  const RECENT = 6
  const recent = decks.slice(0, RECENT)

  const sidebar = (
    <nav className="flex h-full flex-col p-4">
      <div className="px-2 pt-1 pb-6"><Logo /></div>

      <div className="space-y-0.5">
        <NavItem href="/" icon={<LayoutDashboard className="size-4" />} active={path === "/"} onClick={() => setMenuOpen(false)}>
          Dashboard
        </NavItem>
        <NavItem href="/sets" icon={<Layers className="size-4" />} active={path === "/sets"} onClick={() => setMenuOpen(false)}>
          Study sets
          {deck_count > 0 && <span className="ml-auto text-xs font-normal text-stone-400">{deck_count}</span>}
        </NavItem>
        <NavItem href="/plan" icon={<ListChecks className="size-4" />} active={path.startsWith("/plan")} onClick={() => setMenuOpen(false)}>
          Study plan
        </NavItem>
        <NavItem href="/room" icon={<BookOpen className="size-4" />} active={path.startsWith("/room")} onClick={() => setMenuOpen(false)}>
          Study room
        </NavItem>
      </div>

      <p className="px-2 pt-7 pb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">Recent</p>
      <div className="-mx-1 flex-1 space-y-0.5 overflow-y-auto px-1">
        {decks.length === 0 && <p className="px-2 text-sm text-stone-400">Upload your notes to make your first study set.</p>}
        {recent.map((deck) => {
          const colour = deckColour(deck.id)
          const active = deck.id === activeDeckId
          return (
            <Link
              key={deck.id}
              href={`/sets/${deck.id}`}
              onClick={() => setMenuOpen(false)}
              className={`group flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition ${
                active ? "bg-white font-semibold text-stone-900 shadow-sm ring-1 ring-stone-200" : "text-stone-600 hover:bg-white/70 hover:text-stone-900"
              }`}
            >
              <span className={`grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${colour.bg} ${colour.text}`}>
                {deck.title.trim()[0]?.toUpperCase() ?? "S"}
              </span>
              <span className="min-w-0 flex-1 truncate">{deck.title}</span>
              {deck.exam_days_left != null && deck.exam_days_left >= 0 && (
                <span
                  title={`Exam in ${deck.exam_days_left} day${deck.exam_days_left === 1 ? "" : "s"}`}
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${urgencyClass(deck.exam_days_left)}`}
                >
                  {countdownShort(deck.exam_days_left)}
                </span>
              )}
              {deck.status === "processing" && <Loader2 className="size-3.5 shrink-0 animate-spin text-stone-500" />}
              {deck.status === "ready" && deck.card_count > 0 && (
                <span className="shrink-0 text-xs text-stone-400">{deck.card_count}</span>
              )}
            </Link>
          )
        })}
        {deck_count > RECENT && (
          <Link href="/sets" onClick={() => setMenuOpen(false)} className="block px-2 py-2 text-sm font-medium text-stone-500 hover:text-stone-900">
            See all {deck_count} →
          </Link>
        )}
      </div>

      <div className="-mx-1 mt-3 border-t border-stone-200/70 px-1 pt-3">
        <NavItem href="/account" icon={<Settings className="size-4" />} active={onSettings} onClick={() => setMenuOpen(false)}>
          Settings
        </NavItem>
      </div>
    </nav>
  )

  return (
    <div className="min-h-screen">
      {/* Pinned to the left: it never scrolls with the page. */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[272px] border-r border-stone-200/70 bg-stone-100/80 backdrop-blur md:block">{sidebar}</aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200/70 bg-white px-4 py-3 md:hidden">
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
        <header className="sticky top-0 z-10 hidden items-center justify-between border-b border-stone-200/60 bg-paper px-12 py-4 md:flex">
          <p className="text-xl font-bold tracking-tight text-stone-900">{firstName && greeting(firstName)}</p>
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

function NavItem({ href, icon, active, onClick, children }: {
  href: string
  icon: ReactNode
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition ${
        active ? "bg-white font-semibold text-stone-900 shadow-sm ring-1 ring-stone-200" : "text-stone-600 hover:bg-white/70 hover:text-stone-900"
      }`}
    >
      <span className="grid size-7 shrink-0 place-items-center">{icon}</span>
      {children}
    </Link>
  )
}

