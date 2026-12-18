/** Send JSON to the app with the page's CSRF token. Returns whether it worked; never throws. */
export async function sendJSON(method: "POST" | "PATCH", url: string, body: unknown): Promise<boolean> {
  const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? ""
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
      body: JSON.stringify(body),
    })
    return res.ok
  } catch {
    return false
  }
}
