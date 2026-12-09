import { useEffect } from 'react';
import { useData } from '@/store/data';

/** Syncs theme, accent and privacy classes onto <html>. */
export function useThemeSync() {
  const theme = useData((s) => s.settings.theme);
  const accent = useData((s) => s.settings.accent);
  const privacy = useData((s) => s.settings.privacyMode);

  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      root.classList.toggle('dark', dark);
      document
        .querySelector('meta[name="theme-color"]:not([media])')
        ?.setAttribute('content', dark ? '#090e0d' : '#047857');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (accent === 'emerald') delete root.dataset.accent;
    else root.dataset.accent = accent;
  }, [accent]);

  useEffect(() => {
    document.documentElement.classList.toggle('privacy', privacy);
  }, [privacy]);
}

export function useIsDark() {
  const theme = useData((s) => s.settings.theme);
  if (theme === 'system')
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  return theme === 'dark';
}
