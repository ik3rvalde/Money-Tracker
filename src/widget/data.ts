import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { DB_NAME, migrate } from '../db/schema';
import { budgetStatuses, getBalance, getSettings, monthTotals, sumTransactions } from '../db/repo';
import { currentMonth, monthLabel, todayISO } from '../lib/dates';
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

/** Abre la base de datos solo si no hay una conexión abierta (widget en segundo plano) y la cierra al terminar. */
async function withDb<T>(db: SQLiteDatabase | undefined, fn: (d: SQLiteDatabase) => Promise<T>): Promise<T> {
  if (db) return fn(db);
  // Conexión nueva e independiente: si se reutilizara la de la app, al soltarla se invalidaría y la app fallaría con "prepareAsync … NullPointerException".
  const own = await openDatabaseAsync(DB_NAME, { useNewConnection: true });
  try {
    await migrate(own);
    return await fn(own);
  } finally {
    await own.closeAsync().catch(() => {});
  }
}

/** Lee los números del widget de saldo. */
export function loadWidgetData(db?: SQLiteDatabase): Promise<WidgetData> {
  return withDb(db, read);
}

export interface TodayData {
  today: string;
  month: string;
  monthLabel: string;
  accent: `#${string}`;
}

export function loadTodayData(db?: SQLiteDatabase): Promise<TodayData> {
  return withDb(db, async (d) => {
    const settings = await getSettings(d);
    const day = await sumTransactions(d, { from: todayISO(), to: todayISO() });
    const m = await monthTotals(d, currentMonth());
    return {
      today: formatMoney(day.expenseCents, settings.currency),
      month: formatMoney(m.expenseCents, settings.currency),
      monthLabel: monthLabel(currentMonth()),
      accent: ACCENT_HEX[settings.accent] ?? ACCENT_HEX.emerald,
    };
  });
}

export interface BudgetWidgetData {
  monthLabel: string;
  accent: `#${string}`;
  items: { name: string; spent: string; limit: string; ratio: number }[];
}

export function loadBudgetData(db?: SQLiteDatabase): Promise<BudgetWidgetData> {
  return withDb(db, async (d) => {
    const settings = await getSettings(d);
    const list = await budgetStatuses(d, currentMonth());
    return {
      monthLabel: monthLabel(currentMonth()),
      accent: ACCENT_HEX[settings.accent] ?? ACCENT_HEX.emerald,
      items: list.slice(0, 3).map((b) => ({
        name: b.categoryName,
        spent: formatMoney(b.spentCents, settings.currency, { round: true }),
        limit: formatMoney(b.limitCents, settings.currency, { round: true }),
        ratio: b.limitCents > 0 ? b.spentCents / b.limitCents : 0,
      })),
    };
  });
}
