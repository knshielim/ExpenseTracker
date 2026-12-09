import {
  LayoutDashboard,
  ArrowLeftRight,
  PieChart,
  Target,
  BarChart3,
  Lightbulb,
  Settings,
  Wallet,
  CalendarClock,
  Calculator,
  Trophy,
  Users,
  Sparkles,
  Palette,
  type LucideIcon,
} from 'lucide-react';
import { t } from '@/lib/i18n/en';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  shortcut?: string;
}

export const MAIN_NAV: NavItem[] = [
  { to: '/', label: t.nav.overview, icon: LayoutDashboard, shortcut: 'g o' },
  { to: '/transactions', label: t.nav.transactions, icon: ArrowLeftRight, shortcut: 'g t' },
  { to: '/budget', label: t.nav.budget, icon: PieChart, shortcut: 'g b' },
  { to: '/goals', label: t.nav.goals, icon: Target, shortcut: 'g g' },
  { to: '/reports', label: t.nav.reports, icon: BarChart3, shortcut: 'g r' },
  { to: '/insights', label: t.nav.insights, icon: Lightbulb, shortcut: 'g i' },
];

export const MORE_NAV: NavItem[] = [
  { to: '/accounts', label: t.nav.accounts, icon: Wallet, shortcut: 'g a' },
  { to: '/recurring', label: t.nav.recurring, icon: CalendarClock },
  { to: '/planner', label: t.nav.planner, icon: Calculator },
  { to: '/challenges', label: t.nav.challenges, icon: Trophy },
  { to: '/splits', label: t.nav.splits, icon: Users },
  { to: '/wrap', label: t.nav.wrap, icon: Sparkles },
];

export const SETTINGS_NAV: NavItem = {
  to: '/settings',
  label: t.nav.settings,
  icon: Settings,
  shortcut: 'g s',
};
export const DESIGN_NAV: NavItem = { to: '/design', label: t.nav.design, icon: Palette };

export const ALL_NAV = [...MAIN_NAV, ...MORE_NAV, SETTINGS_NAV, DESIGN_NAV];
