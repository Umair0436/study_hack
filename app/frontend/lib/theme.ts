// Light / dark / system theme. The choice is saved in this browser.
// A tiny copy of `applyTheme` runs in the page <head> so there's no flash of the wrong theme.
export type Theme = "light" | "dark" | "system"

const KEY = "theme"
const media = () => window.matchMedia("(prefers-color-scheme: dark)")

export function getTheme(): Theme {
  const saved = localStorage.getItem(KEY)
  return saved === "light" || saved === "dark" ? saved : "system"
}

export function applyTheme(theme: Theme = getTheme()) {
  const dark = theme === "dark" || (theme === "system" && media().matches)
  document.documentElement.classList.toggle("dark", dark)
  document.documentElement.style.colorScheme = dark ? "dark" : "light"
}

export function setTheme(theme: Theme) {
  if (theme === "system") localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, theme)
  applyTheme(theme)
}

/** Follow the computer's setting while the theme is "system". */
export function watchSystemTheme() {
  const onChange = () => { if (getTheme() === "system") applyTheme("system") }
  media().addEventListener("change", onChange)
}
