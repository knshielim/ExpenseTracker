import { useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { LogoMark } from '@/components/Logo';
import { useData } from '@/store/data';
import { verifyPin } from '@/lib/pin';
import { cn } from '@/lib/cn';

export function PinLock({ onUnlock }: { onUnlock: () => void }) {
  const { pinHash, pinSalt, name } = useData((s) => s.settings);
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (pin.length < 4 || !pinHash || !pinSalt) return;
    let cancelled = false;
    verifyPin(pin, pinSalt, pinHash).then((ok) => {
      if (cancelled) return;
      if (ok) onUnlock();
      else if (pin.length >= 6) {
        setError(true);
        setTimeout(() => {
          setPin('');
          setError(false);
        }, 600);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pin, pinHash, pinSalt, onUnlock]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) setPin((p) => (p.length < 6 ? p + e.key : p));
      if (e.key === 'Backspace') setPin((p) => p.slice(0, -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-bg p-6">
      <LogoMark className="size-12" />
      <h1 className="mt-4 font-display text-xl font-bold">Welcome back{name ? `, ${name}` : ''}</h1>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-fg-muted">
        <Lock className="size-3.5" /> Enter your PIN to open Saku
      </p>
      <div
        className={cn('my-8 flex gap-3', error && 'animate-[shake_.4s]')}
        aria-live="polite"
        aria-label={`${pin.length} digits entered`}
      >
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className={cn(
              'size-3.5 rounded-full border-2 transition-all',
              i < pin.length
                ? error
                  ? 'border-danger bg-danger'
                  : 'border-primary bg-primary'
                : 'border-border-strong',
            )}
          />
        ))}
      </div>
      {error && <p className="-mt-4 mb-4 text-sm text-danger-text">That PIN didn't match. Try again.</p>}
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) =>
          k === '' ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              aria-label={k === '⌫' ? 'Delete digit' : k}
              onClick={() => setPin((p) => (k === '⌫' ? p.slice(0, -1) : p.length < 6 ? p + k : p))}
              className="flex size-16 items-center justify-center rounded-full bg-surface text-xl font-semibold shadow-card transition-transform hover:bg-surface-2 active:scale-95"
            >
              {k === '⌫' ? <Delete className="size-5" /> : k}
            </button>
          ),
        )}
      </div>
      <p className="mt-8 max-w-xs text-center text-xs text-fg-subtle">
        This is a convenience lock to keep casual eyes out. It doesn't encrypt your data. Forgot it? Clear
        site data in your browser to reset.
      </p>
    </div>
  );
}
