import type { SQLiteDatabase } from 'expo-sqlite';

export const DB_NAME = 'money-tracker.db';

interface DefaultCategory {
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
}

/** Categorías de partida. No son movimientos: solo etiquetas que se pueden editar o archivar. */
const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: 'Alimentación', type: 'expense', icon: 'food-apple-outline', color: '#34D399' },
  { name: 'Transporte', type: 'expense', icon: 'car-outline', color: '#60A5FA' },
  { name: 'Vivienda', type: 'expense', icon: 'home-outline', color: '#A78BFA' },
  { name: 'Ocio', type: 'expense', icon: 'gamepad-variant-outline', color: '#F472B6' },
  { name: 'Salud', type: 'expense', icon: 'heart-pulse', color: '#F87171' },
  { name: 'Ropa', type: 'expense', icon: 'tshirt-crew-outline', color: '#FBBF24' },
  { name: 'Suscripciones', type: 'expense', icon: 'autorenew', color: '#2DD4BF' },
  { name: 'Educación', type: 'expense', icon: 'school-outline', color: '#38BDF8' },
  { name: 'Regalos', type: 'expense', icon: 'gift-outline', color: '#FB923C' },
  { name: 'Otros gastos', type: 'expense', icon: 'dots-horizontal-circle-outline', color: '#94A3B8' },
  { name: 'Nómina', type: 'income', icon: 'briefcase-outline', color: '#10B981' },
  { name: 'Ingresos extra', type: 'income', icon: 'cash-plus', color: '#34D399' },
  { name: 'Regalos recibidos', type: 'income', icon: 'gift-outline', color: '#FBBF24' },
  { name: 'Otros ingresos', type: 'income', icon: 'dots-horizontal-circle-outline', color: '#94A3B8' },
];

const MIGRATIONS: string[][] = [
  // v1
  [
    `CREATE TABLE categories (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       name TEXT NOT NULL,
       type TEXT NOT NULL CHECK (type IN ('income','expense')),
       icon TEXT NOT NULL,
       color TEXT NOT NULL,
       archived INTEGER NOT NULL DEFAULT 0,
       sort INTEGER NOT NULL DEFAULT 0
     )`,
    `CREATE TABLE transactions (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       type TEXT NOT NULL CHECK (type IN ('income','expense')),
       amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
       category_id INTEGER NOT NULL REFERENCES categories(id),
       note TEXT NOT NULL DEFAULT '',
       date TEXT NOT NULL,
       created_at TEXT NOT NULL
     )`,
    `CREATE INDEX idx_tx_date ON transactions(date)`,
    `CREATE INDEX idx_tx_category ON transactions(category_id)`,
    `CREATE TABLE budgets (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       category_id INTEGER NOT NULL UNIQUE REFERENCES categories(id),
       limit_cents INTEGER NOT NULL CHECK (limit_cents > 0)
     )`,
    `CREATE TABLE goals (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       name TEXT NOT NULL,
       target_cents INTEGER NOT NULL CHECK (target_cents > 0),
       deadline TEXT,
       color TEXT NOT NULL,
       icon TEXT NOT NULL,
       created_at TEXT NOT NULL,
       completed_at TEXT
     )`,
    `CREATE TABLE goal_entries (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
       amount_cents INTEGER NOT NULL CHECK (amount_cents <> 0),
       date TEXT NOT NULL,
       note TEXT NOT NULL DEFAULT ''
     )`,
    `CREATE INDEX idx_goal_entries_goal ON goal_entries(goal_id)`,
    `CREATE TABLE settings (
       key TEXT PRIMARY KEY,
       value TEXT NOT NULL
     )`,
  ],
  // v2: deudas y préstamos, plantillas de movimientos
  [
    `CREATE TABLE debts (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       person TEXT NOT NULL,
       direction TEXT NOT NULL CHECK (direction IN ('owed_to_me','i_owe')),
       amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
       note TEXT NOT NULL DEFAULT '',
       due TEXT,
       created_at TEXT NOT NULL
     )`,
    `CREATE TABLE debt_payments (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       debt_id INTEGER NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
       amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
       date TEXT NOT NULL
     )`,
    `CREATE INDEX idx_debt_payments_debt ON debt_payments(debt_id)`,
    `CREATE TABLE templates (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       name TEXT NOT NULL,
       type TEXT NOT NULL CHECK (type IN ('income','expense')),
       amount_cents INTEGER,
       category_id INTEGER NOT NULL REFERENCES categories(id),
       note TEXT NOT NULL DEFAULT ''
     )`,
  ],
];

/**
 * Crea o actualiza la base de datos. Se usa tanto al abrir la app como desde el widget,
 * así que tiene que ser segura si se llama varias veces.
 */
export async function migrate(db: SQLiteDatabase): Promise<void> {
  // busy_timeout: si la app y el widget abren la base a la vez, el segundo espera en vez de fallar.
  await db.execAsync('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version >= MIGRATIONS.length) return;

  await db.withExclusiveTransactionAsync(async (tx) => {
    // Otro proceso pudo terminar la migración mientras esperábamos el bloqueo.
    const cur = await tx.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    version = cur?.user_version ?? version;
    for (let v = version; v < MIGRATIONS.length; v++) {
      for (const sql of MIGRATIONS[v]) await tx.execAsync(sql);
      if (v === 0) {
        let i = 0;
        for (const c of DEFAULT_CATEGORIES) {
          await tx.runAsync(
            'INSERT INTO categories (name, type, icon, color, archived, sort) VALUES (?, ?, ?, ?, 0, ?)',
            [c.name, c.type, c.icon, c.color, i++]
          );
        }
      }
    }
    await tx.execAsync(`PRAGMA user_version = ${MIGRATIONS.length}`);
  });
}
