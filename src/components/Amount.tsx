import { useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';
import { useFormat } from '@/hooks/useFormat';
import { useReducedMotion } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/cn';
import type { FormatOptions } from '@/lib/money';

interface AmountProps extends FormatOptions {
  value: number;
  currency?: string;
  className?: string;
  /** colour positive/negative values */
  tone?: 'auto' | 'income' | 'expense' | 'none';
  /** animate from 0 on mount / change */
  countUp?: boolean;
}

/** Money value: formatted, privacy-blurrable and optionally animated. */
export function Amount({ value, currency, className, tone = 'none', countUp, ...opts }: AmountProps) {
  const fmt = useFormat();
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(countUp && !reduced ? 0 : value);
  const prev = useRef(countUp && !reduced ? 0 : value);
  useEffect(() => {
    if (!countUp || reduced) {
      setDisplay(value);
      return;
    }
    const controls = animate(prev.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    prev.current = value;
    return () => controls.stop();
  }, [value, countUp, reduced]);

  const toneClass =
    tone === 'income'
      ? 'text-success-text'
      : tone === 'expense'
        ? 'text-danger-text'
        : tone === 'auto'
          ? value > 0
            ? 'text-success-text'
            : value < 0
              ? 'text-danger-text'
              : ''
          : '';
  return (
    <span data-sensitive className={cn('tabular whitespace-nowrap', toneClass, className)}>
      {fmt(display, { currency, ...opts })}
      {/* screen readers always get the final value */}
    </span>
  );
}
