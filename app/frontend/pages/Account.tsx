import { useState, type ReactNode } from "react"
import { Head, useForm, usePage } from "@inertiajs/react"
import { Monitor, Moon, Sun } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { initialsOf } from "@/components/ProfileMenu"
import { Button, Field, PasswordField } from "@/components/ui"
import { setTheme, type Theme } from "@/lib/theme"
import { sendJSON } from "@/lib/api"
import type { SharedProps } from "@/types"

const THEMES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
]

type Props = { theme: Theme; daily_reminders: boolean; daily_goal: number; daily_goals: number[]; sets_left: number; set_limit: number }

/** One row of the settings card: title and hint on the left, the controls on the right. */
function Section({ title, hint, danger = false, children }: { title: string; hint?: string; danger?: boolean; children: ReactNode }) {
  return (
    <section className="grid gap-4 p-6 md:grid-cols-[200px_1fr] md:gap-8">
      <div>
        <h2 className={`font-semibold ${danger ? "text-red-700" : ""}`}>{title}</h2>
        {hint && <p className="mt-1 text-sm text-stone-500">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

export default function Account({ theme: savedTheme, daily_reminders, daily_goal, daily_goals, sets_left, set_limit }: Props) {
  const { current_user, flash } = usePage<SharedProps>().props

  return (
    <AppLayout>
      <Head title="Account settings" />
      <div className="mx-auto max-w-3xl pb-12">
        <h1 className="text-3xl font-bold tracking-tight">Account settings</h1>
        <p className="mt-1 text-stone-500">Your profile, login and how StudyHack looks.</p>

        {flash.alert && (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">{flash.alert}</p>
        )}

        <div className="mt-8 divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
          <ProfileSection name={current_user?.name ?? ""} email={current_user?.email_address ?? ""} />
          <EmailSection email={current_user?.email_address ?? ""} />
          <PasswordSection />
          <AppearanceSection saved={savedTheme} />
          <GoalSection saved={daily_goal} options={daily_goals} />
          <RemindersSection saved={daily_reminders} />
          <UsageSection left={sets_left} limit={set_limit} />
          <DeleteSection />
        </div>
      </div>
    </AppLayout>
  )
}

function ProfileSection({ name, email }: { name: string; email: string }) {
  const form = useForm({ name })

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    form.patch("/account", { preserveScroll: true, onSuccess: () => form.setDefaults() })
  }

  return (
    <>
    <div className="flex items-center gap-4 p-6">
        <span className="grid size-14 place-items-center rounded-full bg-marker text-lg font-bold text-stone-900">
          {initialsOf(form.data.name || name)}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{form.data.name || "Your name"}</p>
          <p className="truncate text-sm text-stone-500">{email}</p>
        </div>
      </div>

    <Section title="Name" hint="How StudyHack greets you.">
      <form onSubmit={save} className="space-y-4">
        <Field
          label="Name"
          value={form.data.name}
          onChange={(e) => form.setData("name", e.target.value)}
          error={form.errors.name}
          maxLength={60}
          autoComplete="name"
        />
        <div className="flex justify-end">
          <Button type="submit" disabled={form.processing || !form.isDirty}>
            {form.processing ? "Saving…" : "Save name"}
          </Button>
        </div>
      </form>
    </Section>
    </>
  )
}

function EmailSection({ email }: { email: string }) {
  const form = useForm({ email_address: email, current_password: "" })

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    form.patch("/account/email", {
      preserveScroll: true,
      onSuccess: () => { form.setDefaults("email_address", form.data.email_address); form.reset("current_password") },
      onError: () => form.reset("current_password"),
    })
  }

  return (
    <Section title="Email" hint="The address you log in with.">
      <form onSubmit={save} className="space-y-4">
        <Field
          label="Email"
          type="email"
          value={form.data.email_address}
          onChange={(e) => form.setData("email_address", e.target.value)}
          error={form.errors.email_address}
          autoComplete="email"
          required
        />
        {form.data.email_address.trim().toLowerCase() !== email && (
          <PasswordField
            label="Current password"
            value={form.data.current_password}
            onChange={(e) => form.setData("current_password", e.target.value)}
            error={form.errors.current_password}
            autoComplete="current-password"
            required
          />
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={form.processing || form.data.email_address.trim().toLowerCase() === email}>
            {form.processing ? "Saving…" : "Change email"}
          </Button>
        </div>
      </form>
    </Section>
  )
}

function PasswordSection() {
  const form = useForm({ current_password: "", password: "", password_confirmation: "" })

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    form.patch("/account/password", {
      preserveScroll: true,
      onSuccess: () => form.reset(),
      onError: () => form.reset("current_password"),
    })
  }

  return (
    <Section title="Password" hint="Changing it logs you out on your other devices.">
      <form onSubmit={save} className="space-y-4">
        <PasswordField
          label="Current password"
          value={form.data.current_password}
          onChange={(e) => form.setData("current_password", e.target.value)}
          error={form.errors.current_password}
          autoComplete="current-password"
          required
        />
        <PasswordField
          label="New password"
          placeholder="At least 8 characters"
          value={form.data.password}
          onChange={(e) => form.setData("password", e.target.value)}
          error={form.errors.password}
          autoComplete="new-password"
          minLength={8}
          required
        />
        <PasswordField
          label="Type the new password again"
          value={form.data.password_confirmation}
          onChange={(e) => form.setData("password_confirmation", e.target.value)}
          error={form.errors.password_confirmation}
          autoComplete="new-password"
          required
        />
        <div className="flex justify-end">
          <Button type="submit" disabled={form.processing}>
            {form.processing ? "Saving…" : "Change password"}
          </Button>
        </div>
      </form>
    </Section>
  )
}

function AppearanceSection({ saved }: { saved: Theme }) {
  const [theme, chooseTheme] = useState<Theme>(saved)
  const [failed, setFailed] = useState(false)

  const pickTheme = async (value: Theme) => {
    chooseTheme(value)
    setTheme(value)
    setFailed(!(await sendJSON("PATCH", "/account/theme", { theme: value })))
  }

  return (
    <Section title="Appearance" hint="Follows you to every device. System matches your device.">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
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
      {failed && <p className="mt-3 text-xs text-red-600">Couldn't save this to your account. It still applies in this browser.</p>}
    </Section>
  )
}

function GoalSection({ saved, options }: { saved: number; options: number[] }) {
  const [goal, setGoal] = useState(saved)
  const [failed, setFailed] = useState(false)

  const choose = async (next: number) => {
    const previous = goal
    setGoal(next)
    const ok = await sendJSON("PATCH", "/account/goal", { daily_goal: next })
    setFailed(!ok)
    if (!ok) setGoal(previous)
  }

  return (
    <Section title="Daily goal" hint="Cards to review each day. Small and steady beats cramming.">
      <div className="inline-flex rounded-xl bg-stone-100 p-1" role="radiogroup" aria-label="Daily goal">
        {options.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={goal === n}
            onClick={() => choose(n)}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${goal === n ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900"}`}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-stone-500">{goal} cards a day</p>
      {failed && <p className="mt-3 text-xs text-red-600">Couldn't save that. Try again.</p>}
    </Section>
  )
}

function RemindersSection({ saved }: { saved: boolean }) {
  const [on, setOn] = useState(saved)
  const [failed, setFailed] = useState(false)

  const toggle = async () => {
    const next = !on
    setOn(next)
    const ok = await sendJSON("PATCH", "/account/reminders", { daily_reminders: next })
    setFailed(!ok)
    if (!ok) setOn(!next)
  }

  return (
    <Section title="Daily reminders" hint="One email on days you have cards to review and haven't studied yet.">
      <label className="flex cursor-pointer items-center justify-between gap-4">
        <span className="text-sm font-medium">Email me when cards are due</span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Daily reminder emails"
          onClick={toggle}
          className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-stone-900" : "bg-stone-300"}`}
        >
          <span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : ""}`} />
        </button>
      </label>
      {failed && <p className="mt-3 text-xs text-red-600">Couldn't save that. Try again.</p>}
    </Section>
  )
}

function UsageSection({ left, limit }: { left: number; limit: number }) {
  const used = limit - left

  return (
    <Section title="Study sets" hint="How many sets the AI can make for you. Deleting one doesn't give it back.">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-semibold">{used} of {limit} used</span>
        <span className="text-stone-500">{left === 0 ? "None left" : `${left} left`}</span>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100"
        role="progressbar"
        aria-label="Study sets used"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
      >
        <div className="h-full rounded-full bg-marker transition-all" style={{ width: `${(used / limit) * 100}%` }} />
      </div>
    </Section>
  )
}

function DeleteSection() {
  const [open, setOpen] = useState(false)
  const form = useForm({ current_password: "" })

  const destroy = (e: React.FormEvent) => {
    e.preventDefault()
    form.delete("/account", { onError: () => form.reset() })
  }

  return (
    <Section danger title="Delete account" hint="Removes your account, all your study sets and their flashcards. This can't be undone.">
      {!open ? (
        <div className="flex justify-end">
          <Button type="button" variant="secondary" onClick={() => setOpen(true)} className="!text-red-700">
            Delete my account…
          </Button>
        </div>
      ) : (
        <form onSubmit={destroy} className="space-y-4">
          <PasswordField
            label="Type your password to confirm"
            value={form.data.current_password}
            onChange={(e) => form.setData("current_password", e.target.value)}
            error={form.errors.current_password}
            autoComplete="current-password"
            autoFocus
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); form.reset(); form.clearErrors() }}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.processing} className="!bg-red-600 hover:!bg-red-700">
              {form.processing ? "Deleting…" : "Delete forever"}
            </Button>
          </div>
        </form>
      )}
    </Section>
  )
}
