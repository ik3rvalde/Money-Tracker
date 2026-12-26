import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { listCategories, queryTransactions, sumTransactions } from '../../src/db/repo';
import type { Category, Tx, TxFilter, TxType } from '../../src/db/types';
import { useQuery } from '../../src/state/data';
import { useApp } from '../../src/state/settings';
import { currentMonth, monthEnd, monthLabel, monthStart, relativeDayLabel, shiftMonth } from '../../src/lib/dates';
import { parseAmount } from '../../src/lib/money';
import { radius } from '../../src/theme/theme';
import { Icon } from '../../src/ui/Icon';
import { Screen } from '../../src/ui/Screen';
import { TxRow } from '../../src/ui/TxRow';
import { Fab } from '../../src/ui/extras';
import { Button, Card, Chip, EmptyState, ErrorNote, Field, Text } from '../../src/ui/primitives';

type Period = 'month' | 'prev' | '3m' | 'year' | 'all';
const PERIODS: { key: Period; label: string }[] = [
  { key: 'month', label: 'Este mes' },
  { key: 'prev', label: 'Mes pasado' },
  { key: '3m', label: '3 meses' },
  { key: 'year', label: 'Este año' },
  { key: 'all', label: 'Todo' },
];
const PAGE = 80;

function range(p: Period): { from?: string; to?: string } {
  const ym = currentMonth();
  switch (p) {
    case 'month':
      return { from: monthStart(ym), to: monthEnd(ym) };
    case 'prev':
      return { from: monthStart(shiftMonth(ym, -1)), to: monthEnd(shiftMonth(ym, -1)) };
    case '3m':
      return { from: monthStart(shiftMonth(ym, -2)), to: monthEnd(ym) };
    case 'year':
      return { from: `${ym.slice(0, 4)}-01-01`, to: `${ym.slice(0, 4)}-12-31` };
    default:
      return {};
  }
}

