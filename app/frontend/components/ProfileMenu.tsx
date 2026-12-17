import { useEffect, useRef, useState } from "react"
import { Link, router, usePage } from "@inertiajs/react"
import { LogOut, Settings } from "lucide-react"
import type { SharedProps } from "@/types"

export function initialsOf(name?: string) {
  return (name ?? "?").split(" ").filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "?"
}

/** Round avatar in the top-right corner that opens a small account menu. */
export function ProfileMenu() {
  const { current_user } = usePage<SharedProps>().props
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", close)
    document.addEventListener("keydown", close)
    return () => {
      document.removeEventListener("mousedown", close)
      document.removeEventListener("keydown", close)
    }
  }, [open])

  if (!current_user) return null

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Account menu"
        aria-expanded={open}
        className="grid size-9 place-items-center rounded-full bg-marker text-xs font-bold text-stone-900 ring-2 ring-transparent transition hover:ring-stone-300"
      >
        {initialsOf(current_user.name)}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 animate-fade-up overflow-hidden rounded-2xl bg-white shadow-xl shadow-stone-900/10 ring-1 ring-stone-200">
          <div className="border-b border-stone-100 px-4 py-3">
            <p className="truncate text-sm font-semibold">{current_user.name}</p>
            <p className="truncate text-xs text-stone-500">{current_user.email_address}</p>
          </div>
          <div className="p-1.5">
            <Link
              href="/account"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-stone-700 hover:bg-stone-100"
            >
              <Settings className="size-4 text-stone-400" /> Account settings
            </Link>
            <button
              onClick={() => router.delete("/session")}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-stone-700 hover:bg-stone-100"
            >
              <LogOut className="size-4 text-stone-400" /> Log out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
