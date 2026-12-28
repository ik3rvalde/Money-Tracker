import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AreaChart } from '../../src/charts/AreaChart';
import { BarChart } from '../../src/charts/BarChart';
import { Donut } from '../../src/charts/Donut';
import { change, loadBreakdown, loadStats } from '../../src/features/stats';
import { useQuery } from '../../src/state/data';
import { useApp } from '../../src/state/settings';
import { monthLabel, monthName, monthShort } from '../../src/lib/dates';
import { percent } from '../../src/lib/money';
import { Icon } from '../../src/ui/Icon';
import { Screen } from '../../src/ui/Screen';
import { CategoryBadge } from '../../src/ui/TxRow';
import { Button, Card, Chip, EmptyState, ErrorNote, FadeIn, PressScale, SectionTitle, Segmented, Text } from '../../src/ui/primitives';
import type { TxType } from '../../src/db/types';

function Delta({ pct, goodWhenUp }: { pct: number | null; goodWhenUp: boolean }) {
  const { theme } = useApp();
  if (pct === null) return <Text variant="caption" faint>Sin mes anterior para comparar</Text>;
  if (pct === 0) return <Text variant="caption" muted>Igual que el mes anterior</Text>;
  const up = pct > 0;
  const good = up === goodWhenUp;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Icon name={up ? 'arrow-up' : 'arrow-down'} size={14} color={good ? theme.income : theme.expense} />
      <Text variant="caption" color={good ? theme.income : theme.expense}>{Math.abs(pct)} % vs. mes anterior</Text>
    </View>
  );
}

