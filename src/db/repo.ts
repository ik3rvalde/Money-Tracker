import type { SQLiteDatabase } from 'expo-sqlite';
import { AppError, cleanNote, requireAmount, requireDate, requireName } from '../lib/validation';
import { monthEnd, monthStart, shiftMonth, todayISO } from '../lib/dates';
import type {
  BalanceBreakdown,
  Budget,
  BudgetStatus,
  Category,
  CategoryTotal,
  Debt,
  DebtDirection,
  DebtPayment,
  Template,
  Goal,
  GoalEntry,
  GoalStatus,
  MonthTotals,
  Settings,
  Tx,
  TxFilter,
  TxType,
} from './types';

// ───────────────────────── Ajustes ─────────────────────────

export const DEFAULT_SETTINGS: Settings = {
  currency: 'EUR',
  theme: 'dark',
  accent: 'emerald',
  initialBalanceCents: 0,
  haptics: true,
  onboarded: false,
  roundupGoalId: 0,
  budgetAlerts: true,
};

export async function getSettings(db: SQLiteDatabase): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const m = new Map(rows.map((r) => [r.key, r.value]));
  const initial = Number(m.get('initialBalanceCents'));
  return {
    currency: m.get('currency') ?? DEFAULT_SETTINGS.currency,
    theme: m.get('theme') === 'black' ? 'black' : 'dark',
    accent: m.get('accent') ?? DEFAULT_SETTINGS.accent,
    initialBalanceCents: Number.isFinite(initial) ? Math.trunc(initial) : 0,
    haptics: m.get('haptics') !== '0',
    onboarded: m.get('onboarded') === '1',
    budgetAlerts: m.get('budgetAlerts') !== '0',
    roundupGoalId: Number.isFinite(Number(m.get('roundupGoalId'))) ? Math.trunc(Number(m.get('roundupGoalId'))) : 0,
  };
}

export async function setSetting(db: SQLiteDatabase, key: keyof Settings, value: string | number | boolean): Promise<void> {
  const v = typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
  await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, v]);
}

// ───────────────────────── Categorías ─────────────────────────

interface CategoryRow {
  id: number;
  name: string;
  type: TxType;
  icon: string;
  color: string;
  archived: number;
  sort: number;
}

const toCategory = (r: CategoryRow): Category => ({ ...r, archived: r.archived === 1 });

export async function listCategories(db: SQLiteDatabase, opts: { type?: TxType; includeArchived?: boolean } = {}): Promise<Category[]> {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (opts.type) {
    where.push('type = ?');
    args.push(opts.type);
  }
  if (!opts.includeArchived) where.push('archived = 0');
  const rows = await db.getAllAsync<CategoryRow>(
    `SELECT id, name, type, icon, color, archived, sort FROM categories ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY sort, id`,
    ...args
  );
  return rows.map(toCategory);
}

export async function saveCategory(
  db: SQLiteDatabase,
  input: { id?: number; name: string; type: TxType; icon: string; color: string }
): Promise<number> {
  const name = requireName(input.name, 'El nombre de la categoría', 24);
  const dup = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM categories WHERE lower(name) = lower(?) AND type = ? AND archived = 0 AND id <> ?',
    [name, input.type, input.id ?? -1]
  );
  if (dup) throw new AppError('Ya existe una categoría con ese nombre.');

  if (input.id) {
    await db.runAsync('UPDATE categories SET name = ?, icon = ?, color = ? WHERE id = ?', [name, input.icon, input.color, input.id]);
    return input.id;
  }
  const max = await db.getFirstAsync<{ m: number | null }>('SELECT MAX(sort) AS m FROM categories');
  const res = await db.runAsync('INSERT INTO categories (name, type, icon, color, archived, sort) VALUES (?, ?, ?, ?, 0, ?)', [
    name,
    input.type,
    input.icon,
    input.color,
    (max?.m ?? 0) + 1,
  ]);
  return res.lastInsertRowId;
}

