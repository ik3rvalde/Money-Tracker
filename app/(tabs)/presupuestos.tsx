import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { budgetStatuses } from '../../src/db/repo';
import { useQuery } from '../../src/state/data';
import { useApp } from '../../src/state/settings';
import { currentMonth } from '../../src/lib/dates';
import { percent } from '../../src/lib/money';
import { Screen } from '../../src/ui/Screen';
import { CategoryBadge } from '../../src/ui/TxRow';
import { Fab, MonthSwitcher } from '../../src/ui/extras';
import { Button, Card, EmptyState, ErrorNote, FadeIn, ProgressBar, Text } from '../../src/ui/primitives';

export default function Presupuestos() {
  const router = useRouter();
  const { theme, money } = useApp();
  const [ym, setYm] = useState(currentMonth());
  const q = useQuery((db) => budgetStatuses(db, ym), [ym]);
  const list = q.data ?? [];
  const totalLimit = list.reduce((a, b) => a + b.limitCents, 0);
  const totalSpent = list.reduce((a, b) => a + b.spentCents, 0);
  const left = totalLimit - totalSpent;

  return (
    <>
      <Screen title="Presupuestos" refreshing={q.loading && !!q.data} onRefresh={q.reload}>
        <MonthSwitcher ym={ym} onChange={setYm} maxYm={currentMonth()} />
        {q.error ? <ErrorNote text={q.error} onRetry={q.reload} /> : null}

        {q.data && list.length === 0 ? (
          <Card style={{ marginTop: 16 }}>
            <EmptyState
              icon="chart-donut"
              title="Pon un límite a tus gastos"
              text="Elige una categoría, como Alimentación u Ocio, y fija cuánto quieres gastar al mes. Verás cuánto te queda en cada una."
              action={<Button label="Crear presupuesto" onPress={() => router.push('/presupuesto')} />}
            />
          </Card>
        ) : null}

        {list.length > 0 ? (
          <>
            <FadeIn style={{ marginTop: 16 }}>
              <Card style={{ gap: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <View style={{ gap: 4 }}>
                    <Text variant="label" muted>{left >= 0 ? 'Te queda' : 'Te has pasado'}</Text>
                    <Text variant="title" color={left >= 0 ? theme.text : theme.expense}>{money(Math.abs(left))}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Text variant="caption" muted>Gastado {money(totalSpent, { round: true })}</Text>
                    <Text variant="caption" faint>de {money(totalLimit, { round: true })}</Text>
                  </View>
                </View>
                <ProgressBar value={percent(totalSpent, totalLimit)} color={totalSpent > totalLimit ? theme.expense : theme.accent} height={10} />
              </Card>
            </FadeIn>

            <View style={{ gap: 12, marginTop: 16 }}>
              {list.map((b, i) => {
                const ratio = percent(b.spentCents, b.limitCents);
                const over = b.spentCents > b.limitCents;
                const near = !over && ratio >= 0.8;
                const color = over ? theme.expense : near ? theme.warning : b.categoryColor;
                return (
                  <FadeIn key={b.id} delay={60 + i * 50}>
                    <Card onPress={() => router.push({ pathname: '/presupuesto', params: { categoryId: String(b.categoryId) } })} style={{ gap: 14 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <CategoryBadge icon={b.categoryIcon} color={b.categoryColor} />
                        <View style={{ flex: 1 }}>
                          <Text variant="heading" numberOfLines={1}>{b.categoryName}</Text>
                          <Text variant="caption" muted>{money(b.spentCents)} de {money(b.limitCents)}</Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text variant="amount" color={over ? theme.expense : theme.text}>{Math.round((b.spentCents / b.limitCents) * 100)} %</Text>
                        </View>
                      </View>
                      <ProgressBar value={ratio} color={color} />
                      <Text variant="caption" color={over ? theme.expense : near ? theme.warning : theme.textMuted}>
                        {over ? `Excedido en ${money(b.spentCents - b.limitCents)}` : `Quedan ${money(b.limitCents - b.spentCents)}`}
                      </Text>
                    </Card>
                  </FadeIn>
                );
              })}
            </View>
          </>
        ) : null}
      </Screen>
      <Fab label="Nuevo presupuesto" onPress={() => router.push('/presupuesto')} />
    </>
  );
}