export default function Estadisticas() {
  const router = useRouter();
  const { theme, money } = useApp();
  const [months, setMonths] = useState(6);
  const [sel, setSel] = useState<number | null>(null);
  const [type, setType] = useState<TxType>('expense');
  const [slice, setSlice] = useState<string | null>(null);

  const stats = useQuery((db) => loadStats(db, months), [months]);
  const data = stats.data;
  const idx = sel !== null && data && sel < data.series.length ? sel : data ? data.series.length - 1 : 0;
  const month = data?.series[idx];
  const before = data ? (idx > 0 ? data.series[idx - 1] : data.previous) : null;

  const breakdown = useQuery((db) => (month ? loadBreakdown(db, type, month.ym) : Promise.resolve([])), [month?.ym, type]);
  const cats = breakdown.data ?? [];
  const total = cats.reduce((a, c) => a + c.totalCents, 0);

  useEffect(() => setSlice(null), [type, month?.ym]);

  const hasAny = !!data && data.series.some((m) => m.incomeCents > 0 || m.expenseCents > 0);
  const net = month ? month.incomeCents - month.expenseCents : 0;
  const rate = month && month.incomeCents > 0 ? Math.round((net / month.incomeCents) * 100) : null;
  const active = data ? data.series.filter((m) => m.expenseCents > 0) : [];
  const avgExpense = active.length ? Math.round(active.reduce((a, m) => a + m.expenseCents, 0) / active.length) : 0;
  const bestMonth = data && hasAny ? [...data.series].sort((a, b) => b.incomeCents - b.expenseCents - (a.incomeCents - a.expenseCents))[0] : null;
  const picked = cats.find((c) => c.categoryId === Number(slice));

  return (
    <Screen title="Estadísticas" refreshing={stats.loading && !!data} onRefresh={stats.reload}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
        <Chip label="6 meses" active={months === 6} onPress={() => { setMonths(6); setSel(null); }} />
        <Chip label="12 meses" active={months === 12} onPress={() => { setMonths(12); setSel(null); }} />
      </View>
      {stats.error ? <ErrorNote text={stats.error} onRetry={stats.reload} /> : null}

      {data && !hasAny ? (
        <Card style={{ marginTop: 12 }}>
          <EmptyState icon="chart-areaspline" title="Aún no hay datos que mostrar" text="Cuando registres movimientos aparecerán aquí la evolución de tu saldo, tus ingresos y gastos por mes y el reparto por categorías." />
        </Card>
      ) : null}

      {data && hasAny && month ? (
        <>
          <FadeIn>
            <SectionTitle title="Evolución del saldo" />
            <Card>
              <AreaChart data={data.evolution.map((e) => ({ label: monthShort(e.ym), value: e.balanceCents }))} />
            </Card>
          </FadeIn>

          <FadeIn delay={80}>
            <SectionTitle title="Ingresos y gastos" />
            <Card style={{ gap: 16 }}>
              <BarChart data={data.series.map((m) => ({ label: monthShort(m.ym), a: m.incomeCents, b: m.expenseCents }))} selected={idx} onSelect={setSel} />
              <View style={{ gap: 12, paddingTop: 4 }}>
                <Text variant="heading">{monthLabel(month.ym)}</Text>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.income }} />
                      <Text variant="caption" muted>Ingresos</Text>
                    </View>
                    <Text variant="amount" numberOfLines={1} adjustsFontSizeToFit>{money(month.incomeCents)}</Text>
                    <Delta pct={before ? change(month.incomeCents, before.incomeCents) : null} goodWhenUp />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.expense }} />
                      <Text variant="caption" muted>Gastos</Text>
                    </View>
                    <Text variant="amount" numberOfLines={1} adjustsFontSizeToFit>{money(month.expenseCents)}</Text>
                    <Delta pct={before ? change(month.expenseCents, before.expenseCents) : null} goodWhenUp={false} />
                  </View>
                </View>
              </View>
            </Card>
          </FadeIn>

          <FadeIn delay={140}>
            <SectionTitle title={`Reparto en ${monthName(month.ym)}`} />
            <Card style={{ gap: 18 }}>
              <Segmented value={type} onChange={setType} options={[{ value: 'expense', label: 'Gastos', color: theme.expense }, { value: 'income', label: 'Ingresos', color: theme.income }]} />
              {cats.length === 0 ? (
                <Text variant="small" muted style={{ textAlign: 'center', paddingVertical: 20 }}>Sin {type === 'expense' ? 'gastos' : 'ingresos'} este mes.</Text>
              ) : (
                <>
                  <Donut
                    slices={cats.map((c) => ({ key: String(c.categoryId), value: c.totalCents, color: c.color }))}
                    selected={slice}
                    center={
                      <>
                        <Text variant="caption" muted numberOfLines={1}>{picked ? picked.name : 'Total'}</Text>
                        <Text variant="heading" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 19 }}>{money(picked ? picked.totalCents : total, { round: true })}</Text>
                        {picked ? <Text variant="caption" faint>{Math.round(percent(picked.totalCents, total) * 100)} %</Text> : null}
                      </>
                    }
                  />
                  <View style={{ gap: 2 }}>
                    {cats.map((c) => {
                      const on = slice === String(c.categoryId);
                      return (
                        <PressScale key={c.categoryId} onPress={() => setSlice(on ? null : String(c.categoryId))}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, opacity: slice && !on ? 0.5 : 1 }}>
                            <CategoryBadge icon={c.icon} color={c.color} size={38} />
                            <View style={{ flex: 1 }}>
                              <Text variant="small" numberOfLines={1}>{c.name}</Text>
                              <Text variant="caption" faint>{c.count} {c.count === 1 ? 'movimiento' : 'movimientos'}</Text>
                            </View>
                            <View style={{ alignItems: 'flex-end' }}>
                              <Text variant="amount" style={{ fontSize: 14.5 }}>{money(c.totalCents)}</Text>
                              <Text variant="caption" faint>{Math.round(percent(c.totalCents, total) * 100)} %</Text>
                            </View>
                          </View>
                        </PressScale>
                      );
                    })}
                  </View>
                </>
              )}
            </Card>
          </FadeIn>

          <FadeIn delay={200}>
            <SectionTitle title="En resumen" />
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="small" muted>Ahorro de {monthName(month.ym)}</Text>
                <Text variant="small" color={net >= 0 ? theme.income : theme.expense}>{money(net, { sign: true })}{rate !== null ? ` (${rate} %)` : ''}</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="small" muted>Gasto medio mensual</Text>
                <Text variant="small">{money(avgExpense)}</Text>
              </View>
              {bestMonth ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="small" muted>Mejor mes del periodo</Text>
                  <Text variant="small">{monthLabel(bestMonth.ym).split(' ')[0]} · {money(bestMonth.incomeCents - bestMonth.expenseCents, { sign: true })}</Text>
                </View>
              ) : null}
            </Card>
          </FadeIn>
          <FadeIn delay={260}>
            <View style={{ marginTop: 16 }}>
              <Button label="Comparar meses o años" icon="swap-horizontal" variant="secondary" onPress={() => router.push('/comparar')} />
            </View>
          </FadeIn>
        </>
      ) : null}
    </Screen>
  );
}