/** Elimina la categoría si nunca se ha usado; si tiene movimientos o presupuesto, la archiva para no perder el historial. */
export async function removeCategory(db: SQLiteDatabase, id: number): Promise<'deleted' | 'archived'> {
  await db.runAsync('DELETE FROM templates WHERE category_id = ?', [id]);
  const used = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM transactions WHERE category_id = ?', [id]);
  if ((used?.n ?? 0) > 0) {
    await db.runAsync('UPDATE categories SET archived = 1 WHERE id = ?', [id]);
    await db.runAsync('DELETE FROM budgets WHERE category_id = ?', [id]);
    return 'archived';
  }
  await db.runAsync('DELETE FROM budgets WHERE category_id = ?', [id]);
  await db.runAsync('DELETE FROM categories WHERE id = ?', [id]);
  return 'deleted';
}

export async function restoreCategory(db: SQLiteDatabase, id: number): Promise<void> {
  const c = await db.getFirstAsync<{ name: string; type: TxType }>('SELECT name, type FROM categories WHERE id = ?', [id]);
  if (!c) throw new AppError('Esta categoría ya no existe.');
  const dup = await db.getFirstAsync<{ id: number }>('SELECT id FROM categories WHERE lower(name) = lower(?) AND type = ? AND archived = 0 AND id <> ?', [c.name, c.type, id]);
  if (dup) throw new AppError('Ya hay una categoría activa con ese nombre. Cámbiale el nombre a una de las dos.');
  await db.runAsync('UPDATE categories SET archived = 0 WHERE id = ?', [id]);
}

// ───────────────────────── Movimientos ─────────────────────────

const TX_SELECT = `
  SELECT t.id, t.type, t.amount_cents AS amountCents, t.category_id AS categoryId, t.note, t.date,
         c.name AS categoryName, c.icon AS categoryIcon, c.color AS categoryColor
  FROM transactions t JOIN categories c ON c.id = t.category_id`;

function buildWhere(f: TxFilter): { sql: string; args: (string | number)[] } {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (f.from) {
    where.push('t.date >= ?');
    args.push(f.from);
  }
  if (f.to) {
    where.push('t.date <= ?');
    args.push(f.to);
  }
  if (f.type) {
    where.push('t.type = ?');
    args.push(f.type);
  }
  if (f.categoryIds && f.categoryIds.length) {
    where.push(`t.category_id IN (${f.categoryIds.map(() => '?').join(',')})`);
    args.push(...f.categoryIds);
  }
  if (f.minCents !== undefined) {
    where.push('t.amount_cents >= ?');
    args.push(f.minCents);
  }
  if (f.maxCents !== undefined) {
    where.push('t.amount_cents <= ?');
    args.push(f.maxCents);
  }
  if (f.search && f.search.trim()) {
    const q = `%${f.search.trim().replace(/[%_]/g, '')}%`;
    where.push('(t.note LIKE ? OR c.name LIKE ?)');
    args.push(q, q);
  }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', args };
}

export async function queryTransactions(db: SQLiteDatabase, f: TxFilter = {}): Promise<Tx[]> {
  const { sql, args } = buildWhere(f);
  const order = f.sortBy === 'amount' ? 't.amount_cents DESC, t.date DESC, t.id DESC' : 't.date DESC, t.id DESC';
  const lim = f.limit ? ` LIMIT ${Math.trunc(f.limit)} OFFSET ${Math.trunc(f.offset ?? 0)}` : '';
  return db.getAllAsync<Tx>(`${TX_SELECT} ${sql} ORDER BY ${order}${lim}`, ...args);
}

export async function sumTransactions(db: SQLiteDatabase, f: TxFilter = {}): Promise<{ incomeCents: number; expenseCents: number; count: number }> {
  const { sql, args } = buildWhere(f);
  const row = await db.getFirstAsync<{ inc: number | null; exp: number | null; n: number }>(
    `SELECT SUM(CASE WHEN t.type = 'income' THEN t.amount_cents END) AS inc,
            SUM(CASE WHEN t.type = 'expense' THEN t.amount_cents END) AS exp,
            COUNT(*) AS n
     FROM transactions t JOIN categories c ON c.id = t.category_id ${sql}`,
    ...args
  );
  return { incomeCents: row?.inc ?? 0, expenseCents: row?.exp ?? 0, count: row?.n ?? 0 };
}

