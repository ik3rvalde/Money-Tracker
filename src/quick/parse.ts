import { addDays, isValidISO, todayISO } from '../lib/dates';
import { MAX_CENTS, parseAmount } from '../lib/money';

export interface QuickEntry {
  type: 'income' | 'expense';
  amountCents: number | null;
  /** null = hoy. */
  date: string | null;
  note: string;
}

const UNITS: Record<string, number> = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25,
  veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
};
const TENS: Record<string, number> = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const HUNDREDS: Record<string, number> = {
  cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700,
  ochocientos: 800, novecientos: 900,
};

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Convierte una secuencia de palabras ("doce", "treinta y cinco", "ciento veinte", "mil") en número. null si no es un número. */
function wordsToNumber(words: string[]): number | null {
  let total = 0;
  let current = 0;
  let seen = false;
  for (const w of words) {
    if (w === 'y') continue;
    if (w in UNITS) current += UNITS[w];
    else if (w in TENS) current += TENS[w];
    else if (w in HUNDREDS) current += HUNDREDS[w];
    else if (w === 'mil') {
      total += (current || 1) * 1000;
      current = 0;
    } else return null;
    seen = true;
  }
  return seen ? total + current : null;
}

const NUM_WORD = new Set([...Object.keys(UNITS), ...Object.keys(TENS), ...Object.keys(HUNDREDS), 'mil']);

/** Busca en el texto una cantidad escrita con palabras y devuelve céntimos y las palabras usadas. */
function amountFromWords(tokens: string[]): { cents: number; used: Set<number> } | null {
  for (let i = 0; i < tokens.length; i++) {
    if (!NUM_WORD.has(tokens[i])) continue;
    let j = i;
    while (j < tokens.length && (NUM_WORD.has(tokens[j]) || (tokens[j] === 'y' && j + 1 < tokens.length && NUM_WORD.has(tokens[j + 1])))) j++;
    const euros = wordsToNumber(tokens.slice(i, j));
    if (euros === null) continue;
    // "un café": solo cuenta como cantidad si va seguido de "euro(s)".
    const onlyOne = tokens.slice(i, j).every((w) => w === 'un' || w === 'uno' || w === 'una' || w === 'y');
    if (onlyOne && tokens[j] !== 'euro' && tokens[j] !== 'euros') continue;
    const used = new Set<number>();
    for (let k = i; k < j; k++) used.add(k);
    let cents = euros * 100;
    let k = j;
    if (tokens[k] === 'euro' || tokens[k] === 'euros') {
      used.add(k);
      k++;
    }
    if ((tokens[k] === 'con' || tokens[k] === 'coma') && k + 1 < tokens.length) {
      let e = k + 1;
      while (e < tokens.length && (NUM_WORD.has(tokens[e]) || tokens[e] === 'y')) e++;
      const dec = wordsToNumber(tokens.slice(k + 1, e));
      if (dec !== null && dec < 100) {
        cents += dec;
        for (let m = k; m < e; m++) used.add(m);
      }
    }
    return { cents, used };
  }
  return null;
}

const INCOME_RE = /\b(cobre|cobro|ingrese|ingreso|nomina|me han pagado|me pagaron|me pagan|recibi|me han dado|me dieron|me ingresaron)\b/;
const FILLER_START = /^(he |hoy |ayer |anteayer |antes de ayer )*(gaste|gastado|pague|pagado|compre|comprado|cobre|cobrado|ingrese|recibi|me han pagado|me pagaron|me han dado|me dieron|un gasto|gasto|ingreso)\b\s*/;

