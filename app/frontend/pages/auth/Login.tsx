import { Head, Link, useForm, usePage } from "@inertiajs/react"
import { AuthCard } from "@/components/AuthCard"
import { Button, ErrorText, Field, PasswordField } from "@/components/ui"
import type { SharedProps } from "@/types"

export default function Login() {
  const { flash } = usePage<SharedProps>().props
  const form = useForm({ email_address: "", password: "" })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    form.post("/session", { onFinish: () => form.reset("password") })
  }

  return (
    <AuthCard
      title="Log in"
      subtitle="Welcome back."
      footer={<>New here? <Link href="/registration/new" className="font-semibold text-brand-600 hover:text-brand-700">Create an account</Link></>}
    >
      <Head title="Log in" />
      <form onSubmit={submit} className="space-y-4">
        <ErrorText>{flash.alert}</ErrorText>
        {flash.notice && <p className="rounded-xl bg-stone-100 px-3.5 py-2.5 text-sm text-stone-700">{flash.notice}</p>}
        <Field label="Email" type="email" autoComplete="email" required autoFocus
          value={form.data.email_address} error={form.errors.email_address}
          onChange={(e) => form.setData("email_address", e.target.value)} />
        <PasswordField label="Password" autoComplete="current-password" required
          value={form.data.password}
          onChange={(e) => form.setData("password", e.target.value)} />
        <div className="-mt-1 text-right">
          <Link href="/passwords/new" className="text-sm font-medium text-stone-500 hover:text-stone-900">Forgot password?</Link>
        </div>
        <Button type="submit" size="lg" disabled={form.processing} className="w-full mt-2">
          {form.processing ? "Logging in…" : "Log in"}
        </Button>
      </form>
    </AuthCard>
  )
}
