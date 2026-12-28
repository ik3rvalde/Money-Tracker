export type TxType = 'income' | 'expense';

export interface Category {
  id: number;
  name: string;
  type: TxType;
  icon: string;
  color: string;
  archived: boolean;
  sort: number;
}

export interface Tx {
  id: number;
  type: TxType;
  amountCents: number;
  categoryId: number;
  note: string;
  date: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
}

export interface TxFilter {
  from?: string;
  to?: string;
  type?: TxType;
  categoryIds?: number[];
  minCents?: number;
  maxCents?: number;
  search?: string;
  sortBy?: 'date' | 'amount';
  limit?: number;
  offset?: number;
}

export interface Budget {
  id: number;
  categoryId: number;
  limitCents: number;
}

export interface BudgetStatus extends Budget {
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  spentCents: number;
}

export interface Goal {
  id: number;
  name: string;
  targetCents: number;
  deadline: string | null;
  color: string;
  icon: string;
  createdAt: string;
  completedAt: string | null;
}

export interface GoalStatus extends Goal {
  savedCents: number;
}

export interface GoalEntry {
  id: number;
  goalId: number;
  amountCents: number;
  date: string;
  note: string;
}

export interface Settings {
  currency: string;
  theme: 'dark' | 'black';
  accent: string;
  initialBalanceCents: number;
  haptics: boolean;
  onboarded: boolean;
}

export interface MonthTotals {
  ym: string;
  incomeCents: number;
  expenseCents: number;
}

export interface CategoryTotal {
  categoryId: number;
  name: string;
  icon: string;
  color: string;
  totalCents: number;
  count: number;
}

export interface BalanceBreakdown {
  initialCents: number;
  incomeCents: number;
  expenseCents: number;
  savedCents: number;
  availableCents: number;
}
