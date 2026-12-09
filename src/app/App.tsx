import { lazy, useCallback, useEffect, useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/misc';
import { Toaster, toast } from '@/components/ui/toast';
import { ConfirmHost } from '@/components/ui/confirm';
import { LogoMark } from '@/components/Logo';
import { useData } from '@/store/data';
import { useHydrated } from '@/hooks/useHydrated';
import { useThemeSync } from '@/hooks/useTheme';
import { storageHealth } from '@/lib/storage';
import { Onboarding } from '@/features/onboarding/Onboarding';
import { PinLock } from '@/features/onboarding/PinLock';
import { Layout } from './Layout';

const Overview = lazy(() => import('@/pages/Overview'));
const Transactions = lazy(() => import('@/pages/Transactions'));
const Accounts = lazy(() => import('@/pages/Accounts'));
const Budget = lazy(() => import('@/pages/Budget'));
const Goals = lazy(() => import('@/pages/Goals'));
const Recurring = lazy(() => import('@/pages/Recurring'));
const Reports = lazy(() => import('@/pages/Reports'));
const Insights = lazy(() => import('@/pages/Insights'));
const Planner = lazy(() => import('@/pages/Planner'));
const Challenges = lazy(() => import('@/pages/Challenges'));
const Splits = lazy(() => import('@/pages/Splits'));
const Wrap = lazy(() => import('@/pages/Wrap'));
const Settings = lazy(() => import('@/pages/Settings'));
const Design = lazy(() => import('@/pages/Design'));
const NotFound = lazy(() => import('@/pages/NotFound'));

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center" aria-busy="true" aria-label="Loading Saku">
      <LogoMark className="size-12 animate-pulse" />
    </div>
  );
}

/** Background jobs run once after data loads */
function useStartupJobs(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const s = useData.getState();
    const created = s.processRecurring();
    const purged = s.purgeExpiredTrash();
    if (created)
      toast(`${created} recurring ${created === 1 ? 'entry' : 'entries'} added`, {
        tone: 'info',
        description: 'Salary, rent and subscriptions keep themselves up to date.',
      });
    if (purged) toast(`${purged} old item${purged === 1 ? '' : 's'} emptied from trash`, { tone: 'info' });
    if (storageHealth.corrupted) {
      toast('We couldn’t read your saved data', {
        tone: 'danger',
        duration: 15000,
        description: 'A backup copy was kept. Import a recent JSON backup from Settings to restore.',
      });
    }
  }, [ready]);
}

export default function App() {
  const hydrated = useHydrated();
  const onboarded = useData((s) => s.settings.onboarded);
  const pinHash = useData((s) => s.settings.pinHash);
  const [unlocked, setUnlocked] = useState(() => sessionStorage.getItem('saku-unlocked') === '1');
  const unlock = useCallback(() => {
    sessionStorage.setItem('saku-unlocked', '1');
    setUnlocked(true);
  }, []);
  useThemeSync();
  useStartupJobs(hydrated && onboarded);

  let content;
  if (!hydrated) content = <Splash />;
  else if (pinHash && !unlocked) content = <PinLock onUnlock={unlock} />;
  else if (!onboarded) content = <Onboarding />;
  else
    content = (
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Overview />} />
            <Route path="transactions" element={<Transactions />} />
            <Route path="accounts" element={<Accounts />} />
            <Route path="budget" element={<Budget />} />
            <Route path="goals" element={<Goals />} />
            <Route path="recurring" element={<Recurring />} />
            <Route path="reports" element={<Reports />} />
            <Route path="insights" element={<Insights />} />
            <Route path="planner" element={<Planner />} />
            <Route path="challenges" element={<Challenges />} />
            <Route path="splits" element={<Splits />} />
            <Route path="wrap" element={<Wrap />} />
            <Route path="settings" element={<Settings />} />
            <Route path="design" element={<Design />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </HashRouter>
    );

  return (
    <TooltipProvider>
      {content}
      <Toaster />
      <ConfirmHost />
    </TooltipProvider>
  );
}
