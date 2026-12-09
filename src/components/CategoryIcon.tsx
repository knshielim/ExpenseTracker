import { iconFor } from '@/lib/icons';
import { cn } from '@/lib/cn';

/** Pastel icon chip tinted with the item's colour */
export function IconChip({
  icon,
  color,
  size = 'md',
  className,
}: {
  icon: string;
  color: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const Icon = iconFor(icon);
  const dims = {
    sm: 'size-8 rounded-lg [&_svg]:size-4',
    md: 'size-10 rounded-xl [&_svg]:size-[18px]',
    lg: 'size-12 rounded-2xl [&_svg]:size-6',
  }[size];
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center', dims, className)}
      style={{ backgroundColor: `${color}1f`, color }}
      aria-hidden
    >
      <Icon strokeWidth={2.2} />
    </span>
  );
}

/** Merchant avatar: coloured initials generated from the payee name */
export function MerchantAvatar({
  name,
  color,
  size = 'md',
}: {
  name: string;
  color?: string;
  size?: 'sm' | 'md';
}) {
  const initials = name
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const hue = hash % 360;
  const bg = color ?? `hsl(${hue} 70% 45%)`;
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-semibold',
        size === 'sm' ? 'size-8 rounded-lg text-[11px]' : 'size-10 rounded-xl text-xs',
      )}
      style={{ backgroundColor: color ? `${color}1f` : `hsl(${hue} 70% 45% / 0.14)`, color: bg }}
    >
      {initials || '•'}
    </span>
  );
}
