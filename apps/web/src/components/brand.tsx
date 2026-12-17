'use client';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from './ui/button';

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-[23px] font-bold tracking-[-.045em]">
      <svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        aria-hidden
        className={inverse ? 'text-teal-200' : 'text-primary'}
      >
        <path
          fill="currentColor"
          d="M12 4Q12 1 15 1H21Q24 1 24 4V12H32Q35 12 35 15V21Q35 24 32 24H24V32Q24 35 21 35H15Q12 35 12 32V24H4Q1 24 1 21V15Q1 12 4 12H12Z"
        />
        <path
          d="M5 18h7l3-6 5 12 3-6h8"
          stroke={inverse ? '#084844' : 'var(--card)'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
      Careline
    </span>
  );
}
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      type="button"
      aria-label="Toggle theme"
      title="Toggle theme"
      variant="ghost"
      size="icon"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </Button>
  );
}
