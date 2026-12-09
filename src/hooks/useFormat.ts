import { useCallback } from 'react';
import { useData } from '@/store/data';
import { formatMoney, type FormatOptions } from '@/lib/money';

/** Money formatter bound to the user's base currency and locale */
export function useFormat() {
  const currency = useData((s) => s.settings.currency);
  const locale = useData((s) => s.settings.locale);
  return useCallback(
    (minor: number, opts: FormatOptions & { currency?: string } = {}) =>
      formatMoney(minor, opts.currency ?? currency, { locale, ...opts }),
    [currency, locale],
  );
}
