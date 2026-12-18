import { Head, Link, router, useForm, usePage } from "@inertiajs/react"
import { useState } from "react"
import { AuthCard } from "@/components/AuthCard"
import { Button, ErrorText, Field } from "@/components/ui"
import type { SharedProps } from "@/types"

export default function VerifyEmail({ email_address }: { email_address: string }) {
  const { flash } = usePage<SharedProps>().props
  const form = useForm({ code: "" })
  const [resending, setResending] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    form.post("/registration/verify", { onError: () => form.reset("code") })
  }

  const resend = () => {
    setResending(true)
    form.clearErrors()
    router.post("/registration/resend", {}, { onFinish: () => setResending(false) })
  }

  return (
    <AuthCard
      title="Check your email"
      subtitle={<>We sent a 6-digit code to <span className="font-semibold text-stone-900">{email_address}</span>. Type it below to finish signing up.</>}
      footer={<>Wrong email? <Link href="/registration/new" className="font-semibold text-brand-600 hover:text-brand-700">Start again</Link></>}
    >
      <Head title="Confirm your email" />
      <form onSubmit={submit} className="space-y-4">
        {flash.notice && <p className="rounded-xl bg-stone-100 px-3.5 py-2.5 text-sm text-stone-700">{flash.notice}</p>}
        <ErrorText>{flash.alert}</ErrorText>
        <Field label="Code" required autoFocus
          inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7}
          placeholder="123456"
          className="text-center text-2xl font-semibold tracking-[0.4em]"
          value={form.data.code} error={form.errors.code}
          onChange={(e) => form.setData("code", e.target.value.replace(/[^0-9]/g, "").slice(0, 6))} />
        <Button type="submit" size="lg" disabled={form.processing || form.data.code.length !== 6} className="w-full mt-2">
          {form.processing ? "Checking…" : "Create account"}
        </Button>
        <p className="text-center text-sm text-stone-500">
          No email? Check spam, or{" "}
          <button type="button" onClick={resend} disabled={resending}
            className="font-semibold text-brand-600 hover:text-brand-700 disabled:opacity-50">
            {resending ? "sending…" : "send a new code"}
          </button>
        </p>
      </form>
    </AuthCard>
  )
}