export async function getTransaction(db: SQLiteDatabase, id: number): Promise<Tx | null> {
  return db.getFirstAsync<Tx>(`${TX_SELECT} WHERE t.id = ?`, [id]);
}

export interface TxInput {
  id?: number;
  type: TxType;
  amount: string;
  categoryId: number | null;
  note: string;
  date: string;
}

export async function saveTransaction(db: SQLiteDatabase, input: TxInput): Promise<number> {
  const cents = requireAmount(input.amount);
  const date = requireDate(input.date);
  const note = cleanNote(input.note);
  if (input.categoryId === null) throw new AppError('Elige una categoría.');
  const cat = await db.getFirstAsync<{ type: TxType }>('SELECT type FROM categories WHERE id = ?', [input.categoryId]);
  if (!cat) throw new AppError('La categoría elegida ya no existe.');
  if (cat.type !== input.type) throw new AppError('La categoría no corresponde al tipo de movimiento.');

  if (input.id) {
    const res = await db.runAsync('UPDATE transactions SET type = ?, amount_cents = ?, category_id = ?, note = ?, date = ? WHERE id = ?', [
      input.type,
      cents,
      input.categoryId,
      note,
      date,
      input.id,
    ]);
    if (res.changes === 0) throw new AppError('Este movimiento ya no existe.');
    await syncRoundup(db, input.id, input.type, cents, date);
    return input.id;
  }
  const res = await db.runAsync(
    'INSERT INTO transactions (type, amount_cents, category_id, note, date, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [input.type, cents, input.categoryId, note, date, new Date().toISOString()]
  );
  await syncRoundup(db, res.lastInsertRowId, input.type, cents, date);
  return res.lastInsertRowId;
}

// ───────────────────────── Redondeo ─────────────────────────

const roundupNote = (txId: number) => `redondeo:${txId}`;

async function dropRoundup(db: SQLiteDatabase, txId: number): Promise<void> {
  const goals = await db.getAllAsync<{ goal_id: number }>('SELECT DISTINCT goal_id FROM goal_entries WHERE note = ?', [roundupNote(txId)]);
  if (goals.length === 0) return;
  await db.runAsync('DELETE FROM goal_entries WHERE note = ?', [roundupNote(txId)]);
  for (const g of goals) await refreshGoalCompletion(db, g.goal_id);
}

/** Cada gasto se redondea al euro siguiente y la diferencia se aparta en el objetivo elegido. Nunca bloquea el guardado. */
async function syncRoundup(db: SQLiteDatabase, txId: number, type: TxType, cents: number, date: string): Promise<void> {
  try {
    await dropRoundup(db, txId);
    if (type !== 'expense') return;
    const s = await getSettings(db);
    if (!s.roundupGoalId) return;
    const rest = (100 - (cents % 100)) % 100;
    if (rest === 0) return;
    const g = await getGoal(db, s.roundupGoalId);
    if (!g || g.completedAt) return;
    const bal = await getBalance(db);
    if (rest > bal.availableCents) return;
    await db.runAsync('INSERT INTO goal_entries (goal_id, amount_cents, date, note) VALUES (?, ?, ?, ?)', [g.id, rest, date, roundupNote(txId)]);
    await refreshGoalCompletion(db, g.id);
  } catch {
    // El redondeo es un extra: si algo falla, el movimiento ya está guardado.
  }
}

/** Avisa si un gasto es mucho mayor de lo habitual en su categoría (útil para cazar un cero de más). */
export async function unusualSpend(
  db: SQLiteDatabase,
  p: { categoryId: number; cents: number; excludeId?: number }
): Promise<{ avgCents: number; factor: number } | null> {
  const from = monthStart(shiftMonth(todayISO().slice(0, 7), -6));
  const r = await db.getFirstAsync<{ n: number; a: number | null }>(
    `SELECT COUNT(*) AS n, AVG(amount_cents) AS a FROM transactions WHERE category_id = ? AND type = 'expense' AND date >= ? AND id <> ?`,
    [p.categoryId, from, p.excludeId ?? -1]
  );
  if (!r || r.n < 4 || !r.a) return null;
  const factor = p.cents / r.a;
  if (factor < 2.5 || p.cents - r.a < 1000) return null;
  return { avgCents: Math.round(r.a), factor };
}

