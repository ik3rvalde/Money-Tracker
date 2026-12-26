export type CurrencyCode = 'EUR' | 'USD' | 'GBP' | 'MXN' | 'ARS' | 'COP' | 'CLP' | 'PEN' | 'BRL' | 'CHF';

export interface Currency {
  code: CurrencyCode;
  symbol: string;
  name: string;
  /** El símbolo va delante de la cifra ($ 10) o detrás (10 €). */
  before: boolean;
}

export const CURRENCIES: Currency[] = [
  { code: 'EUR', symbol: '€', name: 'Euro', before: false },
  { code: 'USD', symbol: '$', name: 'Dólar estadounidense', before: true },
  { code: 'GBP', symbol: '£', name: 'Libra esterlina', before: true },
  { code: 'CHF', symbol: 'CHF', name: 'Franco suizo', before: false },
  { code: 'MXN', symbol: '$', name: 'Peso mexicano', before: true },
  { code: 'ARS', symbol: '$', name: 'Peso argentino', before: true },
  { code: 'COP', symbol: '$', name: 'Peso colombiano', before: true },
  { code: 'CLP', symbol: '$', name: 'Peso chileno', before: true },
  { code: 'PEN', symbol: 'S/', name: 'Sol peruano', before: true },
  { code: 'BRL', symbol: 'R$', name: 'Real brasileño', before: true },
];

export const MAX_CENTS = 99_999_999_999; // 999.999.999,99

export function currencyOf(code: string): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

function group(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Cifra con separadores españoles, sin símbolo. Siempre con dos decimales salvo que se pida lo contrario. */
export function formatNumber(cents: number, decimals = true): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  const body = decimals ? `${group(String(whole))},${frac}` : group(String(abs % 100 >= 50 ? whole + 1 : whole));
  return neg && abs !== 0 ? `-${body}` : body;
}

export interface FormatOptions {
  /** Muestra + en los positivos. */
  sign?: boolean;
  /** Sin decimales (para sitios estrechos). */
  round?: boolean;
}

export function formatMoney(cents: number, code: string, opts: FormatOptions = {}): string {
  const cur = currencyOf(code);
  const n = formatNumber(cents, !opts.round);
  const signed = opts.sign && cents > 0 ? `+${n}` : n;
  const neg = signed.startsWith('-');
  const digits = neg ? signed.slice(1) : signed;
  const prefix = neg ? '-' : '';
  return cur.before ? `${prefix}${cur.symbol}${digits}` : `${prefix}${digits} ${cur.symbol}`;
}

/** Versión compacta: 1,2 mil / 3,4 M. */
export function formatCompact(cents: number): string {
  const v = Math.abs(cents) / 100;
  const s = cents < 0 ? '-' : '';
  if (v >= 1_000_000) return `${s}${(v / 1_000_000).toFixed(1).replace('.', ',')} M`;
  if (v >= 10_000) return `${s}${Math.round(v / 1000)} mil`;
  if (v >= 1_000) return `${s}${(v / 1000).toFixed(1).replace('.', ',')} mil`;
  return `${s}${Math.round(v)}`;
}

/**
 * Convierte lo que escribe la persona ("12,50", "1.250,5", "3.2") en céntimos.
 * Devuelve null si no es una cantidad válida. No usa decimales de coma flotante.
 */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/\s/g, '');
  if (!s) return null;
  if (!/^[0-9.,]+$/.test(s)) return null;

  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  let decimalSep: ',' | '.' | null = null;
  if (lastComma >= 0 && lastDot >= 0) {
    decimalSep = lastComma > lastDot ? ',' : '.';
  } else if (lastComma >= 0) {
    decimalSep = ',';
  } else if (lastDot >= 0) {
    // "1.500" se lee como mil quinientos; "3.5" o "3.25" como decimales.
    const after = s.length - lastDot - 1;
    const dots = (s.match(/\./g) ?? []).length;
    decimalSep = dots === 1 && after !== 3 ? '.' : null;
  }

  let whole = s;
  let frac = '';
  if (decimalSep) {
    if (s.split(decimalSep).length > 2) return null;
    const idx = s.lastIndexOf(decimalSep);
    whole = s.slice(0, idx);
    frac = s.slice(idx + 1);
  }
  whole = whole.replace(/[.,]/g, '');
  if (frac.length > 2 || /[.,]/.test(frac)) return null;
  if (whole === '' && frac === '') return null;
  if (whole.length > 11) return null;

  const cents = Number(whole || '0') * 100 + Number(frac.padEnd(2, '0') || '0');
  if (!Number.isFinite(cents) || cents > MAX_CENTS) return null;
  return cents;
}

/** Texto editable a partir de céntimos ("1250,50"), para rellenar formularios al editar. */
export function centsToInput(cents: number): string {
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return frac === 0 ? String(whole) : `${whole},${String(frac).padStart(2, '0')}`;
}

export function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(1, part / total));
}
