import type { SQLiteDatabase } from 'expo-sqlite';
import { categoryTotals, sumTransactions } from '../db/repo';
import { monthEnd, monthStart } from '../lib/dates';

export type CompareMode = 'month' | 'year';

export interface PeriodData {
  incomeCents: number;
  expenseCents: number;
  /** Gasto por categoría, indexado por id de categoría. */
  byCategory: Map<number, { name: string; icon: string; color: string; cents: number }>;
}

export interface Comparison {
  a: PeriodData;
  b: PeriodData;
  rows: { id: number; name: string; icon: string; color: string; a: number; b: number; diff: number }[];
}

/** Rango de fechas de un periodo: "2026-03" para un mes o "2026" para un año. */
export function rangeOf(mode: CompareMode, key: string): { from: string; to: string } {
  return mode === 'month' ? { from: monthStart(key), to: monthEnd(key) } : { from: `${key}-01-01`, to: `${key}-12-31` };
}

async function loadPeriod(db: SQLiteDatabase, mode: CompareMode, key: string): Promise<PeriodData> {
  const { from, to } = rangeOf(mode, key);
  const sum = await sumTransactions(db, { from, to });
  const cats = await categoryTotals(db, 'expense', from, to);
  return {
    incomeCents: sum.incomeCents,
    expenseCents: sum.expenseCents,
    byCategory: new Map(cats.map((c) => [c.categoryId, { name: c.name, icon: c.icon, color: c.color, cents: c.totalCents }])),
  };
}

export async function loadComparison(db: SQLiteDatabase, mode: CompareMode, keyA: string, keyB: string): Promise<Comparison> {
  const [a, b] = [await loadPeriod(db, mode, keyA), await loadPeriod(db, mode, keyB)];
  const ids = new Set([...a.byCategory.keys(), ...b.byCategory.keys()]);
  const rows = [...ids].map((id) => {
    const ca = a.byCategory.get(id);
    const cb = b.byCategory.get(id);
    const ref = (cb ?? ca)!;
    const va = ca?.cents ?? 0;
    const vb = cb?.cents ?? 0;
    return { id, name: ref.name, icon: ref.icon, color: ref.color, a: va, b: vb, diff: vb - va };
  });
  rows.sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
  return { a, b, rows };
}
