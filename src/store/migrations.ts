import { DEFAULT_SETTINGS } from './defaults';
import type { DataSnapshot } from './types';

type Loose = Record<string, unknown>;

/**
 * Upgrade persisted data from any older schema version to the current one.
 * Each step must be pure and only ever add/transform — never drop user data.
 */
export function migrate(persisted: unknown, fromVersion: number): DataSnapshot {
  const s = { ...(persisted as Loose) } as Loose;
  if (fromVersion < 1) {
    // v0 → v1: settings may be missing nested AI block
    s.settings = { ...DEFAULT_SETTINGS, ...((s.settings as Loose) ?? {}) };
  }
  if (fromVersion < 2) {
    // v1 → v2: split bills, challenges, assets and notifications introduced
    s.splitBills ??= [];
    s.challenges ??= [];
    s.assets ??= [];
    s.notifications ??= [];
    const settings = s.settings as Loose;
    settings.ai = { ...DEFAULT_SETTINGS.ai, ...((settings.ai as Loose) ?? {}) };
    settings.fxRates ??= DEFAULT_SETTINGS.fxRates;
  }
  return s as unknown as DataSnapshot;
}