/** Interpreta una frase como "pizza 12,50 ayer" o "he gastado doce euros con cincuenta en el súper". */
export function parseQuick(raw: string): QuickEntry {
  const text = strip(raw.toLowerCase()).replace(/\s+/g, ' ').trim();
  const type: QuickEntry['type'] = INCOME_RE.test(text) ? 'income' : 'expense';

  let date: string | null = null;
  let rest = text;
  if (/\b(anteayer|antes de ayer)\b/.test(rest)) {
    date = addDays(todayISO(), -2);
    rest = rest.replace(/\b(anteayer|antes de ayer)\b/, ' ');
  } else if (/\bayer\b/.test(rest)) {
    date = addDays(todayISO(), -1);
    rest = rest.replace(/\bayer\b/, ' ');
  } else if (/\bhoy\b/.test(rest)) {
    rest = rest.replace(/\bhoy\b/, ' ');
  }

  let cents: number | null = null;
  // 1) "12 euros 50" / "12 euros con 50"
  let m = rest.match(/(\d+)\s*(?:euros?|eur|€)\s*(?:con|y)?\s*(\d{1,2})\b/);
  if (m) {
    cents = Number(m[1]) * 100 + Number(m[2].padStart(2, '0'));
    rest = rest.replace(m[0], ' ');
  } else {
    // 2) "12,50", "1.234,56", "12 €"
    const tokens = [...rest.matchAll(/\d[\d.,]*/g)].map((x) => ({ s: x[0].replace(/[.,]$/, ''), i: x.index ?? 0 }));
    const withCur = tokens.find((t) => new RegExp(`^\\s*(euros?|eur|€)`).test(rest.slice(t.i + t.s.length)));
    const pick = withCur ?? tokens[0];
    if (pick) {
      const v = parseAmount(pick.s);
      if (v !== null) {
        cents = v;
        rest = rest.slice(0, pick.i) + ' ' + rest.slice(pick.i + pick.s.length);
      }
    }
  }
  if (cents === null) {
    // 3) con palabras
    const toks = rest.split(' ').filter(Boolean);
    const w = amountFromWords(toks);
    if (w) {
      cents = w.cents;
      rest = toks.filter((_, i) => !w.used.has(i)).join(' ');
    }
  }
  if (cents !== null && (cents <= 0 || cents > MAX_CENTS)) cents = null;

  rest = rest.replace(/\b(euros?|eur)\b|€/g, ' ').replace(/\s+/g, ' ').trim();
  rest = rest.replace(FILLER_START, '').trim();
  for (let n = 0; n < 3; n++) rest = rest.replace(/^(en|de|del|por|para|a|el|la|los|las|un|una)\s+/, '').trim();
  // Recupera las tildes y mayúsculas del texto original para las palabras que se quedan en la nota.
  const original = raw.trim().split(/\s+/);
  let cursor = 0;
  const words = rest
    .split(' ')
    .filter(Boolean)
    .map((w) => {
      for (let k = cursor; k < original.length; k++) {
        if (strip(original[k].toLowerCase()).replace(/[^\p{L}\p{N}]/gu, '') === w.replace(/[^\p{L}\p{N}]/gu, '')) {
          cursor = k + 1;
          return original[k].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
        }
      }
      return w;
    });
  const joined = words.join(' ');
  const note = joined ? joined.charAt(0).toUpperCase() + joined.slice(1) : '';
  return { type, amountCents: cents, date: date && isValidISO(date) ? date : null, note: note.slice(0, 60) };
}

// ───────────────────────── Tickets ─────────────────────────

export interface ReceiptData {
  amountCents: number | null;
  date: string | null;
  merchant: string | null;
  /** true si el total se ha deducido (no había una línea TOTAL clara). */
  guessed: boolean;
}

const MONEY_RE = /(?<![\d.,])(\d{1,3}(?:[.,]\d{3})*[.,]\d{2}|\d+[.,]\d{2})(?![\d])/g;

function toCents(s: string): number | null {
  const last = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  if (last < 0) return null;
  const whole = s.slice(0, last).replace(/[.,]/g, '');
  const frac = s.slice(last + 1);
  if (!/^\d+$/.test(whole) || !/^\d{2}$/.test(frac)) return null;
  const v = Number(whole) * 100 + Number(frac);
  return v > 0 && v <= MAX_CENTS ? v : null;
}

const amountsIn = (line: string) => [...line.matchAll(MONEY_RE)].map((x) => toCents(x[1])).filter((x): x is number => x !== null);

/** Extrae total, fecha y comercio del texto que devuelve el OCR de un ticket. */
export function parseReceipt(lines: string[]): ReceiptData {
  const L = lines.map((l) => l.trim()).filter(Boolean);
  const plain = L.map((l) => strip(l.toLowerCase()));

  let amount: number | null = null;
  let guessed = false;
  for (let i = 0; i < L.length && amount === null; i++) {
    if (!/\btotal\b/.test(plain[i]) || /sub\s*-?\s*total|total\s*(iva|impuestos)|base|ahorro|descuento|cambio|entregado/.test(plain[i])) continue;
    for (let k = i; k <= Math.min(i + 2, L.length - 1) && amount === null; k++) {
      const a = amountsIn(L[k]);
      if (a.length) amount = a[a.length - 1];
    }
  }
  if (amount === null) {
    const all: number[] = [];
    L.forEach((l, i) => {
      if (/entregado|cambio|efectivo|iva|base|tarjeta|recibido/.test(plain[i])) return;
      all.push(...amountsIn(l));
    });
    if (all.length) {
      amount = Math.max(...all);
      guessed = true;
    }
  }

  let date: string | null = null;
  for (const l of L) {
    const m = l.match(/(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4}|\d{2})\b/);
    if (!m) continue;
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const iso = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (isValidISO(iso) && iso <= todayISO()) {
      date = iso;
      break;
    }
  }

  const merchant = L.find((l) => (l.match(/[A-Za-zÁÉÍÓÚÑáéíóúñ]/g) ?? []).length >= 3 && !/^\d/.test(l) && !/ticket|factura|cif|nif|tel/i.test(l)) ?? null;
  return { amountCents: amount, date, merchant: merchant ? merchant.slice(0, 40) : null, guessed };
}
