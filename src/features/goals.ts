import type { GoalStatus } from '../db/types';
import { dayLabel, parseISO, todayISO } from '../lib/dates';

export function daysLeft(deadline: string): number {
  return Math.round((parseISO(deadline).getTime() - parseISO(todayISO()).getTime()) / 86400000);
}

export function deadlineInfo(g: GoalStatus): string | null {
  if (g.completedAt) return 'Objetivo conseguido';
  if (!g.deadline) return null;
  const days = daysLeft(g.deadline);
  if (days < 0) return `Venció el ${dayLabel(g.deadline)}`;
  if (days === 0) return 'Vence hoy';
  return days === 1 ? 'Queda 1 día' : `Quedan ${days} días`;
}

/** Cuánto habría que apartar cada mes para llegar a la fecha. Null si no hay fecha o ya pasó. */
export function monthlyNeeded(g: GoalStatus): number | null {
  if (!g.deadline || g.completedAt) return null;
  const days = daysLeft(g.deadline);
  if (days <= 0) return null;
  const remaining = Math.max(0, g.targetCents - g.savedCents);
  const months = Math.max(1, Math.ceil(days / 30));
  return Math.ceil(remaining / months);
}
