import React, { useEffect, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getTransaction, listCategories, listTemplates, unusualSpend } from '../src/db/repo';
import type { TxType } from '../src/db/types';
import { useQuery } from '../src/state/data';
import { useApp } from '../src/state/settings';
import { useActions } from '../src/state/actions';
import { centsToInput, currencyOf, parseAmount } from '../src/lib/money';
import { todayISO } from '../src/lib/dates';
import { errorMessage } from '../src/lib/validation';
import { alpha, radius } from '../src/theme/theme';
import { Icon } from '../src/ui/Icon';
import { CategoryPicker } from '../src/ui/CategoryPicker';
import { DateField } from '../src/ui/DateField';
import { ModalScreen } from '../src/ui/Screen';
import { Button, Chip, Field, Segmented, Text } from '../src/ui/primitives';
import { suggestCategory } from '../src/ai/categorize';

export default function MovimientoModal() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { theme, settings, tap, money } = useApp();
  const actions = useActions();
  const params = useLocalSearchParams<{ id?: string; tipo?: string }>();
  const editId = params.id ? Number(params.id) : undefined;

  const [type, setType] = useState<TxType>(params.tipo === 'income' ? 'income' : 'expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(!editId);

  const [sugg, setSugg] = useState<{ id: number; name: string } | null>(null);
  const [thinking, setThinking] = useState(false);

  const cats = useQuery((d) => listCategories(d, { includeArchived: true }), []);
  const templates = useQuery(listTemplates, []);
  const [tplMsg, setTplMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!editId) return;
    getTransaction(db, editId)
      .then((t) => {
        if (!t) {
          setError('Este movimiento ya no existe.');
          return;
        }
        setType(t.type);
        setAmount(centsToInput(t.amountCents));
        setCategoryId(t.categoryId);
        setNote(t.note);
        setDate(t.date);
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoaded(true));
  }, [db, editId]);

  const available = (cats.data ?? []).filter((c) => c.type === type && (!c.archived || c.id === categoryId));
  useEffect(() => {
    setSugg(null);
    if (editId || categoryId !== null || note.trim().length < 3 || available.length === 0) {
      setThinking(false);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      setThinking(true);
      suggestCategory(note, available)
        .then((c) => !cancelled && setSugg(c ? { id: c.id, name: c.name } : null))
        .finally(() => !cancelled && setThinking(false));
    }, 900);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note, type, categoryId, editId, cats.data]);

  const color = type === 'income' ? theme.income : theme.expense;

  const changeType = (t: TxType) => {
    setType(t);
    const stillValid = (cats.data ?? []).find((c) => c.id === categoryId)?.type === t;
    if (!stillValid) setCategoryId(null);
  };

  const doSave = async () => {
    setBusy(true);
    try {
      await actions.saveTransaction({ id: editId, type, amount, categoryId, note, date });
      tap('success');
      router.back();
    } catch (e) {
      setError(errorMessage(e));
      tap('warning');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setError(null);
    // Si el gasto es muy superior a lo habitual en su categoría, se pide confirmación (sirve para cazar un cero de más).
    const cents = parseAmount(amount);
    if (type === 'expense' && categoryId !== null && cents !== null && cents > 0) {
      try {
        const odd = await unusualSpend(db, { categoryId, cents, excludeId: editId });
        if (odd) {
          const name = (cats.data ?? []).find((c) => c.id === categoryId)?.name ?? 'esta categoría';
          Alert.alert(
            'Gasto más alto de lo normal',
            `${money(cents)} es ${odd.factor.toFixed(1).replace('.', ',')} veces tu gasto medio en ${name} (${money(odd.avgCents)}). ¿Está bien?`,
            [
              { text: 'Revisar', style: 'cancel' },
              { text: 'Guardar así', onPress: () => void doSave() },
            ]
          );
          return;
        }
      } catch {
        // Si la comprobación falla, se guarda igualmente.
      }
    }
    await doSave();
  };

  const applyTemplate = (t: { type: TxType; amountCents: number | null; categoryId: number; note: string }) => {
    tap();
    setType(t.type);
    if (t.amountCents !== null) setAmount(centsToInput(t.amountCents));
    setCategoryId(t.categoryId);
    setNote(t.note);
  };

  const saveAsTemplate = async () => {
    setTplMsg(null);
    try {
      await actions.saveTemplate({ name: note || (cats.data ?? []).find((c) => c.id === categoryId)?.name || '', type, amount, categoryId, note });
      tap('success');
      setTplMsg('Plantilla guardada.');
    } catch (e) {
      setTplMsg(errorMessage(e));
    }
  };

  const removeTemplate = (id: number, name: string) =>
    Alert.alert(`¿Borrar la plantilla "${name}"?`, undefined, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => actions.deleteTemplate(id).catch(() => {}) },
    ]);

  const remove = () => {
    if (!editId) return;
    Alert.alert('¿Eliminar movimiento?', 'Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await actions.deleteTransaction(editId);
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
      title={editId ? 'Editar movimiento' : 'Nuevo movimiento'}
      footer={
        <>
          {error ? <Text variant="small" color={theme.expense}>{error}</Text> : null}
          <Button label={editId ? 'Guardar cambios' : 'Guardar'} onPress={save} loading={busy} disabled={!loaded} />
          {editId ? <Button label="Eliminar movimiento" variant="danger" onPress={remove} small /> : null}
        </>
      }
    >
      {!editId && (templates.data ?? []).length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text variant="label" muted>Plantillas</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(templates.data ?? []).map((t) => (
              <Pressable
                key={t.id}
                onPress={() => applyTemplate(t)}
                onLongPress={() => removeTemplate(t.id, t.name)}
                accessibilityLabel={`Plantilla ${t.name}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: alpha(t.categoryColor, 0.14), borderWidth: 1, borderColor: alpha(t.categoryColor, 0.4) }}
              >
                <Icon name={t.categoryIcon} size={16} color={t.categoryColor} />
                <Text variant="small">{t.name}{t.amountCents !== null ? ` · ${money(t.amountCents)}` : ''}</Text>
              </Pressable>
            ))}
          </View>
          <Text variant="caption" faint>Mantén pulsada una para borrarla.</Text>
        </View>
      ) : null}

      <Segmented
        value={type}
        onChange={changeType}
        options={[
          { value: 'expense', label: 'Gasto', color: theme.expense },
          { value: 'income', label: 'Ingreso', color: theme.income },
        ]}
      />

      <View style={{ alignItems: 'center', paddingVertical: 14, gap: 4, backgroundColor: theme.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: theme.border }}>
        <Text variant="label" muted>Cantidad</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TextInput
            value={amount}
            onChangeText={(t) => setAmount(t.replace(/[^0-9.,]/g, ''))}
            placeholder="0,00"
            placeholderTextColor={theme.textFaint}
            keyboardType="decimal-pad"
            autoFocus={!editId}
            selectionColor={color}
            allowFontScaling={false}
            maxLength={14}
            style={{ minWidth: 120, textAlign: 'center', color, fontFamily: 'Sora_700Bold', fontSize: 44, padding: 0 }}
          />
          <Text variant="title" color={color}>{currencyOf(settings.currency).symbol}</Text>
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Text variant="label" muted>Categoría</Text>
        {cats.data ? <CategoryPicker categories={available} value={categoryId} onChange={setCategoryId} /> : null}
        {sugg ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text variant="caption" muted>Sugerida:</Text>
            <Chip label={sugg.name} icon="auto-fix" onPress={() => { setCategoryId(sugg.id); setSugg(null); }} />
          </View>
        ) : thinking ? (
          <Text variant="caption" muted>Buscando categoría…</Text>
        ) : null}
        <Text variant="small" color={theme.accentBright} onPress={() => router.push('/categorias')}>Gestionar categorías</Text>
      </View>

      <Field label="Nota (opcional)" value={note} onChangeText={setNote} placeholder="Ej. Compra semanal" maxLength={120} returnKeyType="done" />
      <DateField value={date} onChange={setDate} />
      {!editId && categoryId !== null && amount.trim() !== '' ? (
        <View style={{ gap: 6 }}>
          <Text variant="small" color={theme.accentBright} onPress={saveAsTemplate}>Guardar como plantilla</Text>
          {tplMsg ? <Text variant="caption" muted>{tplMsg}</Text> : null}
        </View>
      ) : null}
    </ModalScreen>
  );
}
