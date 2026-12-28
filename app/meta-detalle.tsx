import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Donut } from '../src/charts/Donut';
import { getGoal, listGoalEntries } from '../src/db/repo';
import { deadlineInfo, monthlyNeeded } from '../src/features/goals';
import { useQuery } from '../src/state/data';
import { useActions } from '../src/state/actions';
import { useApp } from '../src/state/settings';
import { relativeDayLabel } from '../src/lib/dates';
import { percent } from '../src/lib/money';
import { errorMessage } from '../src/lib/validation';
import { Icon } from '../src/ui/Icon';
import { Screen } from '../src/ui/Screen';
import { Button, Card, ErrorNote, FadeIn, IconButton, Field, Segmented, SectionTitle, Text } from '../src/ui/primitives';

export default function MetaDetalle() {
  const router = useRouter();
  const { theme, money, tap } = useApp();
  const actions = useActions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const goalId = Number(id);
  const q = useQuery(async (db) => ({ goal: await getGoal(db, goalId), entries: await listGoalEntries(db, goalId) }), [goalId]);
  const [mode, setMode] = useState<'add' | 'withdraw'>('add');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const g = q.data?.goal;
  const entries = q.data?.entries ?? [];

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      await actions.addGoalEntry(goalId, amount, mode);
      tap('success');
      setAmount('');
    } catch (e) {
      setError(errorMessage(e));
      tap('warning');
    } finally {
      setBusy(false);
    }
  };

  const removeEntry = (entryId: number) => {
    Alert.alert('¿Borrar este movimiento?', 'El saldo disponible y el ahorro del objetivo se recalcularán.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => actions.deleteGoalEntry(entryId).catch((e) => setError(errorMessage(e))) },
    ]);
  };

  if (q.error) {
    return (
      <Screen title="Objetivo" tabs={false}>
        <ErrorNote text={q.error} onRetry={q.reload} />
      </Screen>
    );
  }
  if (q.data && !g) {
    return (
      <Screen title="Objetivo" tabs={false} right={<IconButton icon="close" label="Cerrar" onPress={() => router.back()} />}>
        <Text muted>Este objetivo ya no existe.</Text>
      </Screen>
    );
  }
  if (!g) return <Screen title="Objetivo" tabs={false}><View style={{ height: 200 }} /></Screen>;

  const ratio = percent(g.savedCents, g.targetCents);
  const remaining = Math.max(0, g.targetCents - g.savedCents);
  const need = monthlyNeeded(g);
  const info = deadlineInfo(g);

  return (
    <Screen
      title={g.name}
      subtitle="Objetivo de ahorro"
      tabs={false}
      right={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton icon="pencil-outline" label="Editar objetivo" onPress={() => router.push({ pathname: '/meta', params: { id: String(g.id) } })} />
          <IconButton icon="close" label="Cerrar" onPress={() => router.back()} />
        </View>
      }
    >
      <FadeIn>
        <Card style={{ alignItems: 'center', gap: 16 }}>
          <Donut
            slices={[
              { key: 'saved', value: Math.min(g.savedCents, g.targetCents), color: g.completedAt ? theme.income : g.color },
              ...(remaining > 0 ? [{ key: 'left', value: remaining, color: theme.surface3 }] : []),
            ]}
            size={200}
            thickness={20}
            center={
              <>
                <Icon name={g.completedAt ? 'check-bold' : g.icon} size={26} color={g.completedAt ? theme.income : g.color} />
                <Text variant="title" style={{ marginTop: 4 }}>{Math.round(ratio * 100)} %</Text>
              </>
            }
          />
          <View style={{ alignItems: 'center', gap: 2 }}>
            <Text variant="heading" style={{ fontSize: 20 }}>{money(g.savedCents)}</Text>
            <Text variant="small" muted>de {money(g.targetCents)}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {remaining > 0 ? <Text variant="caption" muted>Faltan {money(remaining)}</Text> : null}
            {info ? <Text variant="caption" color={g.completedAt ? theme.income : theme.textMuted}>{remaining > 0 ? '· ' : ''}{info}</Text> : null}
          </View>
          {need !== null && remaining > 0 ? <Text variant="small" color={theme.accentBright}>Para llegar a tiempo: {money(need)} al mes</Text> : null}
        </Card>
      </FadeIn>

      <SectionTitle title="Aportar o retirar" />
      <Card style={{ gap: 14 }}>
        <Segmented value={mode} onChange={setMode} options={[{ value: 'add', label: 'Aportar' }, { value: 'withdraw', label: 'Retirar', color: theme.warning }]} />
        <Field label="Cantidad" value={amount} onChangeText={(t) => setAmount(t.replace(/[^0-9.,]/g, ''))} keyboardType="decimal-pad" placeholder="0,00" maxLength={14} error={error} />
        <Button label={mode === 'add' ? 'Apartar dinero' : 'Devolver al saldo'} icon={mode === 'add' ? 'arrow-down-bold-circle-outline' : 'arrow-up-bold-circle-outline'} onPress={submit} loading={busy} />
        <Text variant="caption" faint>Lo que apartas sale de tu saldo disponible y lo que retiras vuelve a él.</Text>
      </Card>

      <SectionTitle title="Historial" />
      {entries.length === 0 ? (
        <Text variant="small" muted>Todavía no has aportado nada a este objetivo.</Text>
      ) : (
        <Card padded={false} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          {entries.map((e, i) => (
            <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: theme.border }}>
              <Icon name={e.amountCents > 0 ? 'arrow-down-bold-circle-outline' : 'arrow-up-bold-circle-outline'} size={22} color={e.amountCents > 0 ? theme.income : theme.warning} />
              <View style={{ flex: 1 }}>
                <Text variant="small">{e.note.startsWith('redondeo') ? 'Redondeo' : e.amountCents > 0 ? 'Aportación' : 'Retirada'}</Text>
                <Text variant="caption" muted>{relativeDayLabel(e.date)}</Text>
              </View>
              <Text variant="amount" color={e.amountCents > 0 ? theme.income : theme.warning}>{money(e.amountCents, { sign: true })}</Text>
              <IconButton icon="trash-can-outline" label="Borrar movimiento" size={36} onPress={() => removeEntry(e.id)} />
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