export default function Movimientos() {
  const router = useRouter();
  const { theme, money } = useApp();
  const [period, setPeriod] = useState<Period>('month');
  const [type, setType] = useState<TxType | undefined>(undefined);
  const [cats, setCats] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [panel, setPanel] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const minC = min.trim() ? parseAmount(min) : null;
  const maxC = max.trim() ? parseAmount(max) : null;
  const amountError = (min.trim() && minC === null) || (max.trim() && maxC === null) ? 'Escribe cantidades válidas' : minC !== null && maxC !== null && minC > maxC ? 'El mínimo no puede superar al máximo' : null;

  const filter: TxFilter = useMemo(
    () => ({
      ...range(period),
      type,
      categoryIds: cats,
      search,
      sortBy,
      minCents: minC ?? undefined,
      maxCents: maxC ?? undefined,
    }),
    [period, type, cats, search, sortBy, minC, maxC]
  );
  const key = JSON.stringify(filter);

  const categories = useQuery<Category[]>((db) => listCategories(db, { includeArchived: true }), []);
  const list = useQuery(
    async (db) => {
      if (amountError) return { rows: [] as Tx[], sums: { incomeCents: 0, expenseCents: 0, count: 0 } };
      const [rows, sums] = await Promise.all([queryTransactions(db, { ...filter, limit, offset: 0 }), sumTransactions(db, filter)]);
      return { rows, sums };
    },
    [key, limit, amountError]
  );

  const visibleCats = (categories.data ?? []).filter((c) => !type || c.type === type);
  const rows = list.data?.rows ?? [];
  const sums = list.data?.sums;
  const activeFilters = (type ? 1 : 0) + cats.length + (min.trim() ? 1 : 0) + (max.trim() ? 1 : 0) + (sortBy === 'amount' ? 1 : 0);

  const groups = useMemo(() => {
    if (sortBy === 'amount') return [{ date: '', items: rows }];
    const out: { date: string; items: Tx[] }[] = [];
    for (const t of rows) {
      const last = out[out.length - 1];
      if (last && last.date === t.date) last.items.push(t);
      else out.push({ date: t.date, items: [t] });
    }
    return out;
  }, [rows, sortBy]);

  const reset = () => {
    setType(undefined);
    setCats([]);
    setMin('');
    setMax('');
    setSortBy('date');
    setSearch('');
    setPeriod('month');
    setLimit(PAGE);
  };

  return (
    <>
      <Screen title="Movimientos" subtitle={period === 'month' ? monthLabel(currentMonth()) : undefined} refreshing={list.loading && !!list.data} onRefresh={list.reload}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: radius.md, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 14, height: 50 }}>
          <Icon name="magnify" size={20} color={theme.textMuted} />
          <TextInput
            value={search}
            onChangeText={(t) => {
              setSearch(t);
              setLimit(PAGE);
            }}
            placeholder="Buscar por nota o categoría"
            placeholderTextColor={theme.textFaint}
            selectionColor={theme.accent}
            allowFontScaling={false}
            style={{ flex: 1, color: theme.text, fontFamily: 'Inter_500Medium', fontSize: 15 }}
          />
          {search ? <Icon name="close-circle" size={18} color={theme.textFaint} /> : null}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {PERIODS.map((p) => (
            <Chip key={p.key} label={p.label} active={period === p.key} onPress={() => { setPeriod(p.key); setLimit(PAGE); }} />
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'center' }}>
          <Chip label="Todos" active={!type} onPress={() => { setType(undefined); setCats([]); }} />
          <Chip label="Ingresos" active={type === 'income'} color={theme.income} onPress={() => { setType('income'); setCats([]); }} />
          <Chip label="Gastos" active={type === 'expense'} color={theme.expense} onPress={() => { setType('expense'); setCats([]); }} />
          <View style={{ flex: 1 }} />
          <Chip label={activeFilters ? `Filtros · ${activeFilters}` : 'Filtros'} icon="tune-variant" active={panel || activeFilters > 0} onPress={() => setPanel((v) => !v)} />
        </View>

        {panel ? (
          <Card style={{ marginTop: 12, gap: 16 }}>
            <View style={{ gap: 8 }}>
              <Text variant="label" muted>Categorías</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {visibleCats.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    icon={c.icon}
                    color={c.color}
                    active={cats.includes(c.id)}
                    onPress={() => setCats((prev) => (prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]))}
                  />
                ))}
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Field label="Importe mínimo" value={min} onChangeText={setMin} keyboardType="decimal-pad" placeholder="0" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Importe máximo" value={max} onChangeText={setMax} keyboardType="decimal-pad" placeholder="Sin tope" />
              </View>
            </View>
            {amountError ? <Text variant="caption" color={theme.expense}>{amountError}</Text> : null}
            <View style={{ gap: 8 }}>
              <Text variant="label" muted>Ordenar por</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Chip label="Fecha" active={sortBy === 'date'} onPress={() => setSortBy('date')} />
                <Chip label="Importe" active={sortBy === 'amount'} onPress={() => setSortBy('amount')} />
              </View>
            </View>
            <Button label="Quitar filtros" variant="ghost" small onPress={reset} />
          </Card>
        ) : null}

        {sums ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, marginBottom: 4 }}>
            <Text variant="caption" muted>{sums.count} {sums.count === 1 ? 'movimiento' : 'movimientos'}</Text>
            <Text variant="caption">
              <Text variant="caption" color={theme.income}>{money(sums.incomeCents, { sign: true })}</Text>
              <Text variant="caption" muted>{'  ·  '}</Text>
              <Text variant="caption" color={theme.expense}>{money(-sums.expenseCents)}</Text>
            </Text>
          </View>
        ) : null}

        {list.error ? <ErrorNote text={list.error} onRetry={list.reload} /> : null}

        {list.data && rows.length === 0 ? (
          <Card style={{ marginTop: 8 }}>
            <EmptyState
              icon={activeFilters || search || period !== 'month' ? 'filter-off-outline' : 'swap-vertical'}
              title={activeFilters || search ? 'Nada con esos filtros' : 'Aún no hay movimientos'}
              text={activeFilters || search ? 'Prueba a quitar algún filtro o a ampliar el periodo.' : 'Pulsa el botón + para registrar tu primer ingreso o gasto.'}
              action={activeFilters || search ? <Button label="Quitar filtros" variant="secondary" small onPress={reset} /> : undefined}
            />
          </Card>
        ) : null}

        {groups.map((g, gi) => (
          <View key={g.date + gi} style={{ marginTop: 10 }}>
            {g.date ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 }}>
                <Text variant="label" muted>{relativeDayLabel(g.date)}</Text>
                <Text variant="caption" faint>
                  {money(g.items.reduce((a, t) => a + (t.type === 'income' ? t.amountCents : -t.amountCents), 0), { sign: true })}
                </Text>
              </View>
            ) : null}
            <Card padded={false} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              {g.items.map((t, i) => (
                <View key={t.id} style={i > 0 ? { borderTopWidth: 1, borderTopColor: theme.border } : undefined}>
                  <TxRow tx={t} showDate={sortBy === 'amount'} onPress={() => router.push({ pathname: '/movimiento', params: { id: String(t.id) } })} />
                </View>
              ))}
            </Card>
          </View>
        ))}

        {sums && rows.length < sums.count ? (
          <View style={{ marginTop: 16 }}>
            <Button label={`Mostrar más (${sums.count - rows.length})`} variant="secondary" onPress={() => setLimit((l) => l + PAGE)} />
          </View>
        ) : null}
      </Screen>
      <Fab label="Añadir movimiento" onPress={() => router.push('/movimiento')} />
    </>
  );
}

