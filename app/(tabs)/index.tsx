import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MiniBars } from '../../src/charts/MiniBars';
import { loadHome } from '../../src/features/home';
import { useQuery } from '../../src/state/data';
import { useApp } from '../../src/state/settings';
import { alpha, radius } from '../../src/theme/theme';
import { Icon } from '../../src/ui/Icon';
import { AnimatedMoney } from '../../src/ui/AnimatedMoney';
import { Screen } from '../../src/ui/Screen';
import { TxRow } from '../../src/ui/TxRow';
import { Button, Card, EmptyState, ErrorNote, FadeIn, IconButton, ProgressBar, SectionTitle, Text } from '../../src/ui/primitives';
import { dayName, monthLabel, todayISO, parseISO } from '../../src/lib/dates';
import { formatCompact, percent } from '../../src/lib/money';

function Stat({ icon, label, cents, color }: { icon: string; label: string; cents: number; color: string }) {
  const { money } = useApp();
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: alpha(color, 0.18), alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={14} color={color} />
        </View>
        <Text variant="caption" muted>{label}</Text>
      </View>
      <Text variant="amount" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 15 }}>{money(cents, { round: Math.abs(cents) >= 1_000_000 })}</Text>
    </View>
  );
}

export default function Inicio() {
  const router = useRouter();
  const { theme, money } = useApp();
  const q = useQuery(loadHome, []);
  const d = q.data;
  const today = todayISO();
  const dateLine = `${dayName(today)} ${parseISO(today).getDate()}`;

  return (
    <Screen
      subtitle={dateLine}
      title="Money Tracker"
      right={<IconButton icon="cog-outline" label="Ajustes" onPress={() => router.push('/ajustes')} />}
      refreshing={q.loading && !!d}
      onRefresh={q.reload}
    >
      {q.error ? <ErrorNote text={q.error} onRetry={q.reload} /> : null}
      {!d && !q.error ? <View style={{ height: 240 }} /> : null}
      {d ? (
        <>
          <FadeIn>
            <View style={{ borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: alpha(theme.accent, 0.35) }}>
              <LinearGradient colors={[alpha(theme.accent, 0.28), theme.surface, theme.surface]} locations={[0, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 22, gap: 18 }}>
                <View style={{ gap: 6 }}>
                  <Text variant="label" muted>Saldo disponible</Text>
                  <AnimatedMoney cents={d.balance.availableCents} variant="display" color={d.balance.availableCents < 0 ? theme.expense : theme.text} />
                </View>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Stat icon="arrow-bottom-left" label="Ingresos" cents={d.month.incomeCents} color={theme.income} />
                  <Stat icon="arrow-top-right" label="Gastos" cents={d.month.expenseCents} color={theme.expense} />
                  <Stat icon="piggy-bank-outline" label="En ahorros" cents={d.balance.savedCents} color={theme.accentBright} />
                </View>
              </LinearGradient>
            </View>
          </FadeIn>

          <FadeIn delay={80} style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
            <Button label="Ingreso" icon="plus" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/movimiento', params: { tipo: 'income' } })} />
            <Button label="Gasto" icon="minus" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/movimiento', params: { tipo: 'expense' } })} />
          </FadeIn>

          {d.txCount === 0 ? (
            <FadeIn delay={140}>
              <Card style={{ marginTop: 18 }}>
                <EmptyState
                  icon="wallet-outline"
                  title="Empieza por tu primer movimiento"
                  text="Registra un ingreso o un gasto y aquí verás tu saldo, tus gráficos y tu resumen del mes. Si ya tienes dinero ahorrado, indícalo como saldo inicial en Ajustes."
                  action={<Button label="Saldo inicial" variant="secondary" small onPress={() => router.push('/ajustes')} />}
                />
              </Card>
            </FadeIn>
          ) : (
            <>
              <FadeIn delay={140}>
                <SectionTitle title={`Resumen de ${monthLabel(d.ym).split(' ')[0].toLowerCase()}`} />
                <Card style={{ gap: 16 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <View style={{ gap: 4 }}>
                      <Text variant="caption" muted>Ahorro del mes</Text>
                      <Text variant="heading" color={d.netCents >= 0 ? theme.income : theme.expense} style={{ fontSize: 22, lineHeight: 28 }}>{money(d.netCents, { sign: true })}</Text>
                    </View>
                    <View style={{ gap: 4, alignItems: 'flex-end' }}>
                      <Text variant="caption" muted>Gasto medio al día</Text>
                      <Text variant="heading" style={{ fontSize: 22, lineHeight: 28 }}>{money(d.avgDailyCents, { round: true })}</Text>
                    </View>
                  </View>
                  <View style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text variant="caption" muted>Gasto diario</Text>
                      <Text variant="caption" faint>{formatCompact(Math.max(0, ...d.daily))} máx.</Text>
                    </View>
                    <MiniBars values={d.daily} highlight={d.todayIndex} />
                  </View>
                  {d.month.incomeCents > 0 ? (
                    <View style={{ gap: 8 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text variant="caption" muted>Gastado del ingreso mensual</Text>
                        <Text variant="caption">{Math.round(percent(d.month.expenseCents, d.month.incomeCents) * 100)} %</Text>
                      </View>
                      <ProgressBar value={percent(d.month.expenseCents, d.month.incomeCents)} color={d.month.expenseCents > d.month.incomeCents ? theme.expense : theme.accent} />
                    </View>
                  ) : null}
                </Card>
              </FadeIn>

              {d.alerts.length > 0 ? (
                <FadeIn delay={200}>
                  <SectionTitle title="Presupuestos en riesgo" action="Ver" onAction={() => router.push('/presupuestos')} />
                  <Card style={{ gap: 14 }}>
                    {d.alerts.map((b) => {
                      const over = b.spentCents > b.limitCents;
                      return (
                        <View key={b.id} style={{ gap: 8 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text variant="small">{b.categoryName}</Text>
                            <Text variant="small" color={over ? theme.expense : theme.warning}>
                              {over ? `Te pasas ${money(b.spentCents - b.limitCents)}` : `Quedan ${money(b.limitCents - b.spentCents)}`}
                            </Text>
                          </View>
                          <ProgressBar value={percent(b.spentCents, b.limitCents)} color={over ? theme.expense : theme.warning} />
                        </View>
                      );
                    })}
                  </Card>
                </FadeIn>
              ) : null}

              <FadeIn delay={260}>
                <SectionTitle title="Últimos movimientos" action="Ver todo" onAction={() => router.push('/movimientos')} />
                <Card padded={false} style={{ paddingHorizontal: 16, paddingVertical: 6 }}>
                  {d.recent.map((t, i) => (
                    <View key={t.id} style={i > 0 ? { borderTopWidth: 1, borderTopColor: theme.border } : undefined}>
                      <TxRow tx={t} onPress={() => router.push({ pathname: '/movimiento', params: { id: String(t.id) } })} />
                    </View>
                  ))}
                </Card>
              </FadeIn>
            </>
          )}
        </>
      ) : null}
      <View style={{ height: 8 }} />
    </Screen>
  );
}

