import { NavLink } from 'react-router-dom';
import * as D from '@radix-ui/react-dialog';
import { LayoutDashboard, ArrowLeftRight, PieChart, Plus, Lightbulb, X } from 'lucide-react';
import { useUI } from '@/store/ui';
import { cn } from '@/lib/cn';
import { SidebarContent } from './Sidebar';

const tabs = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/transactions', label: 'Activity', icon: ArrowLeftRight },
  null,
  { to: '/budget', label: 'Budget', icon: PieChart },
  { to: '/insights', label: 'Insights', icon: Lightbulb },
];

export function BottomNav() {
  const openTx = useUI((s) => s.openTx);
  const set = useUI((s) => s.set);
  return (
    <nav
      aria-label="Primary"
      className="safe-bottom fixed inset-x-0 bottom-0 z-drawer border-t border-border bg-surface/95 backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
        {tabs.map((tab, i) =>
          tab ? (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium transition-colors',
                  isActive ? 'text-primary-text' : 'text-fg-subtle hover:text-fg',
                )
              }
            >
              <tab.icon className="size-5" />
              {tab.label}
            </NavLink>
          ) : (
            <div key={i} className="flex justify-center">
              <button
                type="button"
                aria-label="Add transaction"
                onClick={() => openTx()}
                onContextMenu={(e) => {
                  e.preventDefault();
                  set({ quickAddOpen: true });
                }}
                className="-mt-6 inline-flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-fg shadow-lift transition-transform active:scale-95"
              >
                <Plus className="size-6" strokeWidth={2.5} />
              </button>
            </div>
          ),
        )}
      </div>
    </nav>
  );
}

export function MobileDrawer() {
  const open = useUI((s) => s.drawerOpen);
  const set = useUI((s) => s.set);
  return (
    <D.Root open={open} onOpenChange={(o) => set({ drawerOpen: o })}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-overlay bg-ink-900/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in lg:hidden" />
        <D.Content className="fixed inset-y-0 left-0 z-modal w-[85%] max-w-xs border-r border-border bg-surface shadow-pop data-[state=open]:animate-slide-up lg:hidden">
          <D.Title className="sr-only">Navigation</D.Title>
          <D.Description className="sr-only">Main navigation menu</D.Description>
          <D.Close
            className="absolute right-3 top-5 rounded-md p-2 text-fg-subtle hover:bg-surface-2"
            aria-label="Close menu"
          >
            <X className="size-4" />
          </D.Close>
          <SidebarContent onNavigate={() => set({ drawerOpen: false })} />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
