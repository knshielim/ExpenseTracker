import * as React from 'react';
import * as D from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  title,
  description,
  children,
  className,
  size = 'md',
  hideClose,
  side,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  hideClose?: boolean;
  /** Render as a right-hand sheet instead of a centred modal */
  side?: 'right';
}) {
  const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' };
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-overlay bg-ink-900/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
      <D.Content
        className={cn(
          'fixed z-modal flex flex-col border border-border bg-surface shadow-pop focus:outline-none',
          side === 'right'
            ? 'inset-y-0 right-0 w-full max-w-md data-[state=open]:animate-slide-up sm:rounded-l-2xl'
            : cn(
                'inset-x-0 bottom-0 max-h-[92dvh] w-full rounded-t-2xl data-[state=open]:animate-slide-up sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[88dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:data-[state=open]:animate-scale-in',
                widths[size],
              ),
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <D.Title className="font-display text-lg font-semibold">{title}</D.Title>
            {description ? (
              <D.Description className="mt-0.5 text-sm text-fg-muted">{description}</D.Description>
            ) : (
              <D.Description className="sr-only">
                {typeof title === 'string' ? title : 'Dialog'}
              </D.Description>
            )}
          </div>
          {!hideClose && (
            <D.Close
              className="-mr-1 rounded-md p-1.5 text-fg-subtle hover:bg-surface-2 hover:text-fg"
              aria-label="Close"
            >
              <X className="size-4" />
            </D.Close>
          )}
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </D.Content>
    </D.Portal>
  );
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'sticky bottom-0 -mx-5 -mb-4 mt-5 flex flex-col-reverse gap-2 border-t border-border bg-surface px-5 py-3 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    />
  );
}
