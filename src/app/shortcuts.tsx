import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/misc';
import { useUI } from '@/store/ui';
import { useData } from '@/store/data';
import { ALL_NAV } from './nav';

const isTyping = (el: EventTarget | null) => {
  const n = el as HTMLElement | null;
  return (
    !!n &&
    (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.tagName === 'SELECT' || n.isContentEditable)
  );
};

export const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ['Ctrl/⌘', 'K'], label: 'Command palette' },
  { keys: ['/'], label: 'Search' },
  { keys: ['N'], label: 'New transaction' },
  { keys: ['Q'], label: 'Quick add (natural language)' },
  { keys: ['A'], label: 'Ask the assistant' },
  { keys: ['Shift', 'H'], label: 'Hide / show amounts' },
  { keys: ['Shift', 'D'], label: 'Toggle dark mode' },
  { keys: ['?'], label: 'This cheat sheet' },
  ...ALL_NAV.filter((n) => n.shortcut).map((n) => ({
    keys: n.shortcut!.toUpperCase().split(' '),
    label: `Go to ${n.label}`,
  })),
];

export function useGlobalShortcuts() {
  const navigate = useNavigate();
  useEffect(() => {
    let pendingG = 0;
    const onKey = (e: KeyboardEvent) => {
      const ui = useUI.getState();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ui.set({ paletteOpen: !ui.paletteOpen });
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const k = e.key;
      if (pendingG && Date.now() - pendingG < 1200) {
        pendingG = 0;
        const nav = ALL_NAV.find((n) => n.shortcut === `g ${k.toLowerCase()}`);
        if (nav) {
          e.preventDefault();
          navigate(nav.to);
        }
        return;
      }
      if (k === 'g') pendingG = Date.now();
      else if (k === 'n') {
        e.preventDefault();
        ui.openTx();
      } else if (k === 'q') {
        e.preventDefault();
        ui.set({ quickAddOpen: true });
      } else if (k === 'a') {
        e.preventDefault();
        ui.openAssistant();
      } else if (k === '/') {
        e.preventDefault();
        ui.set({ paletteOpen: true });
      } else if (k === '?') {
        e.preventDefault();
        ui.set({ shortcutsOpen: true });
      } else if (k === 'H') {
        const d = useData.getState();
        d.updateSettings({ privacyMode: !d.settings.privacyMode });
      } else if (k === 'D') {
        const d = useData.getState();
        d.updateSettings({ theme: document.documentElement.classList.contains('dark') ? 'light' : 'dark' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);
}

export function ShortcutsDialog() {
  const open = useUI((s) => s.shortcutsOpen);
  const set = useUI((s) => s.set);
  return (
    <Dialog open={open} onOpenChange={(o) => set({ shortcutsOpen: o })}>
      <DialogContent
        title="Keyboard shortcuts"
        description="Fly through Saku without touching the mouse."
        size="md"
      >
        <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {SHORTCUTS.map((s) => (
            <li
              key={s.label}
              className="flex items-center justify-between gap-3 border-b border-border py-2 text-sm"
            >
              <span className="text-fg-muted">{s.label}</span>
              <span className="flex gap-1">
                {s.keys.map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
