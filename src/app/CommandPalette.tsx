import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as D from '@radix-ui/react-dialog';
import {
  Search,
  Plus,
  Zap,
  Moon,
  EyeOff,
  Download,
  Sparkles,
  Keyboard,
  Upload,
  ArrowLeftRight,
  Target,
  CornerDownLeft,
} from 'lucide-react';
import { useUI } from '@/store/ui';
import { useData } from '@/store/data';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import { relativeDay } from '@/lib/dates';
import { exportJSON } from '@/features/settings/dataTransfer';
import { ALL_NAV } from './nav';

interface Cmd {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: typeof Search;
  run: () => void;
  keywords?: string;
}

export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  const set = useUI((s) => s.set);
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const transactions = useData((s) => s.transactions);
  const goals = useData((s) => s.goals);
  const settings = useData((s) => s.settings);

  const close = () => {
    set({ paletteOpen: false });
    setQ('');
    setActive(0);
  };

  const commands = useMemo<Cmd[]>(() => {
    const ui = useUI.getState();
    const data = useData.getState();
    const base: Cmd[] = [
      {
        id: 'add',
        group: 'Actions',
        label: 'Add transaction',
        hint: 'N',
        icon: Plus,
        run: () => ui.openTx(),
      },
      {
        id: 'quick',
        group: 'Actions',
        label: 'Quick add with natural language',
        hint: 'Q',
        icon: Zap,
        run: () => ui.set({ quickAddOpen: true }),
      },
      {
        id: 'ask',
        group: 'Actions',
        label: 'Ask the assistant',
        hint: 'A',
        icon: Sparkles,
        run: () => ui.openAssistant(),
      },
      {
        id: 'theme',
        group: 'Actions',
        label: 'Toggle dark mode',
        hint: 'Shift D',
        icon: Moon,
        run: () =>
          data.updateSettings({
            theme: document.documentElement.classList.contains('dark') ? 'light' : 'dark',
          }),
      },
      {
        id: 'privacy',
        group: 'Actions',
        label: 'Toggle privacy blur',
        hint: 'Shift H',
        icon: EyeOff,
        run: () => data.updateSettings({ privacyMode: !data.settings.privacyMode }),
      },
      {
        id: 'import',
        group: 'Actions',
        label: 'Import CSV',
        icon: Upload,
        run: () => {
          navigate('/transactions');
          ui.set({ importOpen: true });
        },
      },
      {
        id: 'export',
        group: 'Actions',
        label: 'Export all data (JSON)',
        icon: Download,
        run: () => exportJSON(),
      },
      {
        id: 'keys',
        group: 'Actions',
        label: 'Keyboard shortcuts',
        hint: '?',
        icon: Keyboard,
        run: () => ui.set({ shortcutsOpen: true }),
      },
      ...ALL_NAV.map((n) => ({
        id: `nav-${n.to}`,
        group: 'Go to',
        label: n.label,
        icon: n.icon,
        hint: n.shortcut?.toUpperCase(),
        run: () => navigate(n.to),
      })),
      ...goals.map((g) => ({
        id: `goal-${g.id}`,
        group: 'Goals',
        label: g.name,
        icon: Target,
        run: () => navigate('/goals'),
      })),
    ];
    return base;
  }, [goals, navigate]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    const cmds = s
      ? commands.filter((c) => `${c.label} ${c.group} ${c.keywords ?? ''}`.toLowerCase().includes(s))
      : commands.filter((c) => c.group !== 'Goals');
    if (s.length >= 2) {
      const txs = transactions
        .filter(
          (t) =>
            !t.deletedAt && `${t.payee ?? ''} ${t.note ?? ''} ${t.tags.join(' ')}`.toLowerCase().includes(s),
        )
        .slice(-6)
        .reverse()
        .map<Cmd>((t) => ({
          id: `tx-${t.id}`,
          group: 'Transactions',
          label: `${t.payee ?? t.note ?? 'Transaction'} · ${formatMoney(t.amount, t.currency, { locale: settings.locale })}`,
          hint: relativeDay(t.date),
          icon: ArrowLeftRight,
          run: () => useUI.getState().openTx({ editId: t.id }),
        }));
      cmds.push(...txs);
      cmds.push({
        id: 'search-all',
        group: 'Transactions',
        label: `Search all transactions for “${q.trim()}”`,
        icon: Search,
        run: () => navigate(`/transactions?q=${encodeURIComponent(q.trim())}`),
      });
    }
    return cmds;
  }, [q, commands, transactions, settings.locale, navigate]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const run = (c: Cmd | undefined) => {
    if (!c) return;
    close();
    setTimeout(c.run, 10);
  };

  let lastGroup = '';
  return (
    <D.Root open={open} onOpenChange={(o) => (o ? set({ paletteOpen: true }) : close())}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-palette bg-ink-900/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
        <D.Content
          className="fixed left-1/2 top-[12vh] z-palette w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-surface shadow-pop data-[state=open]:animate-scale-in"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(results.length - 1, a + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              run(results[active]);
            }
          }}
        >
          <D.Title className="sr-only">Command palette</D.Title>
          <D.Description className="sr-only">Search pages, actions and transactions</D.Description>
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search className="size-4 text-fg-subtle" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search pages, actions, transactions…"
              className="h-14 flex-1 bg-transparent text-sm outline-none placeholder:text-fg-subtle"
              role="combobox"
              aria-expanded="true"
              aria-controls="palette-list"
              aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
            />
          </div>
          <ul
            id="palette-list"
            ref={listRef}
            role="listbox"
            className="scrollbar-thin max-h-[55vh] overflow-y-auto p-2"
          >
            {results.length === 0 && (
              <li className="px-3 py-10 text-center text-sm text-fg-muted">
                No matches. Try “budget” or a merchant name.
              </li>
            )}
            {results.map((c, i) => {
              const header = c.group !== lastGroup;
              lastGroup = c.group;
              return (
                <li key={c.id} role="presentation">
                  {header && (
                    <p className="px-3 pb-1 pt-3 text-2xs font-semibold uppercase tracking-wider text-fg-subtle">
                      {c.group}
                    </p>
                  )}
                  <button
                    id={`cmd-${c.id}`}
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    data-index={i}
                    onMouseMove={() => setActive(i)}
                    onClick={() => run(c)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm',
                      i === active ? 'bg-primary-soft text-primary-text' : 'text-fg',
                    )}
                  >
                    <c.icon className="size-4 shrink-0 opacity-80" />
                    <span className="flex-1 truncate">{c.label}</span>
                    {c.hint && <span className="text-2xs text-fg-subtle">{c.hint}</span>}
                    {i === active && <CornerDownLeft className="size-3.5" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
