import * as React from 'react';
import * as SwitchP from '@radix-ui/react-switch';
import * as TooltipP from '@radix-ui/react-tooltip';
import * as TabsP from '@radix-ui/react-tabs';
import * as CheckboxP from '@radix-ui/react-checkbox';
import * as SliderP from '@radix-ui/react-slider';
import * as PopoverP from '@radix-ui/react-popover';
import { Check, Minus } from 'lucide-react';
import { cn } from '@/lib/cn';

/* ── Switch ── */
export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchP.Root>) {
  return (
    <SwitchP.Root
      className={cn(
        'peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent bg-ink-300 transition-colors data-[state=checked]:bg-primary dark:bg-ink-700',
        className,
      )}
      {...props}
    >
      <SwitchP.Thumb className="pointer-events-none block size-5 rounded-full bg-white shadow-xs transition-transform duration-base ease-spring data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0" />
    </SwitchP.Root>
  );
}

/* ── Tooltip ── */
export const TooltipProvider = TooltipP.Provider;
export function Tooltip({
  content,
  children,
  side = 'top',
}: {
  content: React.ReactNode;
  children: React.ReactElement;
  side?: 'top' | 'bottom' | 'left' | 'right';
}) {
  return (
    <TooltipP.Root delayDuration={250}>
      <TooltipP.Trigger asChild>{children}</TooltipP.Trigger>
      <TooltipP.Portal>
        <TooltipP.Content
          side={side}
          sideOffset={6}
          className="z-toast max-w-xs rounded-md bg-ink-900 px-2.5 py-1.5 text-xs text-white shadow-pop data-[state=delayed-open]:animate-fade-in dark:bg-ink-100 dark:text-ink-900"
        >
          {content}
        </TooltipP.Content>
      </TooltipP.Portal>
    </TooltipP.Root>
  );
}

/* ── Tabs (segmented control style) ── */
export const Tabs = TabsP.Root;
export const TabsContent = TabsP.Content;
export function TabsList({ className, ...props }: React.ComponentProps<typeof TabsP.List>) {
  return (
    <TabsP.List
      className={cn('inline-flex items-center gap-1 rounded-lg bg-surface-2 p-1 text-sm', className)}
      {...props}
    />
  );
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsP.Trigger>) {
  return (
    <TabsP.Trigger
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 font-medium text-fg-muted transition-all hover:text-fg data-[state=active]:bg-surface data-[state=active]:text-fg data-[state=active]:shadow-xs [&_svg]:size-4',
        className,
      )}
      {...props}
    />
  );
}

/** Lightweight segmented control (no tab panels) */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  className?: string;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex gap-1 rounded-lg bg-surface-2 p-1', className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-all',
            value === o.value ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ── Checkbox ── */
export function Checkbox({ className, checked, ...props }: React.ComponentProps<typeof CheckboxP.Root>) {
  return (
    <CheckboxP.Root
      checked={checked}
      className={cn(
        'peer flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border border-border-strong bg-surface transition-colors data-[state=checked]:border-primary data-[state=indeterminate]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:bg-primary',
        className,
      )}
      {...props}
    >
      <CheckboxP.Indicator className="text-primary-fg">
        {checked === 'indeterminate' ? (
          <Minus className="size-3.5" strokeWidth={3} />
        ) : (
          <Check className="size-3.5" strokeWidth={3} />
        )}
      </CheckboxP.Indicator>
    </CheckboxP.Root>
  );
}

/* ── Slider ── */
export function Slider({ className, ...props }: React.ComponentProps<typeof SliderP.Root>) {
  return (
    <SliderP.Root
      className={cn('relative flex h-5 w-full touch-none select-none items-center', className)}
      {...props}
    >
      <SliderP.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-surface-3">
        <SliderP.Range className="absolute h-full bg-primary" />
      </SliderP.Track>
      <SliderP.Thumb
        aria-label={props['aria-label']}
        className="block size-5 rounded-full border-2 border-primary bg-surface shadow-xs transition-transform hover:scale-110"
      />
    </SliderP.Root>
  );
}

/* ── Popover ── */
export const Popover = PopoverP.Root;
export const PopoverTrigger = PopoverP.Trigger;
export function PopoverContent({ className, ...props }: React.ComponentProps<typeof PopoverP.Content>) {
  return (
    <PopoverP.Portal>
      <PopoverP.Content
        sideOffset={8}
        align="end"
        className={cn(
          'z-overlay w-80 rounded-xl border border-border bg-surface p-0 shadow-pop data-[state=open]:animate-scale-in',
          className,
        )}
        {...props}
      />
    </PopoverP.Portal>
  );
}

/* ── Progress bar ── */
export function Progress({
  value,
  tone = 'primary',
  className,
  label,
  pace,
}: {
  value: number;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'sun';
  className?: string;
  label?: string;
  /** optional 0–100 marker showing where you "should" be */
  pace?: number;
}) {
  const v = Math.max(0, Math.min(100, value));
  const bg = {
    primary: 'bg-primary',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    info: 'bg-info',
    sun: 'bg-sun',
  }[tone];
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-surface-3', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-slow ease-out', bg)}
        style={{ width: `${v}%` }}
      />
      {pace !== undefined && pace > 0 && pace < 100 && (
        <div
          className="absolute inset-y-0 w-0.5 bg-fg/40"
          style={{ left: `${pace}%` }}
          aria-hidden
          title="Where you'd be at an even pace"
        />
      )}
    </div>
  );
}

/* ── Skeleton ── */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-md bg-surface-3', className)} aria-hidden>
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/40 to-transparent dark:via-white/5" />
    </div>
  );
}

/* ── Kbd ── */
export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-surface-2 px-1 font-sans text-2xs font-medium text-fg-muted',
        className,
      )}
    >
      {children}
    </kbd>
  );
}
