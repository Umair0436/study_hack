import { Link } from "@inertiajs/react"
import { Plus } from "lucide-react"

/**
 * "New study set". On the dashboard it opens the file picker straight away;
 * anywhere else it takes you to the dashboard's upload box.
 */
export function NewSetButton({ onDashboard, compact = false }: { onDashboard: boolean; compact?: boolean }) {
  const className = `inline-flex shrink-0 items-center gap-2 rounded-xl bg-brand-600 text-sm font-semibold text-white transition hover:bg-black ${
    compact ? "p-2" : "px-4 py-2.5"
  }`
  const content = compact ? <Plus className="size-5" strokeWidth={2.5} /> : <><Plus className="size-4" strokeWidth={2.5} /> New study set</>

  if (onDashboard) {
    return (
      <button type="button" onClick={() => document.getElementById("upload-file")?.click()} className={className} aria-label="New study set">
        {content}
      </button>
    )
  }
  return <Link href="/#upload" className={className} aria-label="New study set">{content}</Link>
}
