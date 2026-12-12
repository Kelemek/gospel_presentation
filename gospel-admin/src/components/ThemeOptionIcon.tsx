import type { Theme } from '@/lib/profileTheme'

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  )
}

function SunIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM7.5 12a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM18.894 6.166a.75.75 0 00-1.06-1.06l-1.591 1.59a.75.75 0 101.06 1.061l1.591-1.59zM21.75 12a.75.75 0 01-.75.75h-2.25a.75.75 0 010-1.5H21a.75.75 0 01.75.75zM17.834 18.894a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 10-1.061 1.06l1.59 1.591zM12 18a.75.75 0 01.75.75V21a.75.75 0 01-1.5 0v-2.25A.75.75 0 0112 18zM7.758 17.303a.75.75 0 00-1.061-1.06l-1.591 1.59a.75.75 0 001.06 1.061l1.591-1.59zM6 12a.75.75 0 01-.75.75H3a.75.75 0 010-1.5h2.25A.75.75 0 016 12zM6.697 7.757a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 00-1.061 1.06l1.59 1.591z" />
    </svg>
  )
}

function BlackModeIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      className={className}
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
    </svg>
  )
}

function BlossomIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="3.5 3.5 17 17"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      className={className}
      aria-hidden
    >
      <circle cx="12" cy="12" r="3" fill="currentColor" />
      <circle cx="12" cy="7.1" r="2.65" />
      <circle cx="16.55" cy="10.45" r="2.65" />
      <circle cx="14.75" cy="15.45" r="2.65" />
      <circle cx="9.25" cy="15.45" r="2.65" />
      <circle cx="7.45" cy="10.45" r="2.65" />
    </svg>
  )
}

export default function ThemeOptionIcon({ theme, className }: { theme: Theme; className?: string }) {
  switch (theme) {
    case 'light':
      return <SunIcon className={className} />
    case 'blossom':
      return <BlossomIcon className={className} />
    case 'dark':
      return <MoonIcon className={className} />
    case 'black':
      return <BlackModeIcon className={className} />
    default: {
      const _exhaustive: never = theme
      return _exhaustive
    }
  }
}