export async function deleteTransaction(db: SQLiteDatabase, id: number): Promise<void> {
  await dropRoundup(db, id);
  await db.runAsync('DELETE FROM transactions WHERE id = ?', [id]);
}

// ───────────────────────── Totales y series ─────────────────────────

export async function getBalance(db: SQLiteDatabase): Promise<BalanceBreakdown> {
  const settings = await getSettings(db);
  const t = await db.getFirstAsync<{ inc: number | null; exp: number | null }>(
    `SELECT SUM(CASE WHEN type='income' THEN amount_cents END) AS inc, SUM(CASE WHEN type='expense' THEN amount_cents END) AS exp FROM transactions`
  );
  const g = await db.getFirstAsync<{ s: number | null }>('SELECT SUM(amount_cents) AS s FROM goal_entries');
  const incomeCents = t?.inc ?? 0;
  const expenseCents = t?.exp ?? 0;
  const savedCents = g?.s ?? 0;
  return {
    initialCents: settings.initialBalanceCents,
    incomeCents,
    expenseCents,
    savedCents,
    availableCents: settings.initialBalanceCents + incomeCents - expenseCents - savedCents,
  };
}

export async function monthTotals(db: SQLiteDatabase, ym: string): Promise<MonthTotals> {
  const r = await sumTransactions(db, { from: monthStart(ym), to: monthEnd(ym) });
  return { ym, incomeCents: r.incomeCents, expenseCents: r.expenseCents };
}

/** Ingresos y gastos de cada uno de los últimos `count` meses hasta `endYm` (incluido). */
export async function monthlySeries(db: SQLiteDatabase, endYm: string, count: number): Promise<MonthTotals[]> {
  const startYm = shiftMonth(endYm, -(count - 1));
  const rows = await db.getAllAsync<{ ym: string; inc: number | null; exp: number | null }>(
    `SELECT substr(date, 1, 7) AS ym,
            SUM(CASE WHEN type='income' THEN amount_cents END) AS inc,
            SUM(CASE WHEN type='expense' THEN amount_cents END) AS exp
     FROM transactions WHERE date >= ? AND date <= ? GROUP BY ym`,
    [monthStart(startYm), monthEnd(endYm)]
  );
  const map = new Map(rows.map((r) => [r.ym, r]));
  const out: MonthTotals[] = [];
  for (let i = 0; i < count; i++) {
    const ym = shiftMonth(startYm, i);
    const r = map.get(ym);
    out.push({ ym, incomeCents: r?.inc ?? 0, expenseCents: r?.exp ?? 0 });
  }
  return out;
}

/** Saldo disponible al final de cada mes (incluye el saldo inicial y lo apartado en ahorros). */
export async function balanceEvolution(db: SQLiteDatabase, endYm: string, count: number): Promise<{ ym: string; balanceCents: number }[]> {
  const startYm = shiftMonth(endYm, -(count - 1));
  const settings = await getSettings(db);
  const before = await db.getFirstAsync<{ net: number | null }>(
    `SELECT SUM(CASE WHEN type='income' THEN amount_cents ELSE -amount_cents END) AS net FROM transactions WHERE date < ?`,
    [monthStart(startYm)]
  );
  const goalBefore = await db.getFirstAsync<{ s: number | null }>('SELECT SUM(amount_cents) AS s FROM goal_entries WHERE date < ?', [monthStart(startYm)]);
  const series = await monthlySeries(db, endYm, count);
  const goalRows = await db.getAllAsync<{ ym: string; s: number }>(
    `SELECT substr(date, 1, 7) AS ym, SUM(amount_cents) AS s FROM goal_entries WHERE date >= ? AND date <= ? GROUP BY ym`,
    [monthStart(startYm), monthEnd(endYm)]
  );
  const goalMap = new Map(goalRows.map((r) => [r.ym, r.s]));
  let running = settings.initialBalanceCents + (before?.net ?? 0) - (goalBefore?.s ?? 0);
  return series.map((m) => {
    running += m.incomeCents - m.expenseCents - (goalMap.get(m.ym) ?? 0);
    return { ym: m.ym, balanceCents: running };
  });
}

