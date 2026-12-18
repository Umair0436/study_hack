import { Head, Link, useForm, usePage } from "@inertiajs/react"
import { AuthCard } from "@/components/AuthCard"
import { Button, ErrorText, Field } from "@/components/ui"
import type { SharedProps } from "@/types"

export default function ForgotPassword() {
  const { flash } = usePage<SharedProps>().props
  const form = useForm({ email_address: "" })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    form.post("/passwords")
  }

  return (
    <AuthCard
      title="Forgot password?"
      subtitle="Type your email and we'll send you a link to choose a new one."
      footer={<>Remembered it? <Link href="/session/new" className="font-semibold text-brand-600 hover:text-brand-700">Log in</Link></>}
    >
      <Head title="Forgot password" />
      <form onSubmit={submit} className="space-y-4">
        <ErrorText>{flash.alert}</ErrorText>
        <Field label="Email" type="email" autoComplete="email" required autoFocus
          value={form.data.email_address} error={form.errors.email_address}
          onChange={(e) => form.setData("email_address", e.target.value)} />
        <Button type="submit" size="lg" disabled={form.processing} className="w-full mt-2">
          {form.processing ? "Sending…" : "Send reset link"}
        </Button>
      </form>
    </AuthCard>
  )
}
