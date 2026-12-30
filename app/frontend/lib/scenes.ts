// The background of the study room. The choice is kept in this browser, for each student who uses it.
export type SceneId = "plain" | "night" | "sunset" | "forest" | "rain" | "picture"
export const SCENES: { id: Exclude<SceneId, "picture">; label: string }[] = [
  { id: "plain", label: "Plain" },
  { id: "night", label: "Night" },
  { id: "sunset", label: "Sunset" },
  { id: "forest", label: "Forest" },
  { id: "rain", label: "Rainy window" },
]

const sceneKey = (userId: number) => `room-scene:${userId}`
const pictureKey = (userId: number) => `room-picture:${userId}`
// Big enough to fill a laptop screen, small enough to keep in the browser.
const MAX_SIDE = 1920

export function savedScene(userId: number): { scene: SceneId; picture: string | null } {
  const picture = localStorage.getItem(pictureKey(userId))
  const saved = localStorage.getItem(sceneKey(userId))
  if (saved === "picture" && picture) return { scene: "picture", picture }
  return { scene: SCENES.find((s) => s.id === saved)?.id ?? "plain", picture }
}

export function saveScene(userId: number, scene: SceneId) {
  try {
    localStorage.setItem(sceneKey(userId), scene)
  } catch { /* It just won't be remembered. */ }
}

/** Shrinks the student's own picture and keeps it. It never leaves their browser. Throws if it can't be used. */
export async function savePicture(userId: number, file: File): Promise<string> {
  let image: ImageBitmap
  try {
    image = await createImageBitmap(file)
  } catch {
    throw new Error("We couldn't open that picture. Try a JPG or PNG.")
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()

  const picture = canvas.toDataURL("image/jpeg", 0.8)
  try {
    localStorage.setItem(pictureKey(userId), picture)
  } catch {
    throw new Error("That picture is too big to keep. Try a smaller one.")
  }
  return picture
}
