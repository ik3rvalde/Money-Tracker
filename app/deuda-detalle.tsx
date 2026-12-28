import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getDebt, listDebtPayments } from '../src/db/repo';
import { useQuery } from '../src/state/data';
import { useActions } from '../src/state/actions';
import { useApp } from '../src/state/settings';
import { centsToInput, percent } from '../src/lib/money';
import { longDate, relativeDayLabel } from '../src/lib/dates';
import { errorMessage } from '../src/lib/validation';
import { Icon } from '../src/ui/Icon';
import { Screen } from '../src/ui/Screen';
import { Button, Card, ErrorNote, Field, FadeIn, IconButton, ProgressBar, SectionTitle, Text } from '../src/ui/primitives';

export default function DeudaDetalle() {
  const router = useRouter();
  const { theme, money, tap } = useApp();
  const actions = useActions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const debtId = Number(id);
  const q = useQuery(async (db) => ({ debt: await getDebt(db, debtId), payments: await listDebtPayments(db, debtId) }), [debtId]);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const d = q.data?.debt;
  const payments = q.data?.payments ?? [];

  const pay = async (value: string) => {
    setError(null);
    setBusy(true);
    try {
      await actions.addDebtPayment(debtId, value);
      tap('success');
      setAmount('');
    } catch (e) {
      setError(errorMessage(e));
      tap('warning');
    } finally {
      setBusy(false);
    }
  };

  const removePayment = (pid: number) =>
    Alert.alert('¿Borrar este pago?', 'Volverá a quedar pendiente.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => actions.deleteDebtPayment(pid).catch((e) => setError(errorMessage(e))) },
    ]);

  if (q.error) return <Screen title="Deuda" tabs={false}><ErrorNote text={q.error} onRetry={q.reload} /></Screen>;
  if (q.data && !d) {
    return (
      <Screen title="Deuda" tabs={false} right={<IconButton icon="close" label="Cerrar" onPress={() => router.back()} />}>
        <Text muted>Esta deuda ya no existe.</Text>
      </Screen>
    );
  }
  if (!d) return <Screen title="Deuda" tabs={false}><View style={{ height: 200 }} /></Screen>;

  const left = d.amountCents - d.paidCents;
  const mine = d.direction === 'owed_to_me';
  const color = mine ? theme.income : theme.expense;

  return (
    <Screen
      title={d.person}
      subtitle={mine ? 'Te debe' : 'Le debes'}
      tabs={false}
      right={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton icon="pencil-outline" label="Editar deuda" onPress={() => router.push({ pathname: '/deuda', params: { id: String(d.id) } })} />
          <IconButton icon="close" label="Cerrar" onPress={() => router.back()} />
        </View>
      }
    >
      <FadeIn>
        <Card style={{ gap: 14 }}>
          <View style={{ gap: 4 }}>
            <Text variant="label" muted>{left > 0 ? 'Pendiente' : 'Saldada'}</Text>
            <Text variant="title" color={left > 0 ? color : theme.income}>{money(left > 0 ? left : d.amountCents)}</Text>
          </View>
          <ProgressBar value={percent(d.paidCents, d.amountCents)} color={left > 0 ? color : theme.income} height={10} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="caption" muted>Pagado {money(d.paidCents)}</Text>
            <Text variant="caption" faint>Total {money(d.amountCents)}</Text>
          </View>
          {d.due ? <Text variant="caption" color={left > 0 && d.due < new Date().toISOString().slice(0, 10) ? theme.expense : theme.textMuted}>Fecha límite: {longDate(d.due)}</Text> : null}
          {d.note ? <Text variant="small" muted>{d.note}</Text> : null}
        </Card>
      </FadeIn>

      {left > 0 ? (
        <>
          <SectionTitle title="Registrar un pago" />
          <Card style={{ gap: 14 }}>
            <Field label="Cantidad" value={amount} onChangeText={(t) => setAmount(t.replace(/[^0-9.,]/g, ''))} keyboardType="decimal-pad" placeholder="0,00" maxLength={14} error={error} />
            <Button label="Apuntar pago" icon="check" onPress={() => pay(amount)} loading={busy} />
            <Button label={`Saldar todo (${money(left)})`} variant="secondary" small onPress={() => pay(centsToInput(left))} />
          </Card>
        </>
      ) : null}

      <SectionTitle title="Pagos" />
      {payments.length === 0 ? (
        <Text variant="small" muted>Todavía no se ha pagado nada.</Text>
      ) : (
        <Card padded={false} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          {payments.map((p, i) => (
            <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: theme.border }}>
              <Icon name="check-circle-outline" size={22} color={theme.income} />
              <View style={{ flex: 1 }}>
                <Text variant="small">Pago</Text>
                <Text variant="caption" muted>{relativeDayLabel(p.date)}</Text>
              </View>
              <Text variant="amount">{money(p.amountCents)}</Text>
              <IconButton icon="trash-can-outline" label="Borrar pago" size={36} onPress={() => removePayment(p.id)} />
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