export async function categoryTotals(db: SQLiteDatabase, type: TxType, from: string, to: string): Promise<CategoryTotal[]> {
  return db.getAllAsync<CategoryTotal>(
    `SELECT c.id AS categoryId, c.name, c.icon, c.color, SUM(t.amount_cents) AS totalCents, COUNT(*) AS count
     FROM transactions t JOIN categories c ON c.id = t.category_id
     WHERE t.type = ? AND t.date >= ? AND t.date <= ?
     GROUP BY c.id ORDER BY totalCents DESC`,
    [type, from, to]
  );
}

/** Total por día dentro de un rango. */
export async function dailyTotals(db: SQLiteDatabase, type: TxType, from: string, to: string): Promise<Map<string, number>> {
  const rows = await db.getAllAsync<{ date: string; s: number }>(
    'SELECT date, SUM(amount_cents) AS s FROM transactions WHERE type = ? AND date >= ? AND date <= ? GROUP BY date',
    [type, from, to]
  );
  return new Map(rows.map((r) => [r.date, r.s]));
}

// ───────────────────────── Presupuestos ─────────────────────────

export async function budgetStatuses(db: SQLiteDatabase, ym: string): Promise<BudgetStatus[]> {
  return db.getAllAsync<BudgetStatus>(
    `SELECT b.id, b.category_id AS categoryId, b.limit_cents AS limitCents,
            c.name AS categoryName, c.icon AS categoryIcon, c.color AS categoryColor,
            COALESCE((SELECT SUM(t.amount_cents) FROM transactions t
                      WHERE t.category_id = b.category_id AND t.type = 'expense' AND t.date >= ? AND t.date <= ?), 0) AS spentCents
     FROM budgets b JOIN categories c ON c.id = b.category_id
     ORDER BY spentCents * 1.0 / b.limit_cents DESC`,
    [monthStart(ym), monthEnd(ym)]
  );
}

export async function getBudget(db: SQLiteDatabase, categoryId: number): Promise<Budget | null> {
  return db.getFirstAsync<Budget>('SELECT id, category_id AS categoryId, limit_cents AS limitCents FROM budgets WHERE category_id = ?', [categoryId]);
}

export async function saveBudget(db: SQLiteDatabase, categoryId: number | null, limit: string): Promise<void> {
  if (categoryId === null) throw new AppError('Elige una categoría.');
  const cents = requireAmount(limit, 'El límite');
  const cat = await db.getFirstAsync<{ type: TxType }>('SELECT type FROM categories WHERE id = ? AND archived = 0', [categoryId]);
  if (!cat || cat.type !== 'expense') throw new AppError('Solo se pueden poner presupuestos a categorías de gasto.');
  await db.runAsync(
    'INSERT INTO budgets (category_id, limit_cents) VALUES (?, ?) ON CONFLICT(category_id) DO UPDATE SET limit_cents = excluded.limit_cents',
    [categoryId, cents]
  );
}

export async function deleteBudget(db: SQLiteDatabase, categoryId: number): Promise<void> {
  await db.runAsync('DELETE FROM budgets WHERE category_id = ?', [categoryId]);
}

/**
 * Mira si el presupuesto de la categoría acaba de llegar al 80 % o al 100 % este mes y todavía no se ha avisado de ese nivel.
 * Devuelve el aviso a mostrar (y lo da por avisado) o null.
 */
