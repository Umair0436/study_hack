/**
 * "Good morning, Sara" and so on, by the time on this device (the student's own local time).
 * Morning 5–12, afternoon 12–17, evening 17–21, night 21–5.
 */
export function greeting(firstName?: string, now = new Date()) {
  const hour = now.getHours()
  const part =
    hour >= 5 && hour < 12 ? "Good morning" :
    hour >= 12 && hour < 17 ? "Good afternoon" :
    hour >= 17 && hour < 21 ? "Good evening" :
    "Good night"
  return firstName ? `${part}, ${firstName}` : part
}
