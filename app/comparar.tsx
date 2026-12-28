import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { loadComparison, type CompareMode } from '../src/features/compare';
import { useQuery } from '../src/state/data';
import { useApp } from '../src/state/settings';
import { currentMonth, monthLabel, shiftMonth } from '../src/lib/dates';
import { Icon } from '../src/ui/Icon';
import { Screen } from '../src/ui/Screen';
import { MonthSwitcher } from '../src/ui/extras';
import { CategoryBadge } from '../src/ui/TxRow';
import { Card, ErrorNote, FadeIn, IconButton, SectionTitle, Segmented, Text } from '../src/ui/primitives';

function YearSwitcher({ year, onChange, max }: { year: number; onChange: (y: number) => void; max: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <IconButton icon="chevron-left" label="Año anterior" size={40} onPress={() => onChange(year - 1)} />
      <Text variant="heading">{year}</Text>
      <View style={{ opacity: year >= max ? 0.3 : 1 }} pointerEvents={year >= max ? 'none' : 'auto'}>
        <IconButton icon="chevron-right" label="Año siguiente" size={40} onPress={() => onChange(year + 1)} />
      </View>
    </View>
  );
}

function Delta({ cents, goodWhenUp }: { cents: number; goodWhenUp: boolean }) {
  const { theme, money } = useApp();
  if (cents === 0) return <Text variant="caption" muted>Sin cambios</Text>;
  const good = cents > 0 === goodWhenUp;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Icon name={cents > 0 ? 'arrow-up' : 'arrow-down'} size={13} color={good ? theme.income : theme.expense} />
      <Text variant="caption" color={good ? theme.income : theme.expense}>{money(Math.abs(cents), { round: Math.abs(cents) >= 100000 })}</Text>
    </View>
  );
}

export default function Comparar() {
  const router = useRouter();
  const { theme, money } = useApp();
  const nowYm = currentMonth();
  const nowYear = Number(nowYm.slice(0, 4));
  const [mode, setMode] = useState<CompareMode>('month');
  const [ma, setMa] = useState(shiftMonth(nowYm, -1));
  const [mb, setMb] = useState(nowYm);
  const [ya, setYa] = useState(nowYear - 1);
  const [yb, setYb] = useState(nowYear);

  const keyA = mode === 'month' ? ma : String(ya);
  const keyB = mode === 'month' ? mb : String(yb);
  const q = useQuery((db) => loadComparison(db, mode, keyA, keyB), [mode, keyA, keyB]);
  const c = q.data;
  const label = (k: string) => (mode === 'month' ? monthLabel(k) : k);
  const netA = c ? c.a.incomeCents - c.a.expenseCents : 0;
  const netB = c ? c.b.incomeCents - c.b.expenseCents : 0;

  return (
    <Screen title="Comparar" subtitle="Dos periodos frente a frente" tabs={false} right={<IconButton icon="chevron-left" label="Volver" onPress={() => router.back()} />}>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'month', label: 'Meses' }, { value: 'year', label: 'Años' }]} />

      <Card style={{ marginTop: 14, gap: 6 }}>
        <Text variant="label" muted>Periodo A</Text>
        {mode === 'month' ? <MonthSwitcher ym={ma} onChange={setMa} maxYm={nowYm} /> : <YearSwitcher year={ya} onChange={setYa} max={nowYear} />}
        <View style={{ height: 1, backgroundColor: theme.border, marginVertical: 6 }} />
        <Text variant="label" muted>Periodo B</Text>
        {mode === 'month' ? <MonthSwitcher ym={mb} onChange={setMb} maxYm={nowYm} /> : <YearSwitcher year={yb} onChange={setYb} max={nowYear} />}
      </Card>

      {q.error ? <ErrorNote text={q.error} onRetry={q.reload} /> : null}

      {c ? (
        <>
          <FadeIn>
            <SectionTitle title="Resumen" />
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row' }}>
                <View style={{ flex: 1.1 }} />
                <Text variant="label" muted style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>{label(keyA)}</Text>
                <Text variant="label" muted style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>{label(keyB)}</Text>
              </View>
              {[
                { name: 'Ingresos', a: c.a.incomeCents, b: c.b.incomeCents, up: true },
                { name: 'Gastos', a: c.a.expenseCents, b: c.b.expenseCents, up: false },
                { name: 'Balance', a: netA, b: netB, up: true },
              ].map((r) => (
                <View key={r.name} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text variant="small" style={{ flex: 1.1 }}>{r.name}</Text>
                    <Text variant="small" muted style={{ flex: 1, textAlign: 'right' }} numberOfLines={1} adjustsFontSizeToFit>{money(r.a, { round: true })}</Text>
                    <Text variant="small" style={{ flex: 1, textAlign: 'right' }} numberOfLines={1} adjustsFontSizeToFit>{money(r.b, { round: true })}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Delta cents={r.b - r.a} goodWhenUp={r.up} />
                  </View>
                </View>
              ))}
            </Card>
          </FadeIn>

          <FadeIn delay={120}>
            <SectionTitle title="Gastos por categoría" />
            {c.rows.length === 0 ? (
              <Text variant="small" muted>No hay gastos en ninguno de los dos periodos.</Text>
            ) : (
              <Card padded={false} style={{ paddingHorizontal: 16 }}>
                {c.rows.map((r, i) => (
                  <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: theme.border }}>
                    <CategoryBadge icon={r.icon} color={r.color} size={38} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="small" numberOfLines={1}>{r.name}</Text>
                      <Text variant="caption" muted numberOfLines={1}>{money(r.a, { round: true })} → {money(r.b, { round: true })}</Text>
                    </View>
                    <Delta cents={r.diff} goodWhenUp={false} />
                  </View>
                ))}
              </Card>
            )}
          </FadeIn>
        </>
      ) : null}
    </Screen>
  );
}
