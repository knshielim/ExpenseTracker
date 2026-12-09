import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Skeleton } from '@/components/ui/misc';
import { TransactionDialog } from '@/features/transactions/TransactionDialog';
import { QuickAddDialog } from '@/features/transactions/QuickAddDialog';
import { AssistantPanel } from '@/features/assistant/AssistantPanel';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { BottomNav, MobileDrawer } from './MobileNav';
import { CommandPalette } from './CommandPalette';
import { ShortcutsDialog, useGlobalShortcuts } from './shortcuts';
import { useNotifier } from './useNotifier';

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-xl lg:col-span-2" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}

export function Layout() {
  const location = useLocation();
  useGlobalShortcuts();
  useNotifier(true);
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only z-toast rounded-md bg-primary px-3 py-2 text-primary-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <Sidebar />
      <MobileDrawer />
      <div className="lg:pl-64">
        <Topbar />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto max-w-[1440px] px-4 pb-28 pt-6 outline-none sm:px-6 lg:px-8 lg:pb-12"
        >
          <ErrorBoundary resetKey={location.pathname}>
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <BottomNav />
      <TransactionDialog />
      <QuickAddDialog />
      <AssistantPanel />
      <CommandPalette />
      <ShortcutsDialog />
    </div>
  );
}
