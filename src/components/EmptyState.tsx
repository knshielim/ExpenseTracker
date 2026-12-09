import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { PocketIllustration } from './illustrations';

export function EmptyState({
  title,
  body,
  action,
  illustration,
  className,
  compact,
}: {
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  illustration?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'py-6' : 'py-12',
        className,
      )}
    >
      <div className={cn(compact ? 'mb-2 w-24' : 'mb-4 w-36')}>{illustration ?? <PocketIllustration />}</div>
      <h3 className="font-display text-base font-semibold text-fg">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-sm text-fg-muted">{body}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
