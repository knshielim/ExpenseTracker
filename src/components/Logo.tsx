import { cn } from '@/lib/cn';

export function LogoMark({ className, title = 'Saku' }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('size-8 shrink-0', className)} role="img" aria-label={title}>
      <defs>
        <linearGradient id="saku-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgb(var(--brand-500))" />
          <stop offset="1" stopColor="rgb(var(--brand-700))" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#saku-g)" />
      <path
        d="M17 27h30v9a15 15 0 0 1-30 0z"
        fill="none"
        stroke="#fff"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="18" r="7.5" fill="#FDBA74" />
      <path d="M29.5 18h5" stroke="#C2410C" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="font-display text-xl font-bold tracking-tight text-fg">saku</span>
    </span>
  );
}
