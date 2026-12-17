/** The StudyHack app icon: a lowercase "sh" in ink on a sage tile. Fixed colours, so it looks the same in light and dark mode. */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <rect width="120" height="120" rx="28" fill="#bcd8c3" />
      <g fill="none" stroke="#1c1b18" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 4)">
        <path d="M54 56 Q50 50 44 50 Q36 50 36 57 Q36 63 45 65 Q54 67 54 74 Q54 82 44 82 Q37 82 33 77" />
        <path d="M66 32 V82 M66 62 Q66 52 76 52 Q88 52 88 64 V82" />
      </g>
    </svg>
  )
}
