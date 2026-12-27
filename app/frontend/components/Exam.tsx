export type ExamPlan = {
  exam_on: string
  days_left: number
  total: number
  ready_count: number
  percent_ready: number
  goal_today: number
  done_today: number
  left_today: number
}

/** "Exam today", "Exam tomorrow", "Exam in 6 days", "Exam was 2 days ago". */
export function countdownLabel(days: number) {
  if (days === 0) return "Exam today"
  if (days === 1) return "Exam tomorrow"
  if (days > 1) return `Exam in ${days} days`
  return days === -1 ? "Exam was yesterday" : `Exam was ${-days} days ago`
}

/** Short form for tight spots like the sidebar: "Today", "1d", "6d". */
export function countdownShort(days: number) {
  return days === 0 ? "Today" : `${days}d`
}

/** "Fri 24 Dec". Exam dates come as YYYY-MM-DD; read them as local dates, not UTC. */
export function formatExamDate(date: string) {
  const [y, m, d] = date.split("-").map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })
}

/** Colour of the countdown: calm when there's time, warmer as the exam gets close. */
export function urgencyClass(days: number) {
  if (days <= 1) return "bg-red-100 text-red-700"
  if (days <= 6) return "bg-orange-100 text-orange-700"
  return "bg-marker-soft text-stone-700"
}

export function ReadinessBar({ percent, className = "", label = "How ready you are" }: { percent: number; className?: string; label?: string }) {
  return (
    <div
      className={`h-2 overflow-hidden rounded-full bg-stone-100 ${className}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <div className="h-full rounded-full bg-marker transition-all duration-700" style={{ width: `${percent}%` }} />
    </div>
  )
}
