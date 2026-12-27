export const ACCEPTED = ["pdf", "docx", "pptx", "txt", "md"]

export function extensionOf(name: string) {
  return name.split(".").pop()?.toLowerCase() ?? ""
}

export function sizeOf(file: File) {
  return file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`
}

/** "54 MB", for bigger files where the exact size doesn't matter. */
export const megabytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024 / 1024))} MB`

/** Why a file can't be used, or undefined if its type is fine. */
export function typeError(name: string) {
  const ext = extensionOf(name)
  if (ext === "doc" || ext === "ppt") return "Old Office files (.doc, .ppt) can't be read. Save it as .docx, .pptx or PDF first."
  if (!ACCEPTED.includes(ext)) return "Upload a PDF, Word (.docx), PowerPoint (.pptx) or text file."
}

export function sameFile(a: File, b: File) {
  return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified
}
