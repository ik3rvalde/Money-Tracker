import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { getBalance, listDebts, listGoals } from '../../src/db/repo';
import { useQuery } from '../../src/state/data';
import { useApp } from '../../src/state/settings';
import { alpha } from '../../src/theme/theme';
import { deadlineInfo } from '../../src/features/goals';
import { percent } from '../../src/lib/money';
import { Icon } from '../../src/ui/Icon';
import { Screen } from '../../src/ui/Screen';
import { Fab } from '../../src/ui/extras';
import { Button, Card, EmptyState, ErrorNote, FadeIn, ProgressBar, Text } from '../../src/ui/primitives';

export default function Ahorros() {
  const router = useRouter();
  const { theme, money } = useApp();
  const q = useQuery(async (db) => ({ goals: await listGoals(db), balance: await getBalance(db), debts: await listDebts(db) }), []);
  const openDebts = (q.data?.debts ?? []).filter((d) => d.paidCents < d.amountCents);
  const owedToMe = openDebts.filter((d) => d.direction === 'owed_to_me').reduce((a, d) => a + d.amountCents - d.paidCents, 0);
  const iOwe = openDebts.filter((d) => d.direction === 'i_owe').reduce((a, d) => a + d.amountCents - d.paidCents, 0);
  const goals = q.data?.goals ?? [];
  const active = goals.filter((g) => !g.completedAt);
  const saved = goals.reduce((a, g) => a + g.savedCents, 0);
  const target = active.reduce((a, g) => a + g.targetCents, 0);
  const savedActive = active.reduce((a, g) => a + Math.min(g.savedCents, g.targetCents), 0);

  return (
    <>
      <Screen title="Ahorros" refreshing={q.loading && !!q.data} onRefresh={q.reload}>
        {q.error ? <ErrorNote text={q.error} onRetry={q.reload} /> : null}

        {q.data && goals.length === 0 ? (
          <Card>
            <EmptyState
              icon="piggy-bank-outline"
              title="Crea tu primer objetivo"
              text="Un viaje, un fondo de emergencia, un móvil nuevo. Ponle una cantidad y ve apartando dinero para verlo crecer."
              action={<Button label="Nuevo objetivo" onPress={() => router.push('/meta')} />}
            />
          </Card>
        ) : null}

        {goals.length > 0 ? (
          <>
            <FadeIn>
              <Card style={{ gap: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <View style={{ gap: 4 }}>
                    <Text variant="label" muted>Total ahorrado</Text>
                    <Text variant="title">{money(saved)}</Text>
                  </View>
                  {target > 0 ? <Text variant="caption" muted>{Math.round(percent(savedActive, target) * 100)} % de {money(target, { round: true })}</Text> : null}
                </View>
                {target > 0 ? <ProgressBar value={percent(savedActive, target)} color={theme.accent} height={10} /> : null}
                <Text variant="caption" faint>Disponible para apartar: {money(Math.max(0, q.data?.balance.availableCents ?? 0))}</Text>
              </Card>
            </FadeIn>

            <View style={{ gap: 12, marginTop: 16 }}>
              {goals.map((g, i) => {
                const ratio = percent(g.savedCents, g.targetCents);
                const info = deadlineInfo(g);
                return (
                  <FadeIn key={g.id} delay={60 + i * 50}>
                    <Card onPress={() => router.push({ pathname: '/meta-detalle', params: { id: String(g.id) } })} style={{ gap: 14 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: alpha(g.color, 0.16), alignItems: 'center', justifyContent: 'center' }}>
                          <Icon name={g.completedAt ? 'check-bold' : g.icon} size={24} color={g.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text variant="heading" numberOfLines={1}>{g.name}</Text>
                          {info ? <Text variant="caption" muted>{info}</Text> : null}
                        </View>
                        <Text variant="amount" color={g.completedAt ? theme.income : theme.text}>{Math.round(ratio * 100)} %</Text>
                      </View>
                      <ProgressBar value={ratio} color={g.completedAt ? theme.income : g.color} />
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text variant="caption" muted>{money(g.savedCents)}</Text>
                        <Text variant="caption" faint>{money(g.targetCents)}</Text>
                      </View>
                    </Card>
                  </FadeIn>
                );
              })}
            </View>
          </>
        ) : null}

        {q.data ? (
          <FadeIn delay={120}>
            <Card onPress={() => router.push('/deudas')} style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: theme.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="handshake-outline" size={24} color={theme.accentBright} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="heading">Deudas y préstamos</Text>
                <Text variant="caption" muted numberOfLines={1}>
                  {openDebts.length === 0 ? 'Apunta lo que te deben o debes' : `Te deben ${money(owedToMe, { round: true })} · Debes ${money(iOwe, { round: true })}`}
                </Text>
              </View>
              <Icon name="chevron-right" size={22} color={theme.textFaint} />
            </Card>
          </FadeIn>
        ) : null}
      </Screen>
      <Fab label="Nuevo objetivo" onPress={() => router.push('/meta')} />
    </>
  );
}
