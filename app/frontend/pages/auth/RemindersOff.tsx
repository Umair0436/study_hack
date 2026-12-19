import { Head, Link, router, usePage } from "@inertiajs/react"
import { useState } from "react"
import { AuthCard } from "@/components/AuthCard"
import { Button } from "@/components/ui"
import type { SharedProps } from "@/types"

export default function RemindersOff({ token, valid, off }: { token: string; valid: boolean; off: boolean }) {
  const { current_user } = usePage<SharedProps>().props
  const [busy, setBusy] = useState(false)
  const home = current_user ? "/" : "/session/new"

  const turnOff = () => {
    setBusy(true)
    router.post("/reminders/off", { token }, { onFinish: () => setBusy(false) })
  }

  const title = !valid ? "Link not working" : off ? "Reminders are off" : "Turn off daily reminders?"
  const subtitle = !valid
    ? "This link is old or broken. You can turn reminders off in Account settings."
    : off
      ? "You won't get daily review emails any more. Turn them back on any time in Account settings."
      : "We'll stop emailing you when cards are due."

  return (
    <AuthCard
      title={title}
      subtitle={subtitle}
      footer={<Link href={home} className="font-semibold text-brand-600 hover:text-brand-700">Back to StudyHack</Link>}
    >
      <Head title="Daily reminders" />
      {valid && !off && (
        <Button type="button" size="lg" disabled={busy} onClick={turnOff} className="w-full">
          {busy ? "Turning off…" : "Turn off reminders"}
        </Button>
      )}
    </AuthCard>
  )
}
