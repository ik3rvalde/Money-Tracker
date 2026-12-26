import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { DB_NAME, migrate } from '../db/schema';
import { getBalance, getSettings, monthTotals } from '../db/repo';
import { currentMonth, monthLabel } from '../lib/dates';
import { formatMoney } from '../lib/money';

export interface WidgetData {
  balance: string;
  income: string;
  expense: string;
  month: string;
  negative: boolean;
  accent: `#${string}`;
}

const ACCENT_HEX: Record<string, `#${string}`> = {
  emerald: '#10B981',
  teal: '#14B8A6',
  sky: '#38A3F5',
  amber: '#F5A524',
  violet: '#8B7CF6',
};

async function read(db: SQLiteDatabase): Promise<WidgetData> {
  const [settings, balance, totals] = await Promise.all([getSettings(db), getBalance(db), monthTotals(db, currentMonth())]);
  return {
    balance: formatMoney(balance.availableCents, settings.currency),
    income: formatMoney(totals.incomeCents, settings.currency),
    expense: formatMoney(totals.expenseCents, settings.currency),
    month: monthLabel(currentMonth()),
    negative: balance.availableCents < 0,
    accent: ACCENT_HEX[settings.accent] ?? ACCENT_HEX.emerald,
  };
}

/** Lee los números del widget. Si no hay conexión abierta (widget en segundo plano), abre y cierra la base de datos. */
export async function loadWidgetData(db?: SQLiteDatabase): Promise<WidgetData> {
  if (db) return read(db);
  const own = await openDatabaseAsync(DB_NAME);
  try {
    await migrate(own);
    return await read(own);
  } finally {
    await own.closeAsync().catch(() => {});
  }
}
