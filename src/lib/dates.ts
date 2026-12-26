const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

const pad = (n: number) => String(n).padStart(2, '0');

/** Fecha local (no UTC) en formato AAAA-MM-DD. */
export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toISO(new Date());
}

export function isValidISO(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Mes en formato AAAA-MM. */
export function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

export function currentMonth(): string {
  return monthOf(todayISO());
}

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function monthStart(ym: string): string {
  return `${ym}-01`;
}

export function daysInMonth(ym: string): number {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function monthEnd(ym: string): string {
  return `${ym}-${pad(daysInMonth(ym))}`;
}

export function monthName(ym: string): string {
  return MESES[Number(ym.slice(5, 7)) - 1];
}

export function monthShort(ym: string): string {
  return MESES_CORTOS[Number(ym.slice(5, 7)) - 1];
}

export function monthLabel(ym: string): string {
  const name = monthName(ym);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${ym.slice(0, 4)}`;
}

export function dayName(iso: string, short = false): string {
  const i = parseISO(iso).getDay();
  return short ? DIAS_CORTOS[i] : DIAS[i];
}

/** "vie 25 dic" */
export function dayLabel(iso: string): string {
  const d = parseISO(iso);
  return `${DIAS_CORTOS[d.getDay()]} ${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`;
}

/** "Hoy", "Ayer" o "vie 25 dic". */
export function relativeDayLabel(iso: string): string {
  const today = todayISO();
  if (iso === today) return 'Hoy';
  if (iso === addDays(today, -1)) return 'Ayer';
  const d = parseISO(iso);
  const year = d.getFullYear() === new Date().getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${dayLabel(iso)}${year}`;
}

export function longDate(iso: string): string {
  const d = parseISO(iso);
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

/** Lunes = 0 ... domingo = 6 */
export function weekdayMonFirst(iso: string): number {
  return (parseISO(iso).getDay() + 6) % 7;
}
