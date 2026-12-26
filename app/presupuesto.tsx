import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getBudget, listCategories } from '../src/db/repo';
import { useQuery } from '../src/state/data';
import { useActions } from '../src/state/actions';
import { useApp } from '../src/state/settings';
import { centsToInput } from '../src/lib/money';
import { errorMessage } from '../src/lib/validation';
import { CategoryPicker } from '../src/ui/CategoryPicker';
import { ModalScreen } from '../src/ui/Screen';
import { Button, Field, Text } from '../src/ui/primitives';

export default function PresupuestoModal() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { theme, tap } = useApp();
  const actions = useActions();
  const params = useLocalSearchParams<{ categoryId?: string }>();
  const initial = params.categoryId ? Number(params.categoryId) : null;
  const editing = initial !== null;

  const [categoryId, setCategoryId] = useState<number | null>(initial);
  const [limit, setLimit] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cats = useQuery((d) => listCategories(d, { type: 'expense' }), []);

  useEffect(() => {
    if (categoryId === null) return;
    getBudget(db, categoryId)
      .then((b) => setLimit(b ? centsToInput(b.limitCents) : ''))
      .catch((e) => setError(errorMessage(e)));
  }, [db, categoryId]);

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      await actions.saveBudget(categoryId, limit);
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
    if (categoryId === null) return;
    Alert.alert('¿Quitar presupuesto?', 'Los gastos de esta categoría se conservan; solo se elimina el límite.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Quitar',
        style: 'destructive',
        onPress: async () => {
          try {
            await actions.deleteBudget(categoryId);
            router.back();
          } catch (e) {
            setError(errorMessage(e));
          }
        },
      },
    ]);
  };

  return (
    <ModalScreen
      title={editing ? 'Editar presupuesto' : 'Nuevo presupuesto'}
      footer={
        <>
          {error ? <Text variant="small" color={theme.expense}>{error}</Text> : null}
          <Button label="Guardar" onPress={save} loading={busy} />
          {editing ? <Button label="Quitar presupuesto" variant="danger" small onPress={remove} /> : null}
        </>
      }
    >
      <View style={{ gap: 10 }}>
        <Text variant="label" muted>Categoría de gasto</Text>
        {cats.data ? <CategoryPicker categories={editing ? cats.data.filter((c) => c.id === initial) : cats.data} value={categoryId} onChange={setCategoryId} /> : null}
      </View>
      <Field label="Límite mensual" value={limit} onChangeText={(t) => setLimit(t.replace(/[^0-9.,]/g, ''))} keyboardType="decimal-pad" placeholder="Ej. 250" maxLength={14} />
      <Text variant="small" muted>El límite se aplica cada mes y se compara con lo que gastes en esa categoría desde el día 1.</Text>
    </ModalScreen>
  );
}
