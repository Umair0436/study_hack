import { AlertCircle } from "lucide-react"
import { Button } from "@/components/ui"

/** Says that some of the student's work didn't reach the app, with a button to send it again. */
export function NotSaved({ count, what, onRetry }: { count: number; what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-red-50 p-5 text-sm text-red-700">
      <AlertCircle className="size-5 shrink-0" />
      <p className="min-w-0 flex-1 basis-56">
        {count === 1 ? `1 ${what} wasn't saved.` : `${count} ${what}s weren't saved.`} Check your connection, or log in again in another tab.
      </p>
      <Button variant="secondary" onClick={onRetry}>Try again</Button>
    </div>
  )
}
