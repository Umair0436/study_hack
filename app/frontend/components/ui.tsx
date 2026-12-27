import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react"
import { Link } from "@inertiajs/react"
import { Eye, EyeOff } from "lucide-react"
import { LogoMark } from "@/components/LogoMark"

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger"
  size?: "md" | "lg"
}

export function Button({ variant = "primary", size = "md", className = "", ...props }: ButtonProps) {
  const styles = {
    primary: "bg-brand-600 text-white hover:bg-black",
    secondary: "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50 hover:ring-stone-300",
    ghost: "text-stone-600 hover:text-stone-900 hover:bg-stone-100",
    danger: "text-stone-400 hover:text-red-600 hover:bg-red-50",
  }[variant]
  const sizes = { md: "px-4 py-2 text-sm", lg: "px-5 py-2.5 text-sm" }[size]

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none ${styles} ${sizes} ${className}`}
    />
  )
}

/** Goes to another page, but looks like the main button. */
export function LinkButton({ href, className = "", children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={`inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-black active:scale-[0.98] ${className}`}>
      {children}
    </Link>
  )
}

export function Field({ label, error: rawError, className = "", ...input }: {
  label: string
  error?: string | string[]
} & InputHTMLAttributes<HTMLInputElement>) {
  const error = Array.isArray(rawError) ? rawError[0] : rawError

  return (
    <label className="block">
      <span className="block text-sm font-medium text-stone-700 mb-1.5">{label}</span>
      <input
        {...input}
        className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm placeholder:text-stone-400 transition-shadow focus:ring-4 ${
          error
            ? "border-red-300 focus:border-red-500 focus:ring-red-100"
            : "border-stone-200 focus:border-brand-500 focus:ring-brand-100"
        } ${className}`}
      />
      {error && <span className="block text-xs text-red-600 mt-1.5">{error}</span>}
    </label>
  )
}

/** Password box with an eye button to show or hide what you typed. */
export function PasswordField({ label, error: rawError, ...input }: {
  label: string
  error?: string | string[]
} & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false)
  const error = Array.isArray(rawError) ? rawError[0] : rawError

  return (
    <label className="block">
      <span className="block text-sm font-medium text-stone-700 mb-1.5">{label}</span>
      <span className="relative block">
        <input
          {...input}
          type={visible ? "text" : "password"}
          className={`w-full rounded-xl border bg-white py-2.5 pr-11 pl-3.5 text-sm placeholder:text-stone-400 transition-shadow focus:ring-4 ${
            error
              ? "border-red-300 focus:border-red-500 focus:ring-red-100"
              : "border-stone-200 focus:border-brand-500 focus:ring-brand-100"
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center text-stone-400 hover:text-stone-700"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </span>
      {error && <span className="block text-xs text-red-600 mt-1.5">{error}</span>}
    </label>
  )
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null
  return <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{children}</p>
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5">
      <LogoMark className={`size-8 ${light ? "" : "rounded-[9px] ring-1 ring-stone-900/10"}`} />
      <span className={`text-base font-bold tracking-tight ${light ? "text-[#f3f0eb]" : "text-stone-900"}`}>StudyHack</span>
    </Link>
  )
}

/** A soft colour for each deck, so decks are easy to tell apart. */
const DECK_COLOURS = [
  { bg: "bg-orange-100", text: "text-orange-700", solid: "bg-orange-400" },
  { bg: "bg-sky-100", text: "text-sky-700", solid: "bg-sky-500" },
  { bg: "bg-emerald-100", text: "text-emerald-700", solid: "bg-emerald-500" },
  { bg: "bg-amber-100", text: "text-amber-700", solid: "bg-amber-500" },
  { bg: "bg-rose-100", text: "text-rose-700", solid: "bg-rose-500" },
  { bg: "bg-lime-100", text: "text-lime-700", solid: "bg-lime-500" },
]

export function deckColour(id: number) {
  return DECK_COLOURS[id % DECK_COLOURS.length]
}
