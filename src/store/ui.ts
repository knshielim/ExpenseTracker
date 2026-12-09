import { create } from 'zustand';
import type { Transaction } from '@/lib/types';

export interface TxDialogState {
  open: boolean;
  editId?: string;
  defaults?: Partial<Transaction>;
}

interface UIState {
  tx: TxDialogState;
  paletteOpen: boolean;
  shortcutsOpen: boolean;
  assistantOpen: boolean;
  assistantSeed?: string;
  drawerOpen: boolean;
  quickAddOpen: boolean;
  importOpen: boolean;
  openTx: (opts?: Omit<TxDialogState, 'open'>) => void;
  closeTx: () => void;
  set: (patch: Partial<Omit<UIState, 'set' | 'openTx' | 'closeTx' | 'openAssistant'>>) => void;
  openAssistant: (seed?: string) => void;
}

export const useUI = create<UIState>((set) => ({
  tx: { open: false },
  paletteOpen: false,
  shortcutsOpen: false,
  assistantOpen: false,
  drawerOpen: false,
  quickAddOpen: false,
  importOpen: false,
  openTx: (opts = {}) => set({ tx: { open: true, ...opts } }),
  closeTx: () => set((s) => ({ tx: { ...s.tx, open: false } })),
  set: (patch) => set(patch),
  openAssistant: (seed) => set({ assistantOpen: true, assistantSeed: seed }),
}));
