import React, { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getGoal } from '../src/db/repo';
import { useActions } from '../src/state/actions';
import { useApp } from '../src/state/settings';
import { centsToInput } from '../src/lib/money';
import { addDays, todayISO } from '../src/lib/dates';
import { errorMessage } from '../src/lib/validation';
import { CATEGORY_COLORS, alpha } from '../src/theme/theme';
import { DateField } from '../src/ui/DateField';
import { Icon, PICKABLE_ICONS } from '../src/ui/Icon';
import { ModalScreen } from '../src/ui/Screen';
import { Button, Chip, Field, Text } from '../src/ui/primitives';

export default function MetaModal() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { theme, tap } = useApp();
  const actions = useActions();
  const params = useLocalSearchParams<{ id?: string }>();
  const editId = params.id ? Number(params.id) : undefined;

  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [hasDeadline, setHasDeadline] = useState(false);
  const [deadline, setDeadline] = useState(addDays(todayISO(), 90));
  const [icon, setIcon] = useState('piggy-bank-outline');
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editId) return;
    getGoal(db, editId)
      .then((g) => {
        if (!g) return setError('Este objetivo ya no existe.');
        setName(g.name);
        setTarget(centsToInput(g.targetCents));
        setIcon(g.icon);
        setColor(g.color);
        if (g.deadline) {
          setHasDeadline(true);
          setDeadline(g.deadline);
        }
      })
      .catch((e) => setError(errorMessage(e)));
  }, [db, editId]);

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      await actions.saveGoal({ id: editId, name, target, deadline: hasDeadline ? deadline : null, color, icon });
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
    Alert.alert('¿Eliminar objetivo?', 'Lo ahorrado en él volverá a tu saldo disponible.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await actions.deleteGoal(editId);
            router.dismissAll();
          } catch (e) {
            setError(errorMessage(e));
          }
        },
      },
    ]);
  };

  return (
    <ModalScreen
      title={editId ? 'Editar objetivo' : 'Nuevo objetivo'}
      footer={
        <>
          {error ? <Text variant="small" color={theme.expense}>{error}</Text> : null}
          <Button label="Guardar" onPress={save} loading={busy} />
          {editId ? <Button label="Eliminar objetivo" variant="danger" small onPress={remove} /> : null}
        </>
      }
    >
      <Field label="Nombre" value={name} onChangeText={setName} placeholder="Ej. Viaje a Japón" maxLength={30} />
      <Field label="Cantidad objetivo" value={target} onChangeText={(t) => setTarget(t.replace(/[^0-9.,]/g, ''))} keyboardType="decimal-pad" placeholder="Ej. 2500" maxLength={14} />

      <View style={{ gap: 10 }}>
        <Text variant="label" muted>Fecha límite</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Sin fecha" active={!hasDeadline} onPress={() => setHasDeadline(false)} />
          <Chip label="Con fecha" active={hasDeadline} onPress={() => setHasDeadline(true)} />
        </View>
        {hasDeadline ? <DateField label="Quiero tenerlo el" value={deadline} onChange={setDeadline} /> : null}
      </View>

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
