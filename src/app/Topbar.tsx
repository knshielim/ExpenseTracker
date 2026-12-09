import { Eye, EyeOff, Menu, Moon, Plus, Search, Sun, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Kbd, Tooltip } from '@/components/ui/misc';
import { LogoMark } from '@/components/Logo';
import { useData } from '@/store/data';
import { useUI } from '@/store/ui';
import { useIsDark } from '@/hooks/useTheme';
import { t } from '@/lib/i18n/en';
import { NotificationBell } from './Notifications';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function PrivacyToggle() {
  const privacy = useData((s) => s.settings.privacyMode);
  const update = useData((s) => s.updateSettings);
  return (
    <Tooltip content={`${privacy ? 'Show' : 'Hide'} amounts (Shift + H)`}>
      <Button
        variant="ghost"
        size="icon"
        aria-pressed={privacy}
        aria-label={privacy ? 'Show amounts' : 'Hide amounts'}
        onClick={() => update({ privacyMode: !privacy })}
      >
        {privacy ? <EyeOff className="!size-5" /> : <Eye className="!size-5" />}
      </Button>
    </Tooltip>
  );
}

export function ThemeToggle() {
  const dark = useIsDark();
  const update = useData((s) => s.updateSettings);
  return (
    <Tooltip content="Toggle theme">
      <Button
        variant="ghost"
        size="icon"
        aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
        onClick={() => update({ theme: dark ? 'light' : 'dark' })}
      >
        {dark ? <Sun className="!size-5" /> : <Moon className="!size-5" />}
      </Button>
    </Tooltip>
  );
}

export function Topbar() {
  const set = useUI((s) => s.set);
  const openTx = useUI((s) => s.openTx);
  return (
    <div className="sticky top-0 z-30 border-b border-border/70 bg-bg/80 backdrop-blur-md supports-[backdrop-filter]:bg-bg/70">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Button
          variant="ghost"
          size="icon"
          className="-ml-2 lg:hidden"
          aria-label="Open menu"
          onClick={() => set({ drawerOpen: true })}
        >
          <Menu className="!size-5" />
        </Button>
        <LogoMark className="size-7 lg:hidden" />
        <button
          type="button"
          onClick={() => set({ paletteOpen: true })}
          className="ml-1 hidden h-10 w-full max-w-xs items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm text-fg-subtle shadow-xs transition-colors hover:border-border-strong sm:flex"
        >
          <Search className="size-4" />
          <span className="flex-1 text-left">Search or jump to…</span>
          <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>
          <Kbd>K</Kbd>
        </button>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="sm:hidden"
            aria-label="Search"
            onClick={() => set({ paletteOpen: true })}
          >
            <Search className="!size-5" />
          </Button>
          <PrivacyToggle />
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <NotificationBell />
          <Tooltip content="Quick add (Q)">
            <Button
              variant="secondary"
              size="icon"
              className="ml-1 hidden sm:inline-flex"
              aria-label={t.actions.quickAdd}
              onClick={() => set({ quickAddOpen: true })}
            >
              <Zap />
            </Button>
          </Tooltip>
          <Button className="ml-1 hidden sm:inline-flex" onClick={() => openTx()}>
            <Plus /> {t.actions.addTransaction}
          </Button>
        </div>
      </div>
    </div>
  );
}
