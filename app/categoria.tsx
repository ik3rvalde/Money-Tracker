import React, { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { listCategories } from '../src/db/repo';
import type { TxType } from '../src/db/types';
import { useSQLiteContext } from 'expo-sqlite';
import { useActions } from '../src/state/actions';
import { useApp } from '../src/state/settings';
import { errorMessage } from '../src/lib/validation';
import { CATEGORY_COLORS, alpha } from '../src/theme/theme';
import { Icon, PICKABLE_ICONS } from '../src/ui/Icon';
import { ModalScreen } from '../src/ui/Screen';
import { Button, Field, Text } from '../src/ui/primitives';

export default function CategoriaModal() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { theme, tap } = useApp();
  const actions = useActions();
  const params = useLocalSearchParams<{ id?: string; tipo?: string }>();
  const editId = params.id ? Number(params.id) : undefined;

  const [type, setType] = useState<TxType>(params.tipo === 'income' ? 'income' : 'expense');
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(PICKABLE_ICONS[0]);
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editId) return;
    listCategories(db, { includeArchived: true })
      .then((all) => {
        const c = all.find((x) => x.id === editId);
        if (!c) return setError('Esta categoría ya no existe.');
        setType(c.type);
        setName(c.name);
        setIcon(c.icon);
        setColor(c.color);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [db, editId]);

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      await actions.saveCategory({ id: editId, name, type, icon, color });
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
    Alert.alert('¿Eliminar categoría?', 'Si ya tiene movimientos se archivará para no perder tu historial; si no, se borrará.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await actions.removeCategory(editId);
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
      title={editId ? 'Editar categoría' : type === 'income' ? 'Nueva categoría de ingresos' : 'Nueva categoría de gastos'}
      footer={
        <>
          {error ? <Text variant="small" color={theme.expense}>{error}</Text> : null}
          <Button label="Guardar" onPress={save} loading={busy} />
          {editId ? <Button label="Eliminar categoría" variant="danger" small onPress={remove} /> : null}
        </>
      }
    >
      <Field label="Nombre" value={name} onChangeText={setName} placeholder="Ej. Mascotas" maxLength={24} />
      <View style={{ gap: 10 }}>
        <Text variant="label" muted>Color</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {CATEGORY_COLORS.map((c) => (
            <Pressable key={c} accessibilityLabel={`Color ${c}`} onPress={() => { tap(); setColor(c); }} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c, alignItems: 'center', justifyContent: 'center', borderWidth: color === c ? 3 : 0, borderColor: theme.text }}>
              {color === c ? <Icon name="check" size={18} color="#04130D" /> : null}
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <Text variant="label" muted>Icono</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {PICKABLE_ICONS.map((n) => (
            <Pressable key={n} accessibilityLabel={`Icono ${n}`} onPress={() => { tap(); setIcon(n); }} style={{ width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: icon === n ? alpha(color, 0.2) : theme.surface, borderWidth: 1, borderColor: icon === n ? color : theme.border }}>
              <Icon name={n} size={22} color={icon === n ? color : theme.textMuted} />
            </Pressable>
          ))}
        </View>
      </View>
    </ModalScreen>
  );
}
