/** Tells the server the browser's time zone (e.g. "Asia/Karachi"), so "today" matches the student's clock. */
export function rememberTimeZone() {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (zone) document.cookie = `tz=${encodeURIComponent(zone)}; path=/; max-age=31536000; samesite=lax`
  } catch {
    // Very old browsers: the server falls back to the account's saved zone.
  }
}
