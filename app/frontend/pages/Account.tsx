import { useState } from "react"
import { Head, useForm, usePage } from "@inertiajs/react"
import { Monitor, Moon, Sun } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { initialsOf } from "@/components/ProfileMenu"
import { Button, Field } from "@/components/ui"
import { getTheme, setTheme, type Theme } from "@/lib/theme"
import type { SharedProps } from "@/types"

const THEMES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
]

export default function Account() {
  const { current_user } = usePage<SharedProps>().props
  const form = useForm({ name: current_user?.name ?? "" })
  const [theme, chooseTheme] = useState<Theme>(getTheme)

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    form.patch("/account", { preserveScroll: true })
  }

  const pickTheme = (value: Theme) => {
    chooseTheme(value)
    setTheme(value)
  }

  return (
    <AppLayout>
      <Head title="Account settings" />
      <div className="mx-auto max-w-xl">
        <h1 className="text-3xl font-bold tracking-tight">Account settings</h1>
        <p className="mt-1 text-stone-500">Your profile and how StudyHack looks.</p>

        <section className="mt-8 rounded-2xl bg-white p-6 ring-1 ring-stone-200">
          <div className="mb-6 flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-full bg-marker text-lg font-bold text-stone-900">
              {initialsOf(form.data.name || current_user?.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{form.data.name || "Your name"}</p>
              <p className="truncate text-sm text-stone-500">{current_user?.email_address}</p>
            </div>
          </div>

          <form onSubmit={save} className="space-y-4">
            <Field
              label="Name"
              value={form.data.name}
              onChange={(e) => form.setData("name", e.target.value)}
              error={form.errors.name}
              maxLength={60}
              autoComplete="name"
            />
            <Field label="Email" value={current_user?.email_address ?? ""} disabled readOnly />
            <div className="flex justify-end">
              <Button type="submit" disabled={form.processing || !form.isDirty}>
                {form.processing ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </section>

        <section className="mt-6 rounded-2xl bg-white p-6 ring-1 ring-stone-200">
          <h2 className="font-semibold">Appearance</h2>
          <p className="mt-0.5 text-sm text-stone-500">System follows your device's light or dark setting.</p>
          <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
            {THEMES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                role="radio"
                aria-checked={theme === value}
                onClick={() => pickTheme(value)}
                className={`flex flex-col items-center gap-2 rounded-xl px-3 py-4 text-sm font-medium transition ${
                  theme === value
                    ? "bg-marker-soft text-stone-900 ring-2 ring-marker"
                    : "text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
                }`}
              >
                <Icon className="size-5" /> {label}
              </button>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  )
}
