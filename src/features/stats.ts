import type { SQLiteDatabase } from 'expo-sqlite';
import { balanceEvolution, categoryTotals, monthlySeries } from '../db/repo';
import type { CategoryTotal, MonthTotals, TxType } from '../db/types';
import { currentMonth, monthEnd, monthStart } from '../lib/dates';

export interface StatsData {
  series: MonthTotals[]; // los últimos `months` meses
  previous: MonthTotals | null; // el mes anterior al primero de la serie
  evolution: { ym: string; balanceCents: number }[];
}

export async function loadStats(db: SQLiteDatabase, months: number): Promise<StatsData> {
  const ym = currentMonth();
  const [full, evolution] = await Promise.all([monthlySeries(db, ym, months + 1), balanceEvolution(db, ym, months)]);
  return { series: full.slice(1), previous: full[0], evolution };
}

export function loadBreakdown(db: SQLiteDatabase, type: TxType, ym: string): Promise<CategoryTotal[]> {
  return categoryTotals(db, type, monthStart(ym), monthEnd(ym));
}

/** Variación porcentual respecto al mes anterior. Null si no hay base de comparación. */
export function change(current: number, before: number): number | null {
  if (before <= 0) return null;
  return Math.round(((current - before) / before) * 100);
}
