import { NavLink } from 'react-router-dom';
import { ChevronRight, Sparkles } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { useData } from '@/store/data';
import { useUI } from '@/store/ui';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n/en';
import { MAIN_NAV, MORE_NAV, SETTINGS_NAV, type NavItem } from './nav';

function Item({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          isActive ? 'bg-primary-soft text-primary-text' : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary" aria-hidden />
          )}
          <Icon className="size-[18px] shrink-0" strokeWidth={isActive ? 2.4 : 2} />
          <span className="truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const name = useData((s) => s.settings.name);
  const email = useData((s) => s.settings.email);
  const openAssistant = useUI((s) => s.openAssistant);
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-4 pt-6">
        <NavLink to="/" onClick={onNavigate} aria-label="Saku home">
          <Logo />
        </NavLink>
      </div>
      <nav aria-label="Main" className="scrollbar-thin flex-1 overflow-y-auto px-3">
        <div className="space-y-0.5">
          {MAIN_NAV.map((i) => (
            <Item key={i.to} item={i} onNavigate={onNavigate} />
          ))}
        </div>
        <p className="mb-1 mt-5 px-3 text-2xs font-semibold uppercase tracking-wider text-fg-subtle">Tools</p>
        <div className="space-y-0.5">
          {MORE_NAV.map((i) => (
            <Item key={i.to} item={i} onNavigate={onNavigate} />
          ))}
          <Item item={SETTINGS_NAV} onNavigate={onNavigate} />
        </div>
      </nav>
      <div className="space-y-3 p-3">
        <div className="relative overflow-hidden rounded-xl border border-border bg-gradient-to-br from-primary-soft to-surface p-4">
          <div className="absolute -right-6 -top-6 size-20 rounded-full bg-primary/10" aria-hidden />
          <div className="flex items-center gap-2">
            <span className="inline-flex size-7 items-center justify-center rounded-lg bg-primary text-primary-fg">
              <Sparkles className="size-4" />
            </span>
            <p className="text-sm font-semibold text-fg">{t.assistant.title}</p>
          </div>
          <span className="mt-2 inline-block rounded-full bg-sun-soft px-2 py-0.5 text-2xs font-bold text-sun-text">
            BETA
          </span>
          <p className="mt-1.5 text-xs text-fg-muted">{t.assistant.blurb}</p>
          <Button
            size="sm"
            className="mt-3 w-full"
            onClick={() => {
              onNavigate?.();
              openAssistant();
            }}
          >
            {t.actions.ask}
          </Button>
        </div>
        <NavLink
          to="/settings"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-surface-2"
        >
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-sm font-semibold text-white">
            {(name || 'You').slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-fg">{name || 'You'}</span>
            <span className="block truncate text-xs text-fg-subtle">
              {email || 'Stored only on this device'}
            </span>
          </span>
          <ChevronRight className="size-4 text-fg-subtle" />
        </NavLink>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-drawer hidden w-64 border-r border-border bg-surface lg:block">
      <SidebarContent />
    </aside>
  );
}
