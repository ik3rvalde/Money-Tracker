import type { SQLiteDatabase } from 'expo-sqlite';
import { budgetStatuses, countTransactions, dailyTotals, getBalance, monthTotals, queryTransactions } from '../db/repo';
import type { BalanceBreakdown, BudgetStatus, MonthTotals, Tx } from '../db/types';
import { addDays, currentMonth, daysInMonth, monthEnd, monthStart, todayISO } from '../lib/dates';

export interface HomeData {
  ym: string;
  balance: BalanceBreakdown;
  month: MonthTotals;
  netCents: number;
  daily: number[];
  todayIndex: number;
  avgDailyCents: number;
  alerts: BudgetStatus[];
  recent: Tx[];
  txCount: number;
}

export async function loadHome(db: SQLiteDatabase): Promise<HomeData> {
  const ym = currentMonth();
  const [balance, month, recent, txCount, budgets, dailyMap] = await Promise.all([
    getBalance(db),
    monthTotals(db, ym),
    queryTransactions(db, { limit: 5 }),
    countTransactions(db),
    budgetStatuses(db, ym),
    dailyTotals(db, 'expense', monthStart(ym), monthEnd(ym)),
  ]);
  const n = daysInMonth(ym);
  const daily: number[] = [];
  for (let i = 0; i < n; i++) daily.push(dailyMap.get(addDays(monthStart(ym), i)) ?? 0);
  const todayIndex = Number(todayISO().slice(8)) - 1;
  const elapsed = Math.max(1, todayIndex + 1);
  return {
    ym,
    balance,
    month,
    netCents: month.incomeCents - month.expenseCents,
    daily,
    todayIndex,
    avgDailyCents: Math.round(month.expenseCents / elapsed),
    alerts: budgets.filter((b) => b.spentCents >= b.limitCents * 0.8).slice(0, 3),
    recent,
    txCount,
  };
}
