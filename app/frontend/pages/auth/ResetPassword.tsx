import { Head, Link, useForm } from "@inertiajs/react"
import { AuthCard } from "@/components/AuthCard"
import { Button, PasswordField } from "@/components/ui"

export default function ResetPassword({ token }: { token: string }) {
  const form = useForm({ password: "", password_confirmation: "" })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    form.patch(`/passwords/${encodeURIComponent(token)}`, { onError: () => form.reset() })
  }

  return (
    <AuthCard
      title="Choose a new password"
      subtitle="After this you'll be logged out everywhere, so log in again with the new one."
      footer={<>Changed your mind? <Link href="/session/new" className="font-semibold text-brand-600 hover:text-brand-700">Log in</Link></>}
    >
      <Head title="Choose a new password" />
      <form onSubmit={submit} className="space-y-4">
        <PasswordField label="New password" placeholder="At least 8 characters" autoComplete="new-password" required autoFocus minLength={8}
          value={form.data.password} error={form.errors.password}
          onChange={(e) => form.setData("password", e.target.value)} />
        <PasswordField label="Type it again" autoComplete="new-password" required
          value={form.data.password_confirmation} error={form.errors.password_confirmation}
          onChange={(e) => form.setData("password_confirmation", e.target.value)} />
        <Button type="submit" size="lg" disabled={form.processing} className="w-full mt-2">
          {form.processing ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </AuthCard>
  )
}
