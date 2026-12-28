import { useMemo } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import * as repo from '../db/repo';
import type { TxInput } from '../db/repo';
import type { DebtDirection, TxType } from '../db/types';
import { useDataVersion } from './data';
import { refreshWidget } from '../widget/refresh';

/** Todas las escrituras pasan por aquí: guardan, avisan a las pantallas y actualizan el widget. */
export function useActions() {
  const db = useSQLiteContext();
  const { bump } = useDataVersion();

  return useMemo(() => {
    const after = <T,>(p: Promise<T>): Promise<T> =>
      p.then((r) => {
        bump();
        refreshWidget(db);
        return r;
      });
    return {
      saveTransaction: (i: TxInput) => after(repo.saveTransaction(db, i)),
      deleteTransaction: (id: number) => after(repo.deleteTransaction(db, id)),
      saveCategory: (i: { id?: number; name: string; type: TxType; icon: string; color: string }) => after(repo.saveCategory(db, i)),
      removeCategory: (id: number) => after(repo.removeCategory(db, id)),
      restoreCategory: (id: number) => after(repo.restoreCategory(db, id)),
      saveBudget: (categoryId: number | null, limit: string) => after(repo.saveBudget(db, categoryId, limit)),
      deleteBudget: (categoryId: number) => after(repo.deleteBudget(db, categoryId)),
      saveGoal: (i: { id?: number; name: string; target: string; deadline: string | null; color: string; icon: string }) => after(repo.saveGoal(db, i)),
      deleteGoal: (id: number) => after(repo.deleteGoal(db, id)),
      addGoalEntry: (goalId: number, amount: string, mode: 'add' | 'withdraw') => after(repo.addGoalEntry(db, goalId, amount, mode)),
      deleteGoalEntry: (id: number) => after(repo.deleteGoalEntry(db, id)),
      saveDebt: (i: { id?: number; person: string; direction: DebtDirection; amount: string; note: string; due: string | null }) => after(repo.saveDebt(db, i)),
      deleteDebt: (id: number) => after(repo.deleteDebt(db, id)),
      addDebtPayment: (debtId: number, amount: string) => after(repo.addDebtPayment(db, debtId, amount)),
      deleteDebtPayment: (id: number) => after(repo.deleteDebtPayment(db, id)),
      saveTemplate: (i: { name: string; type: TxType; amount: string; categoryId: number | null; note: string }) => after(repo.saveTemplate(db, i)),
      deleteTemplate: (id: number) => after(repo.deleteTemplate(db, id)),
      wipeData: () => after(repo.wipeData(db)),
    };
  }, [db, bump]);
}