export async function checkBudgetAlert(
  db: SQLiteDatabase,
  categoryId: number,
  date: string
): Promise<{ categoryName: string; level: 80 | 100; spentCents: number; limitCents: number } | null> {
  const ym = date.slice(0, 7);
  if (ym !== todayISO().slice(0, 7)) return null;
  const b = await db.getFirstAsync<{ id: number; limitCents: number; name: string }>(
    'SELECT b.id, b.limit_cents AS limitCents, c.name FROM budgets b JOIN categories c ON c.id = b.category_id WHERE b.category_id = ?',
    [categoryId]
  );
  if (!b) return null;
  const sp = await db.getFirstAsync<{ s: number | null }>(
    `SELECT SUM(amount_cents) AS s FROM transactions WHERE category_id = ? AND type = 'expense' AND date >= ? AND date <= ?`,
    [categoryId, monthStart(ym), monthEnd(ym)]
  );
  const spent = sp?.s ?? 0;
  const level: 0 | 80 | 100 = spent >= b.limitCents ? 100 : spent * 5 >= b.limitCents * 4 ? 80 : 0;
  if (level === 0) return null;
  const key = `alert:${b.id}:${ym}`;
  const prev = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  if (prev && Number(prev.value) >= level) return null;
  await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, String(level)]);
  return { categoryName: b.name, level, spentCents: spent, limitCents: b.limitCents };
}

// ───────────────────────── Ahorros ─────────────────────────

interface GoalRow extends Omit<Goal, 'deadline' | 'completedAt'> {
  deadline: string | null;
  completedAt: string | null;
  savedCents: number;
}

const GOAL_SELECT = `
  SELECT g.id, g.name, g.target_cents AS targetCents, g.deadline, g.color, g.icon, g.created_at AS createdAt,
         g.completed_at AS completedAt,
         COALESCE((SELECT SUM(e.amount_cents) FROM goal_entries e WHERE e.goal_id = g.id), 0) AS savedCents
  FROM goals g`;

export async function listGoals(db: SQLiteDatabase): Promise<GoalStatus[]> {
  const rows = await db.getAllAsync<GoalRow>(`${GOAL_SELECT} ORDER BY (g.completed_at IS NOT NULL), g.id DESC`);
  return rows;
}

export async function getGoal(db: SQLiteDatabase, id: number): Promise<GoalStatus | null> {
  return db.getFirstAsync<GoalRow>(`${GOAL_SELECT} WHERE g.id = ?`, [id]);
}

export async function saveGoal(
  db: SQLiteDatabase,
  input: { id?: number; name: string; target: string; deadline: string | null; color: string; icon: string }
): Promise<number> {
  const name = requireName(input.name, 'El nombre del objetivo', 30);
  const target = requireAmount(input.target, 'La cantidad objetivo');
  const deadline = input.deadline ? requireDate(input.deadline, 'La fecha límite') : null;
  if (input.id) {
    await db.runAsync('UPDATE goals SET name = ?, target_cents = ?, deadline = ?, color = ?, icon = ? WHERE id = ?', [
      name,
      target,
      deadline,
      input.color,
      input.icon,
      input.id,
    ]);
    await refreshGoalCompletion(db, input.id);
    return input.id;
  }
  const res = await db.runAsync('INSERT INTO goals (name, target_cents, deadline, color, icon, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
    name,
    target,
    deadline,
    input.color,
    input.icon,
    new Date().toISOString(),
  ]);
  return res.lastInsertRowId;
}

async function refreshGoalCompletion(db: SQLiteDatabase, goalId: number): Promise<void> {
  const g = await getGoal(db, goalId);
  if (!g) return;
  if (g.savedCents >= g.targetCents && !g.completedAt) {
    await db.runAsync('UPDATE goals SET completed_at = ? WHERE id = ?', [new Date().toISOString(), goalId]);
  } else if (g.savedCents < g.targetCents && g.completedAt) {
    await db.runAsync('UPDATE goals SET completed_at = NULL WHERE id = ?', [goalId]);
  }
}

export async function deleteGoal(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM goals WHERE id = ?', [id]);
}

/**
 * Aporta dinero a un objetivo (positivo) o lo retira (negativo).
 * Lo aportado sale del saldo disponible; lo retirado vuelve a él.
 */
