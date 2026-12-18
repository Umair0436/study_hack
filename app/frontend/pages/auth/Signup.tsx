import { Head, Link, useForm, usePage } from "@inertiajs/react"
import { getTheme } from "@/lib/theme"
import { AuthCard } from "@/components/AuthCard"
import { Button, ErrorText, Field, PasswordField } from "@/components/ui"
import type { SharedProps } from "@/types"

export default function Signup() {
  const { flash } = usePage<SharedProps>().props
  const form = useForm({ name: "", email_address: "", password: "", theme: getTheme() })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    form.post("/registration", { onFinish: () => form.reset("password") })
  }

  return (
    <AuthCard
      title="Create an account"
      subtitle="Turn your notes into flashcards."
      footer={<>Already have an account? <Link href="/session/new" className="font-semibold text-brand-600 hover:text-brand-700">Log in</Link></>}
    >
      <Head title="Sign up" />
      <form onSubmit={submit} className="space-y-4">
        <ErrorText>{flash.alert}</ErrorText>
        <Field label="Name" autoComplete="name" required autoFocus
          value={form.data.name} error={form.errors.name}
          onChange={(e) => form.setData("name", e.target.value)} />
        <Field label="Email" type="email" autoComplete="email" required
          value={form.data.email_address} error={form.errors.email_address}
          onChange={(e) => form.setData("email_address", e.target.value)} />
        <PasswordField label="Password" autoComplete="new-password" required minLength={8}
          placeholder="At least 8 characters"
          value={form.data.password} error={form.errors.password}
          onChange={(e) => form.setData("password", e.target.value)} />
        <Button type="submit" size="lg" disabled={form.processing} className="w-full mt-2">
          {form.processing ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthCard>
  )
}
