import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { listDebts } from '../src/db/repo';
import { useQuery } from '../src/state/data';
import { useApp } from '../src/state/settings';
import { alpha } from '../src/theme/theme';
import { percent } from '../src/lib/money';
import { longDate, todayISO } from '../src/lib/dates';
import { Icon } from '../src/ui/Icon';
import { Screen } from '../src/ui/Screen';
import { Fab } from '../src/ui/extras';
import { Button, Card, EmptyState, ErrorNote, FadeIn, IconButton, ProgressBar, SectionTitle, Text } from '../src/ui/primitives';
import type { Debt } from '../src/db/types';

function DebtCard({ d, onPress }: { d: Debt; onPress: () => void }) {
  const { theme, money } = useApp();
  const left = d.amountCents - d.paidCents;
  const done = left <= 0;
  const mine = d.direction === 'owed_to_me';
  const color = done ? theme.income : mine ? theme.income : theme.expense;
  const late = !done && d.due !== null && d.due < todayISO();
  return (
    <Card onPress={onPress} style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: alpha(color, 0.16), alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={done ? 'check-bold' : mine ? 'arrow-bottom-left' : 'arrow-top-right'} size={22} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="heading" numberOfLines={1}>{d.person}</Text>
          <Text variant="caption" color={late ? theme.expense : theme.textMuted} numberOfLines={1}>
            {done ? 'Saldada' : late ? `Vencida el ${longDate(d.due as string)}` : d.due ? `Hasta el ${longDate(d.due)}` : mine ? 'Te debe' : 'Le debes'}
          </Text>
        </View>
        <Text variant="amount" color={done ? theme.textMuted : color}>{money(done ? d.amountCents : left)}</Text>
      </View>
      {d.paidCents > 0 && !done ? (
        <>
          <ProgressBar value={percent(d.paidCents, d.amountCents)} color={color} />
          <Text variant="caption" muted>Pagado {money(d.paidCents)} de {money(d.amountCents)}</Text>
        </>
      ) : null}
    </Card>
  );
}

export default function Deudas() {
  const router = useRouter();
  const { theme, money } = useApp();
  const q = useQuery(listDebts, []);
  const all = q.data ?? [];
  const open = all.filter((d) => d.paidCents < d.amountCents);
  const closed = all.filter((d) => d.paidCents >= d.amountCents);
  const owedToMe = open.filter((d) => d.direction === 'owed_to_me').reduce((a, d) => a + d.amountCents - d.paidCents, 0);
  const iOwe = open.filter((d) => d.direction === 'i_owe').reduce((a, d) => a + d.amountCents - d.paidCents, 0);

  return (
    <>
      <Screen title="Deudas" subtitle="Préstamos y pagos pendientes" tabs={false} right={<IconButton icon="chevron-left" label="Volver" onPress={() => router.back()} />} refreshing={q.loading && !!q.data} onRefresh={q.reload}>
        {q.error ? <ErrorNote text={q.error} onRetry={q.reload} /> : null}

        {q.data && all.length === 0 ? (
          <Card>
            <EmptyState
              icon="handshake-outline"
              title="Sin deudas apuntadas"
              text="Apunta lo que te deben o lo que debes y ve marcando los pagos. No afecta a tu saldo: es solo un recordatorio."
              action={<Button label="Nueva deuda" onPress={() => router.push('/deuda')} />}
            />
          </Card>
        ) : null}

        {all.length > 0 ? (
          <FadeIn>
            <Card style={{ flexDirection: 'row', gap: 16 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text variant="label" muted>Te deben</Text>
                <Text variant="heading" color={theme.income} numberOfLines={1} adjustsFontSizeToFit>{money(owedToMe)}</Text>
              </View>
              <View style={{ width: 1, backgroundColor: theme.border }} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text variant="label" muted>Debes</Text>
                <Text variant="heading" color={theme.expense} numberOfLines={1} adjustsFontSizeToFit>{money(iOwe)}</Text>
              </View>
            </Card>
          </FadeIn>
        ) : null}

        <View style={{ gap: 12, marginTop: 16 }}>
          {open.map((d, i) => (
            <FadeIn key={d.id} delay={50 + i * 40}>
              <DebtCard d={d} onPress={() => router.push({ pathname: '/deuda-detalle', params: { id: String(d.id) } })} />
            </FadeIn>
          ))}
        </View>

        {closed.length > 0 ? (
          <>
            <SectionTitle title="Saldadas" />
            <View style={{ gap: 12 }}>
              {closed.map((d) => (
                <DebtCard key={d.id} d={d} onPress={() => router.push({ pathname: '/deuda-detalle', params: { id: String(d.id) } })} />
              ))}
            </View>
          </>
        ) : null}
      </Screen>
      <Fab label="Nueva deuda" onPress={() => router.push('/deuda')} />
    </>
  );
}
