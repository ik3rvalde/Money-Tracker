export type AccentKey = 'emerald' | 'teal' | 'sky' | 'amber' | 'violet';
export type ThemeMode = 'dark' | 'black';

export const ACCENTS: Record<AccentKey, { name: string; main: string; bright: string }> = {
  emerald: { name: 'Esmeralda', main: '#10B981', bright: '#34D399' },
  teal: { name: 'Turquesa', main: '#14B8A6', bright: '#2DD4BF' },
  sky: { name: 'Azul', main: '#38A3F5', bright: '#7CC4FA' },
  amber: { name: 'Ámbar', main: '#F5A524', bright: '#FBC15E' },
  violet: { name: 'Violeta', main: '#8B7CF6', bright: '#B1A7FA' },
};

export interface Theme {
  mode: ThemeMode;
  bg: string;
  surface: string;
  surface2: string;
  surface3: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  accentBright: string;
  accentSoft: string;
  onAccent: string;
  income: string;
  expense: string;
  warning: string;
  overlay: string;
}

/** Aplica transparencia a un color #RRGGBB. */
export function alpha(hex: string, a: number): string {
  const n = Math.round(Math.max(0, Math.min(1, a)) * 255);
  return `${hex}${n.toString(16).padStart(2, '0')}`;
}

export function buildTheme(mode: ThemeMode, accentKey: string): Theme {
  const a = ACCENTS[accentKey as AccentKey] ?? ACCENTS.emerald;
  const black = mode === 'black';
  return {
    mode,
    bg: black ? '#000000' : '#090B0A',
    surface: black ? '#0A0D0C' : '#111514',
    surface2: black ? '#111513' : '#181D1B',
    surface3: black ? '#181D1B' : '#1F2523',
    border: black ? '#1A201E' : '#222927',
    text: '#EEF3F0',
    textMuted: '#93A19B',
    textFaint: '#5E6B66',
    accent: a.main,
    accentBright: a.bright,
    accentSoft: alpha(a.main, 0.14),
    onAccent: '#04130D',
    income: '#34D399',
    expense: '#F0766B',
    warning: '#F5B544',
    overlay: 'rgba(0,0,0,0.62)',
  };
}

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

export const fonts = {
  display: 'Sora_700Bold',
  heading: 'Sora_600SemiBold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
};

export const CATEGORY_COLORS = [
  '#34D399', '#2DD4BF', '#60A5FA', '#A78BFA', '#F472B6', '#F87171', '#FB923C', '#FBBF24', '#38BDF8', '#94A3B8',
];
