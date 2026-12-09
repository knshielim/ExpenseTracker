import * as React from 'react';
import * as AD from '@radix-ui/react-alert-dialog';
import { create } from 'zustand';
import { Button } from './button';

interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}
interface ConfirmState {
  open: boolean;
  options: ConfirmOptions | null;
  resolve: ((v: boolean) => void) | null;
}
const useConfirmStore = create<ConfirmState>(() => ({ open: false, options: null, resolve: null }));

/** Promise-based confirm dialog: `if (await confirm({...})) doIt()` */
export function confirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => useConfirmStore.setState({ open: true, options, resolve }));
}

export function ConfirmHost() {
  const { open, options, resolve } = useConfirmStore();
  const close = (v: boolean) => {
    resolve?.(v);
    useConfirmStore.setState({ open: false, resolve: null });
  };
  return (
    <AD.Root open={open} onOpenChange={(o) => !o && close(false)}>
      <AD.Portal>
        <AD.Overlay className="fixed inset-0 z-overlay bg-ink-900/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
        <AD.Content className="fixed left-1/2 top-1/2 z-modal w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-surface p-6 shadow-pop data-[state=open]:animate-scale-in">
          <AD.Title className="font-display text-lg font-semibold">{options?.title}</AD.Title>
          <AD.Description asChild>
            <div className="mt-2 text-sm text-fg-muted">{options?.description}</div>
          </AD.Description>
          <div className="mt-6 flex justify-end gap-2">
            <AD.Cancel asChild>
              <Button variant="secondary">{options?.cancelLabel ?? 'Cancel'}</Button>
            </AD.Cancel>
            <AD.Action asChild>
              <Button
                variant={options?.tone === 'primary' ? 'primary' : 'danger'}
                onClick={() => close(true)}
              >
                {options?.confirmLabel ?? 'Confirm'}
              </Button>
            </AD.Action>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  );
}
