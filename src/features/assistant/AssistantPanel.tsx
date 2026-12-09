import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
} from 'recharts';
import { Send, Sparkles, Bot, Cloud } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useUI } from '@/store/ui';
import { useData } from '@/store/data';
import { answer, summaryForLLM, type AssistantAnswer } from '@/lib/assistant';
import { buildContext } from '@/lib/insights';
import { buildPrompt, getApiKey, PROVIDERS } from '@/lib/ai/provider';
import { formatMoney } from '@/lib/money';
import { t } from '@/lib/i18n/en';
import { cn } from '@/lib/cn';

interface Msg {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  answer?: AssistantAnswer;
  source?: 'offline' | 'llm';
}

const STARTERS = [
  'How much did I spend on food last month?',
  "What's my biggest expense category?",
  'Can I afford RM400 headphones?',
  'Compare last month and this month',
];
const COLORS = ['#10B981', '#0EA5E9', '#F97316', '#8B5CF6', '#EC4899', '#EAB308'];

/** Tiny markdown: **bold** only */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') ? (
          <strong key={i} data-sensitive={/\d/.test(p) || undefined} className="font-semibold text-fg">
            {p.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function MiniChart({ chart, currency }: { chart: NonNullable<AssistantAnswer['chart']>; currency: string }) {
  const isMoney = chart.data.some((d) => d.value > 1000);
  const fmt = (v: number) => (isMoney ? formatMoney(v, currency, { compact: true }) : `${v}%`);
  return (
    <div
      className="mt-3 h-40 rounded-lg bg-surface-2 p-2"
      data-sensitive
      role="img"
      aria-label={chart.data.map((d) => `${d.label}: ${fmt(d.value)}`).join(', ')}
    >
      <ResponsiveContainer>
        {chart.kind === 'pie' ? (
          <PieChart>
            <Pie
              data={chart.data}
              dataKey="value"
              nameKey="label"
              innerRadius={34}
              outerRadius={60}
              paddingAngle={2}
              stroke="none"
            >
              {chart.data.map((d, i) => (
                <Cell key={d.label} fill={d.color ?? COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <RTooltip formatter={(v: number) => fmt(v)} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
          </PieChart>
        ) : (
          <BarChart data={chart.data}>
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: 'rgb(var(--fg-subtle))' }}
              axisLine={false}
              tickLine={false}
              interval={0}
            />
            <RTooltip
              formatter={(v: number) => fmt(v)}
              cursor={{ fill: 'rgb(var(--surface-3))' }}
              contentStyle={{ borderRadius: 8, fontSize: 12 }}
            />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
              {chart.data.map((d, i) => (
                <Cell key={d.label} fill={d.color ?? COLORS[i % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

export function AssistantPanel() {
  const open = useUI((s) => s.assistantOpen);
  const seed = useUI((s) => s.assistantSeed);
  const set = useUI((s) => s.set);
  const settings = useData((s) => s.settings);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const llmOn = settings.ai.enabled && !!getApiKey();

  const ask = async (question: string) => {
    if (!question.trim()) return;
    const data = useData.getState();
    const ctx = buildContext(data);
    setMsgs((m) => [...m, { id: ++seq.current, role: 'user', text: question }]);
    setQ('');
    const offline = answer(question, ctx);
    if (llmOn && (offline.intent === 'unknown' || offline.intent === 'help' || question.length > 60)) {
      setBusy(true);
      try {
        const provider = PROVIDERS[settings.ai.provider];
        const text = await provider.ask(buildPrompt(question, summaryForLLM(ctx)), {
          apiKey: getApiKey(),
          model: settings.ai.model,
        });
        setMsgs((m) => [
          ...m,
          {
            id: ++seq.current,
            role: 'assistant',
            text: text || offline.text,
            answer: { ...offline, text: text || offline.text, chart: undefined, table: undefined },
            source: 'llm',
          },
        ]);
      } catch (e) {
        setMsgs((m) => [
          ...m,
          {
            id: ++seq.current,
            role: 'assistant',
            text: offline.text,
            answer: {
              ...offline,
              text: `${offline.text}\n\n(Couldn't reach ${PROVIDERS[settings.ai.provider].label}: ${(e as Error).message} Answered offline instead.)`,
            },
            source: 'offline',
          },
        ]);
      } finally {
        setBusy(false);
      }
      return;
    }
    setMsgs((m) => [
      ...m,
      { id: ++seq.current, role: 'assistant', text: offline.text, answer: offline, source: 'offline' },
    ]);
  };

  useEffect(() => {
    if (open && seed) {
      ask(seed);
      set({ assistantSeed: undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, seed]);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), [msgs, busy]);

  const followUps = useMemo(
    () => [...msgs].reverse().find((m) => m.answer)?.answer?.followUps ?? STARTERS,
    [msgs],
  );

  return (
    <Dialog open={open} onOpenChange={(o) => set({ assistantOpen: o })}>
      <DialogContent
        side="right"
        title={
          <span className="flex items-center gap-2">
            <span className="inline-flex size-7 items-center justify-center rounded-lg bg-primary text-primary-fg">
              <Sparkles className="size-4" />
            </span>
            {t.assistant.title} <Badge tone="sun">BETA</Badge>
          </span>
        }
        description={
          llmOn
            ? `Offline engine + ${PROVIDERS[settings.ai.provider].label} for open questions`
            : 'Runs entirely on your device'
        }
        className="h-[100dvh] max-h-none sm:h-full"
      >
        <div className="flex min-h-full flex-col">
          <div className="flex-1 space-y-4 pb-4" aria-live="polite">
            {msgs.length === 0 && (
              <div className="rounded-xl bg-gradient-to-br from-primary-soft to-surface p-4">
                <p className="text-sm font-medium">Hi{settings.name ? ` ${settings.name}` : ''}! 👋</p>
                <p className="mt-1 text-sm text-fg-muted">
                  Ask me about your spending, budgets, goals — or whether you can afford something. Your data
                  never leaves this device
                  {llmOn ? ' unless I need help from your AI provider (only totals are shared)' : ''}.
                </p>
              </div>
            )}
            {msgs.map((m) => (
              <div key={m.id} className={cn('flex gap-2', m.role === 'user' && 'justify-end')}>
                {m.role === 'assistant' && (
                  <span className="mt-1 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-text">
                    {m.source === 'llm' ? <Cloud className="size-3.5" /> : <Bot className="size-3.5" />}
                  </span>
                )}
                <div
                  className={cn(
                    'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm',
                    m.role === 'user'
                      ? 'rounded-br-md bg-primary text-primary-fg'
                      : 'rounded-bl-md border border-border bg-surface text-fg-muted',
                  )}
                >
                  <p className="whitespace-pre-line">
                    {m.role === 'assistant' ? <Rich text={m.answer?.text ?? m.text} /> : m.text}
                  </p>
                  {m.answer?.chart && <MiniChart chart={m.answer.chart} currency={settings.currency} />}
                  {m.answer?.table && (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr>
                            {m.answer.table.headers.map((h) => (
                              <th key={h} className="pb-1 pr-3 text-left font-semibold text-fg">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {m.answer.table.rows.map((r, i) => (
                            <tr key={i} className="border-t border-border">
                              {r.map((c, j) => (
                                <td
                                  key={j}
                                  className="py-1.5 pr-3 tabular"
                                  data-sensitive={j > 0 && /\d/.test(c) ? true : undefined}
                                >
                                  {c}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-2 text-sm text-fg-subtle">
                <span className="inline-flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="size-1.5 animate-bounce rounded-full bg-primary"
                      style={{ animationDelay: `${i * 120}ms` }}
                    />
                  ))}
                </span>
                Thinking…
              </div>
            )}
            <div ref={endRef} />
          </div>
          <div className="sticky bottom-0 -mx-5 -mb-4 border-t border-border bg-surface px-5 pb-4 pt-3">
            <div className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1">
              {followUps.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => ask(f)}
                  className="shrink-0 rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-fg-muted transition-colors hover:border-primary hover:text-primary-text"
                >
                  {f}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(q);
              }}
              className="flex gap-2"
            >
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Ask about your money…"
                aria-label="Ask the assistant"
              />
              <Button type="submit" size="icon" aria-label="Send" disabled={!q.trim() || busy}>
                <Send />
              </Button>
            </form>
            <p className="mt-2 text-2xs text-fg-subtle">{t.assistant.disclaimer}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
