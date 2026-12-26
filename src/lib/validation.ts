import { MAX_CENTS, parseAmount } from './money';
import { isValidISO } from './dates';

export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorMessage(e: unknown): string {
  if (e instanceof AppError) return e.message;
  if (e instanceof Error && e.message) return `No se pudo completar la operación (${e.message}).`;
  return 'No se pudo completar la operación.';
}

export function requireAmount(raw: string, label = 'La cantidad'): number {
  const cents = parseAmount(raw);
  if (cents === null) throw new AppError(`${label} no es válida. Usa números, por ejemplo 12,50.`);
  if (cents <= 0) throw new AppError(`${label} debe ser mayor que cero.`);
  if (cents > MAX_CENTS) throw new AppError(`${label} es demasiado grande.`);
  return cents;
}

export function requireName(raw: string, label = 'El nombre', max = 30): string {
  const s = raw.trim().replace(/\s+/g, ' ');
  if (!s) throw new AppError(`${label} no puede estar vacío.`);
  if (s.length > max) throw new AppError(`${label} no puede tener más de ${max} caracteres.`);
  return s;
}

export function requireDate(s: string, label = 'La fecha'): string {
  if (!isValidISO(s)) throw new AppError(`${label} no es válida.`);
  return s;
}

export function cleanNote(raw: string): string {
  const s = raw.trim().replace(/\s+/g, ' ');
  if (s.length > 120) throw new AppError('La nota no puede tener más de 120 caracteres.');
  return s;
}