export async function addGoalEntry(db: SQLiteDatabase, goalId: number, amount: string, mode: 'add' | 'withdraw', date: string = todayISO()): Promise<void> {
  const cents = requireAmount(amount);
  const g = await getGoal(db, goalId);
  if (!g) throw new AppError('Este objetivo ya no existe.');
  if (mode === 'withdraw' && cents > g.savedCents) throw new AppError('No puedes retirar más de lo que has ahorrado.');
  if (mode === 'add') {
    const bal = await getBalance(db);
    if (cents > bal.availableCents) throw new AppError('No tienes saldo disponible suficiente para apartar esa cantidad.');
  }
  const signed = mode === 'add' ? cents : -cents;
  await db.runAsync('INSERT INTO goal_entries (goal_id, amount_cents, date, note) VALUES (?, ?, ?, ?)', [goalId, signed, requireDate(date), '']);
  await refreshGoalCompletion(db, goalId);
}

export async function listGoalEntries(db: SQLiteDatabase, goalId: number): Promise<GoalEntry[]> {
  return db.getAllAsync<GoalEntry>(
    'SELECT id, goal_id AS goalId, amount_cents AS amountCents, date, note FROM goal_entries WHERE goal_id = ? ORDER BY date DESC, id DESC',
    [goalId]
  );
}

export async function deleteGoalEntry(db: SQLiteDatabase, id: number): Promise<void> {
  const e = await db.getFirstAsync<{ goalId: number }>('SELECT goal_id AS goalId FROM goal_entries WHERE id = ?', [id]);
  await db.runAsync('DELETE FROM goal_entries WHERE id = ?', [id]);
  if (e) await refreshGoalCompletion(db, e.goalId);
}

/** Total ahorrado en el mes (aportaciones menos retiradas), para estadísticas. */
export async function savedInMonth(db: SQLiteDatabase, ym: string): Promise<number> {
  const r = await db.getFirstAsync<{ s: number | null }>('SELECT SUM(amount_cents) AS s FROM goal_entries WHERE date >= ? AND date <= ?', [monthStart(ym), monthEnd(ym)]);
  return r?.s ?? 0;
}

// ───────────────────────── Deudas y préstamos ─────────────────────────
// Son un recordatorio aparte: no mueven el saldo disponible.

const DEBT_SELECT = `
  SELECT d.id, d.person, d.direction, d.amount_cents AS amountCents, d.note, d.due, d.created_at AS createdAt,
         COALESCE((SELECT SUM(p.amount_cents) FROM debt_payments p WHERE p.debt_id = d.id), 0) AS paidCents
  FROM debts d`;

export async function listDebts(db: SQLiteDatabase): Promise<Debt[]> {
  return db.getAllAsync<Debt>(`${DEBT_SELECT} ORDER BY (paidCents >= amountCents), d.id DESC`);
}

export async function getDebt(db: SQLiteDatabase, id: number): Promise<Debt | null> {
  return db.getFirstAsync<Debt>(`${DEBT_SELECT} WHERE d.id = ?`, [id]);
}

export async function saveDebt(
  db: SQLiteDatabase,
  input: { id?: number; person: string; direction: DebtDirection; amount: string; note: string; due: string | null }
): Promise<number> {
  const person = requireName(input.person, 'El nombre de la persona', 30);
  const cents = requireAmount(input.amount);
  const due = input.due ? requireDate(input.due, 'La fecha límite') : null;
  const note = cleanNote(input.note);
  if (input.direction !== 'owed_to_me' && input.direction !== 'i_owe') throw new AppError('Elige si te deben o debes.');
  if (input.id) {
    const d = await getDebt(db, input.id);
    if (!d) throw new AppError('Esta deuda ya no existe.');
    if (cents < d.paidCents) throw new AppError('La cantidad no puede ser menor que lo ya pagado.');
    await db.runAsync('UPDATE debts SET person = ?, direction = ?, amount_cents = ?, note = ?, due = ? WHERE id = ?', [person, input.direction, cents, note, due, input.id]);
    return input.id;
  }
  const res = await db.runAsync('INSERT INTO debts (person, direction, amount_cents, note, due, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
    person,
    input.direction,
    cents,
    note,
    due,
    new Date().toISOString(),
  ]);
  return res.lastInsertRowId;
}

export async function deleteDebt(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM debts WHERE id = ?', [id]);
}

