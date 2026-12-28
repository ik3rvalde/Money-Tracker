import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getDebt } from '../src/db/repo';
import type { DebtDirection } from '../src/db/types';
import { useActions } from '../src/state/actions';
import { useApp } from '../src/state/settings';
import { centsToInput } from '../src/lib/money';
import { addDays, todayISO } from '../src/lib/dates';
import { errorMessage } from '../src/lib/validation';
import { DateField } from '../src/ui/DateField';
import { ModalScreen } from '../src/ui/Screen';
import { Button, Chip, Field, Segmented, Text } from '../src/ui/primitives';
import { View } from 'react-native';

export default function DeudaModal() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { theme, tap } = useApp();
  const actions = useActions();
  const params = useLocalSearchParams<{ id?: string }>();
  const editId = params.id ? Number(params.id) : undefined;

  const [direction, setDirection] = useState<DebtDirection>('owed_to_me');
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [hasDue, setHasDue] = useState(false);
  const [due, setDue] = useState(addDays(todayISO(), 30));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editId) return;
    getDebt(db, editId)
      .then((d) => {
        if (!d) return setError('Esta deuda ya no existe.');
        setDirection(d.direction);
        setPerson(d.person);
        setAmount(centsToInput(d.amountCents));
        setNote(d.note);
        if (d.due) {
          setHasDue(true);
          setDue(d.due);
        }
      })
      .catch((e) => setError(errorMessage(e)));
  }, [db, editId]);

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      await actions.saveDebt({ id: editId, person, direction, amount, note, due: hasDue ? due : null });
      tap('success');
      router.back();
    } catch (e) {
      setError(errorMessage(e));
      tap('warning');
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (!editId) return;
    Alert.alert('¿Eliminar deuda?', 'Se borrará también su historial de pagos.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await actions.deleteDebt(editId);
            router.dismissAll();
            router.push('/deudas');
          } catch (e) {
            setError(errorMessage(e));
          }
        },
      },
    ]);
  };

  return (
    <ModalScreen
      title={editId ? 'Editar deuda' : 'Nueva deuda'}
      footer={
        <>
          {error ? <Text variant="small" color={theme.expense}>{error}</Text> : null}
          <Button label="Guardar" onPress={save} loading={busy} />
          {editId ? <Button label="Eliminar deuda" variant="danger" small onPress={remove} /> : null}
        </>
      }
    >
      <Segmented
        value={direction}
        onChange={setDirection}
        options={[
          { value: 'owed_to_me', label: 'Me deben', color: theme.income },
          { value: 'i_owe', label: 'Debo', color: theme.expense },
        ]}
      />
      <Field label={direction === 'owed_to_me' ? '¿Quién te debe?' : '¿A quién debes?'} value={person} onChangeText={setPerson} placeholder="Nombre" maxLength={30} />
      <Field label="Cantidad" value={amount} onChangeText={(t) => setAmount(t.replace(/[^0-9.,]/g, ''))} keyboardType="decimal-pad" placeholder="0,00" maxLength={14} />
      <Field label="Nota (opcional)" value={note} onChangeText={setNote} placeholder="Ej. Entradas del concierto" maxLength={120} />
      <View style={{ gap: 10 }}>
        <Text variant="label" muted>Fecha límite</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Sin fecha" active={!hasDue} onPress={() => setHasDue(false)} />
          <Chip label="Con fecha" active={hasDue} onPress={() => setHasDue(true)} />
        </View>
        {hasDue ? <DateField label="Debe pagarse el" value={due} onChange={setDue} /> : null}
      </View>
    </ModalScreen>
  );
}
