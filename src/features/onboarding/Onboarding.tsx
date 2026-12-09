import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Database, Sparkles, Shield } from 'lucide-react';
import confetti from 'canvas-confetti';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { LogoMark } from '@/components/Logo';
import { PocketIllustration } from '@/components/illustrations';
import { snapshotOf, useData } from '@/store/data';
import { generateDemoData } from '@/data/demo';
import { TEMPLATES, templateBudgets, type StarterTemplate } from '@/data/templates';
import { CURRENCIES } from '@/lib/money';
import { currentMonthKey } from '@/lib/dates';
import { uid } from '@/lib/id';
import { cn } from '@/lib/cn';
import type { Accent, ThemeMode } from '@/lib/types';
import { ACCENTS } from '@/features/settings/accents';

const STEPS = ['Welcome', 'Money', 'Look & feel', 'Template', 'Start'];

export function Onboarding() {
  const settings = useData((s) => s.settings);
  const update = useData((s) => s.updateSettings);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(settings.name);
  const [template, setTemplate] = useState<StarterTemplate['id']>('professional');

  const finish = (mode: 'demo' | 'fresh') => {
    const store = useData.getState();
    const s = { ...store.settings, name: name.trim() || 'Friend', onboarded: true };
    if (mode === 'demo') {
      store.replaceAll(generateDemoData({ name: s.name, settings: s }));
    } else {
      const tpl = TEMPLATES.find((t) => t.id === template)!;
      const month = currentMonthKey(s.monthStartDay);
      store.replaceAll({
        ...snapshotOf(store),
        settings: s,
        accounts: tpl.accounts.map((a, i) => ({
          ...a,
          id: uid('acc'),
          order: i,
          archived: false,
          currency: s.currency,
        })),
        budgets: templateBudgets(tpl, month),
        notifications: [
          {
            id: 'welcome',
            kind: 'system',
            title: `Welcome, ${s.name} 👋`,
            body: 'Add your first transaction with the + button, or press Q for quick add.',
            createdAt: Date.now(),
            read: false,
          },
        ],
      });
    }
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.7 },
        colors: ['#10B981', '#FDBA74', '#0EA5E9', '#F472B6'],
      });
    }
  };

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-primary-soft via-bg to-sun-soft/40 p-4">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex items-center justify-center gap-2">
          <LogoMark className="size-9" />
          <span className="font-display text-2xl font-bold">saku</span>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-pop sm:p-8">
          <ol className="mb-6 flex gap-1.5" aria-label="Progress">
            {STEPS.map((s, i) => (
              <li
                key={s}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors',
                  i <= step ? 'bg-primary' : 'bg-surface-3',
                )}
              >
                <span className="sr-only">
                  {s} {i < step ? '(done)' : i === step ? '(current)' : ''}
                </span>
              </li>
            ))}
          </ol>
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
            >
              {step === 0 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    next();
                  }}
                >
                  <PocketIllustration className="mx-auto mb-4 w-36" />
                  <h1 className="text-center font-display text-2xl font-bold">Money, calmly kept.</h1>
                  <p className="mt-2 text-center text-sm text-fg-muted">
                    Saku helps you see where your money goes, plan budgets and grow savings — without bank
                    logins or judgement.
                  </p>
                  <ul className="mt-5 space-y-2 text-sm">
                    <li className="flex gap-2">
                      <Shield className="size-4 shrink-0 text-primary-text" /> Everything stays on this
                      device. No account, no tracking.
                    </li>
                    <li className="flex gap-2">
                      <Sparkles className="size-4 shrink-0 text-primary-text" /> Friendly insights that work
                      offline.
                    </li>
                  </ul>
                  <Field label="What should we call you?" htmlFor="ob-name" className="mt-6">
                    <Input
                      id="ob-name"
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your first name"
                      maxLength={30}
                    />
                  </Field>
                  <Button type="submit" className="mt-6 w-full" size="lg">
                    Get started <ArrowRight />
                  </Button>
                </form>
              )}
              {step === 1 && (
                <div>
                  <h2 className="font-display text-xl font-bold">Your money, your way</h2>
                  <p className="mt-1 text-sm text-fg-muted">You can change these any time in Settings.</p>
                  <div className="mt-5 space-y-4">
                    <Field label="Main currency" htmlFor="ob-cur">
                      <Select
                        id="ob-cur"
                        value={settings.currency}
                        onChange={(e) => update({ currency: e.target.value })}
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.symbol} — {c.name} ({c.code})
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field
                      label="My month starts on day…"
                      htmlFor="ob-start"
                      hint="Paid on the 25th? Start your month then so budgets line up with payday."
                    >
                      <Select
                        id="ob-start"
                        value={settings.monthStartDay}
                        onChange={(e) => update({ monthStartDay: Number(e.target.value) })}
                      >
                        {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                          <option key={d} value={d}>
                            {d === 1
                              ? '1st (calendar month)'
                              : `${d}${d === 2 || d === 22 ? 'nd' : d === 3 || d === 23 ? 'rd' : d === 21 ? 'st' : 'th'}`}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                </div>
              )}
              {step === 2 && (
                <div>
                  <h2 className="font-display text-xl font-bold">Make it yours</h2>
                  <p className="mt-1 text-sm text-fg-muted">Pick a theme and an accent colour.</p>
                  <p className="mb-2 mt-5 text-xs font-medium text-fg-muted">Theme</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(['light', 'dark', 'system'] as ThemeMode[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={settings.theme === t}
                        onClick={() => update({ theme: t })}
                        className={cn(
                          'rounded-xl border p-3 text-sm font-medium capitalize transition-all',
                          settings.theme === t
                            ? 'border-primary bg-primary-soft text-primary-text'
                            : 'border-border hover:border-border-strong',
                        )}
                      >
                        {t === 'system' ? 'Auto' : t}
                      </button>
                    ))}
                  </div>
                  <p className="mb-2 mt-5 text-xs font-medium text-fg-muted">Accent</p>
                  <div className="flex flex-wrap gap-3">
                    {ACCENTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        aria-label={a.label}
                        aria-pressed={settings.accent === a.id}
                        onClick={() => update({ accent: a.id as Accent })}
                        className={cn(
                          'size-10 rounded-full ring-offset-2 ring-offset-surface transition-transform hover:scale-110',
                          settings.accent === a.id && 'ring-2 ring-fg',
                        )}
                        style={{ background: a.swatch }}
                      >
                        {settings.accent === a.id && <Check className="mx-auto size-4 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {step === 3 && (
                <div>
                  <h2 className="font-display text-xl font-bold">Pick a starting point</h2>
                  <p className="mt-1 text-sm text-fg-muted">
                    We'll set up sensible accounts and budgets. Tweak anything later.
                  </p>
                  <div className="mt-5 space-y-2" role="radiogroup" aria-label="Starter template">
                    {TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={template === t.id}
                        onClick={() => setTemplate(t.id)}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-all',
                          template === t.id
                            ? 'border-primary bg-primary-soft'
                            : 'border-border hover:border-border-strong',
                        )}
                      >
                        <span className="text-2xl" aria-hidden>
                          {t.emoji}
                        </span>
                        <span>
                          <span className="block font-semibold">{t.title}</span>
                          <span className="block text-xs text-fg-muted">{t.description}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {step === 4 && (
                <div>
                  <h2 className="font-display text-xl font-bold">Ready, {name.trim() || 'friend'}? 🎉</h2>
                  <p className="mt-1 text-sm text-fg-muted">
                    Explore with realistic demo data first, or start with a clean slate.
                  </p>
                  <div className="mt-5 grid gap-3">
                    <button
                      type="button"
                      onClick={() => finish('demo')}
                      className="group flex items-start gap-3 rounded-xl border border-primary bg-primary-soft p-4 text-left transition-all hover:shadow-lift"
                    >
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg">
                        <Database className="size-5" />
                      </span>
                      <span>
                        <span className="block font-semibold text-fg">Load demo data</span>
                        <span className="block text-xs text-fg-muted">
                          Six months of a young professional in KL — every screen comes alive. Reset any time.
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => finish('fresh')}
                      className="flex items-start gap-3 rounded-xl border border-border p-4 text-left transition-all hover:border-border-strong hover:shadow-lift"
                    >
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-fg">
                        <Sparkles className="size-5" />
                      </span>
                      <span>
                        <span className="block font-semibold text-fg">Start fresh</span>
                        <span className="block text-xs text-fg-muted">
                          Uses your “{TEMPLATES.find((t) => t.id === template)?.title}” template with empty
                          history.
                        </span>
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          {step > 0 && (
            <div className="mt-6 flex justify-between">
              <Button variant="ghost" onClick={back}>
                <ArrowLeft /> Back
              </Button>
              {step < STEPS.length - 1 && (
                <Button onClick={next}>
                  Continue <ArrowRight />
                </Button>
              )}
            </div>
          )}
        </div>
        <p className="mt-4 text-center text-xs text-fg-subtle">
          Step {step + 1} of {STEPS.length} · {STEPS[step]}
        </p>
      </div>
    </div>
  );
}
