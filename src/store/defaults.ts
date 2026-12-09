import type { Settings } from '@/lib/types';

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  currency: 'MYR',
  locale: 'en-MY',
  monthStartDay: 1,
  weekStartsOn: 1,
  privacyMode: false,
  theme: 'system',
  accent: 'emerald',
  onboarded: false,
  budgetMode: 'standard',
  ai: { enabled: false, provider: 'gemini', model: 'gemini-2.5-flash', shareNotes: false },
  personality: true,
  fxRates: {
    USD: 4.45,
    SGD: 3.35,
    EUR: 4.85,
    GBP: 5.7,
    IDR: 0.00028,
    THB: 0.13,
    JPY: 0.03,
    AUD: 2.95,
    CNY: 0.62,
    INR: 0.053,
    PHP: 0.078,
  },
};