export async function listDebtPayments(db: SQLiteDatabase, debtId: number): Promise<DebtPayment[]> {
  return db.getAllAsync<DebtPayment>('SELECT id, debt_id AS debtId, amount_cents AS amountCents, date FROM debt_payments WHERE debt_id = ? ORDER BY date DESC, id DESC', [debtId]);
}

export async function addDebtPayment(db: SQLiteDatabase, debtId: number, amount: string, date: string = todayISO()): Promise<void> {
  const cents = requireAmount(amount);
  const d = await getDebt(db, debtId);
  if (!d) throw new AppError('Esta deuda ya no existe.');
  if (cents > d.amountCents - d.paidCents) throw new AppError('Es más de lo que queda por pagar.');
  await db.runAsync('INSERT INTO debt_payments (debt_id, amount_cents, date) VALUES (?, ?, ?)', [debtId, cents, requireDate(date)]);
}

export async function deleteDebtPayment(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM debt_payments WHERE id = ?', [id]);
}

// ───────────────────────── Plantillas ─────────────────────────

export async function listTemplates(db: SQLiteDatabase): Promise<Template[]> {
  return db.getAllAsync<Template>(
    `SELECT t.id, t.name, t.type, t.amount_cents AS amountCents, t.category_id AS categoryId, t.note,
            c.name AS categoryName, c.icon AS categoryIcon, c.color AS categoryColor
     FROM templates t JOIN categories c ON c.id = t.category_id
     WHERE c.archived = 0 ORDER BY t.id DESC`
  );
}

export async function saveTemplate(
  db: SQLiteDatabase,
  input: { name: string; type: TxType; amount: string; categoryId: number | null; note: string }
): Promise<number> {
  const name = requireName(input.name, 'El nombre de la plantilla', 24);
  if (input.categoryId === null) throw new AppError('Elige una categoría.');
  const cat = await db.getFirstAsync<{ type: TxType }>('SELECT type FROM categories WHERE id = ? AND archived = 0', [input.categoryId]);
  if (!cat || cat.type !== input.type) throw new AppError('La categoría no corresponde al tipo de movimiento.');
  const cents = input.amount.trim() === '' ? null : requireAmount(input.amount);
  const dup = await db.getFirstAsync<{ id: number }>('SELECT id FROM templates WHERE lower(name) = lower(?)', [name]);
  if (dup) throw new AppError('Ya tienes una plantilla con ese nombre.');
  const res = await db.runAsync('INSERT INTO templates (name, type, amount_cents, category_id, note) VALUES (?, ?, ?, ?, ?)', [
    name,
    input.type,
    cents,
    input.categoryId,
    cleanNote(input.note),
  ]);
  return res.lastInsertRowId;
}

export async function deleteTemplate(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM templates WHERE id = ?', [id]);
}

// ───────────────────────── Datos ─────────────────────────

export async function countTransactions(db: SQLiteDatabase): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM transactions');
  return r?.n ?? 0;
}

/** Borra movimientos, presupuestos y objetivos. Mantiene categorías y ajustes. */
export async function wipeData(db: SQLiteDatabase): Promise<void> {
  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM debt_payments');
    await tx.runAsync('DELETE FROM debts');
    await tx.runAsync('DELETE FROM templates');
    await tx.runAsync('DELETE FROM goal_entries');
    await tx.runAsync('DELETE FROM goals');
    await tx.runAsync('DELETE FROM budgets');
    await tx.runAsync('DELETE FROM transactions');
  });
}

/** Exporta todo a CSV de movimientos (separado por punto y coma, para Excel en español). */
export async function exportCsv(db: SQLiteDatabase): Promise<string> {
  const rows = await queryTransactions(db, {});
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const lines = ['Fecha;Tipo;Categoría;Importe;Nota'];
  for (const t of rows) {
    const amount = (t.amountCents / 100).toFixed(2).replace('.', ',');
    lines.push([t.date, t.type === 'income' ? 'Ingreso' : 'Gasto', esc(t.categoryName), amount, esc(t.note)].join(';'));
  }
  return lines.join('\n');
}

