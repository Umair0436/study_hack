import { router } from "@inertiajs/react"

/** Asks the student, and says whether they can go. */
type Ask = () => boolean

let mayLeave: Ask | undefined
/** Where the page that asks is in the browser's history. */
let here = -1
let returning = false

// Older browsers don't say. There it's always -1.
const place = () => window.navigation?.currentEntry?.index ?? -1

/**
 * Lets a page ask before the browser's Back and Forward buttons leave it, which Inertia can't do.
 * Has to be called before Inertia starts, because the first to listen is the first to know.
 */
export function watchBackButton() {
  window.addEventListener("popstate", (e) => {
    const returned = returning && place() === here
    returning = false
    if (!returned && (!mayLeave || mayLeave())) return

    // The address has already changed, but the page only does once Inertia hears about it.
    e.stopImmediatePropagation()
    if (returned) return
    // So staying is going back to that address. Without knowing where it is: one forward, as they nearly always pressed Back.
    returning = true
    history.go(here - place() || 1)
  })
}

/** From now on `ask` decides whether the student can go to another page of the app. Returns how to stop. */
export function askBeforeLeaving(ask: Ask) {
  const stop = router.on("before", ({ detail: { visit } }) => visit.method === "post" || ask())
  mayLeave = ask
  here = place()
  return () => {
    stop()
    if (mayLeave === ask) mayLeave = undefined
  }
}
