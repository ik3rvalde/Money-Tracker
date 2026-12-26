import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import * as Haptics from 'expo-haptics';
import { DEFAULT_SETTINGS, getSettings, setSetting } from '../db/repo';
import type { Settings } from '../db/types';
import { buildTheme, type Theme } from '../theme/theme';
import { formatMoney, type FormatOptions } from '../lib/money';
import { refreshWidget } from '../widget/refresh';

interface SettingsCtx {
  settings: Settings;
  theme: Theme;
  ready: boolean;
  update: (patch: Partial<Settings>) => Promise<void>;
  money: (cents: number, opts?: FormatOptions) => string;
  tap: (kind?: 'light' | 'success' | 'warning') => void;
}

const Ctx = createContext<SettingsCtx | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    getSettings(db)
      .then(setSettings)
      .catch(() => {})
      .finally(() => setReady(true));
  }, [db]);

  const update = useCallback(
    async (patch: Partial<Settings>) => {
      for (const [k, v] of Object.entries(patch)) await setSetting(db, k as keyof Settings, v as string | number | boolean);
      setSettings((s) => ({ ...s, ...patch }));
      refreshWidget(db);
    },
    [db]
  );

  const theme = useMemo(() => buildTheme(settings.theme, settings.accent), [settings.theme, settings.accent]);
  const money = useCallback((c: number, o?: FormatOptions) => formatMoney(c, settings.currency, o), [settings.currency]);
  const tap = useCallback(
    (kind: 'light' | 'success' | 'warning' = 'light') => {
      if (!settings.haptics) return;
      const run =
        kind === 'light'
          ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
          : Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
      run.catch(() => {});
    },
    [settings.haptics]
  );

  const value = useMemo(() => ({ settings, theme, ready, update, money, tap }), [settings, theme, ready, update, money, tap]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): SettingsCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fuera de SettingsProvider');
  return v;
}
