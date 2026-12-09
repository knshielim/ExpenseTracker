import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, PieChart, CalendarClock, Target, Lightbulb, Info } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { useData } from '@/store/data';
import { cn } from '@/lib/cn';
import type { AppNotification } from '@/lib/types';

const icons: Record<AppNotification['kind'], typeof Bell> = {
  budget: PieChart,
  bill: CalendarClock,
  goal: Target,
  insight: Lightbulb,
  system: Info,
};
const tints: Record<AppNotification['kind'], string> = {
  budget: 'bg-warning-soft text-warning-text',
  bill: 'bg-info-soft text-info-text',
  goal: 'bg-success-soft text-success-text',
  insight: 'bg-sun-soft text-sun-text',
  system: 'bg-primary-soft text-primary-text',
};

export function NotificationBell() {
  const notifications = useData((s) => s.notifications);
  const markRead = useData((s) => s.markNotificationsRead);
  const navigate = useNavigate();
  const unread = notifications.filter((n) => !n.read).length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}
          className="relative"
        >
          <Bell className="!size-5" />
          {unread > 0 && (
            <span
              className="absolute right-2 top-2 size-2.5 rounded-full border-2 border-surface bg-danger"
              aria-hidden
            />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(22rem,calc(100vw-2rem))]">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="font-display text-sm font-semibold">Notifications</p>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => markRead()}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline"
            >
              <CheckCheck className="size-3.5" /> Mark all read
            </button>
          )}
        </div>
        <ul className="scrollbar-thin max-h-[60vh] overflow-y-auto py-1" aria-live="polite">
          {notifications.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-fg-muted">You're all caught up ✨</li>
          )}
          {notifications.map((n) => {
            const Icon = icons[n.kind];
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    markRead([n.id]);
                    if (n.href) navigate(n.href);
                  }}
                  className={cn(
                    'flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2',
                    !n.read && 'bg-primary-soft/40',
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex size-8 shrink-0 items-center justify-center rounded-lg',
                      tints[n.kind],
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-fg">{n.title}</span>
                      {!n.read && (
                        <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-label="unread" />
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-fg-muted">{n.body}</span>
                    <span className="mt-1 block text-2xs text-fg-subtle">
                      {formatDistanceToNow(n.createdAt, { addSuffix: true })}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
