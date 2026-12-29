import React, { useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { exportCsv, listGoals } from '../src/db/repo';
import { useQuery } from '../src/state/data';
import { useActions } from '../src/state/actions';
import { useApp } from '../src/state/settings';
import { CURRENCIES, centsToInput, parseAmount } from '../src/lib/money';
import { errorMessage } from '../src/lib/validation';
import { ACCENTS, type AccentKey } from '../src/theme/theme';
import { Icon } from '../src/ui/Icon';
import { Screen } from '../src/ui/Screen';
import { Toggle } from '../src/ui/extras';
import { MODEL_SIZE_LABEL, deleteModel, downloadModel, isModelReady } from '../src/ai/model';
import { unloadModel } from '../src/ai/categorize';
import { Button, Card, Chip, Field, IconButton, PressScale, SectionTitle, Segmented, Text } from '../src/ui/primitives';

function RowItem({ icon, title, hint, onPress, right }: { icon: string; title: string; hint?: string; onPress?: () => void; right?: React.ReactNode }) {
  const { theme } = useApp();
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }}>
      <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: theme.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color={theme.accentBright} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="small" style={{ fontSize: 15 }}>{title}</Text>
        {hint ? <Text variant="caption" muted>{hint}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron-right" size={22} color={theme.textFaint} /> : null)}
    </View>
  );
  return onPress ? <PressScale onPress={onPress}>{inner}</PressScale> : inner;
}

export default function Ajustes() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { theme, settings, update, tap } = useApp();
  const actions = useActions();
  const [initial, setInitial] = useState(settings.initialBalanceCents ? centsToInput(settings.initialBalanceCents) : '');
  const [initialMsg, setInitialMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const goalsQ = useQuery(listGoals, []);
  const roundGoals = (goalsQ.data ?? []).filter((g) => !g.completedAt);
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [aiProgress, setAiProgress] = useState<number | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  React.useEffect(() => {
    isModelReady().then(setAiReady);
  }, []);

  const getModel = async () => {
    setAiError(null);
    setAiProgress(0);
    try {
      await downloadModel(setAiProgress);
      setAiReady(true);
      tap('success');
    } catch (e) {
      setAiError(errorMessage(e));
    } finally {
      setAiProgress(null);
    }
  };

  const dropModel = async () => {
    await unloadModel();
    await deleteModel();
    setAiReady(false);
  };

  const saveInitial = async () => {
    const cents = initial.trim() === '' ? 0 : parseAmount(initial);
    if (cents === null) {
      setInitialMsg({ text: 'Escribe una cantidad válida, por ejemplo 1250,50.', ok: false });
      return;
    }
    try {
      await update({ initialBalanceCents: cents });
      tap('success');
      setInitialMsg({ text: 'Saldo inicial guardado.', ok: true });
    } catch (e) {
      setInitialMsg({ text: errorMessage(e), ok: false });
    }
  };

  const doExport = async () => {
    setBusy(true);
    try {
      const csv = await exportCsv(db);
      await Share.share({ title: 'Movimientos de Money Tracker', message: csv });
    } catch (e) {
      Alert.alert('No se pudo exportar', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const wipe = () => {
    Alert.alert('¿Borrar todos los datos?', 'Se eliminarán movimientos, presupuestos y objetivos de ahorro. Las categorías y los ajustes se mantienen.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Continuar',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Última confirmación', 'Esta acción no se puede deshacer.', [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Borrar todo',
              style: 'destructive',
              onPress: () => actions.wipeData().then(() => tap('success')).catch((e) => Alert.alert('No se pudo borrar', errorMessage(e))),
            },
          ]),
      },
    ]);
  };

  return (
    <Screen title="Ajustes" tabs={false} right={<IconButton icon="close" label="Cerrar" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
      <SectionTitle title="Moneda" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CURRENCIES.map((c) => (
          <Chip key={c.code} label={`${c.code} ${c.symbol}`} active={settings.currency === c.code} onPress={() => update({ currency: c.code })} />
        ))}
      </View>
      <Text variant="caption" faint style={{ marginTop: 8 }}>Solo cambia cómo se muestran las cantidades. No convierte importes.</Text>

      <SectionTitle title="Saldo inicial" />
      <Card style={{ gap: 12 }}>
        <Text variant="small" muted>Dinero que ya tenías antes de empezar a usar la app. Se suma a tu saldo disponible.</Text>
        <Field label="Cantidad" value={initial} onChangeText={(t) => { setInitial(t.replace(/[^0-9.,]/g, '')); setInitialMsg(null); }} keyboardType="decimal-pad" placeholder="0,00" maxLength={14} />
        {initialMsg ? <Text variant="caption" color={initialMsg.ok ? theme.income : theme.expense}>{initialMsg.text}</Text> : null}
        <Button label="Guardar saldo inicial" variant="secondary" small onPress={saveInitial} />
      </Card>

      <SectionTitle title="Apariencia" />
      <Card style={{ gap: 18 }}>
        <View style={{ gap: 8 }}>
          <Text variant="label" muted>Fondo</Text>
          <Segmented value={settings.theme} onChange={(v) => update({ theme: v })} options={[{ value: 'dark', label: 'Oscuro' }, { value: 'black', label: 'Negro total' }]} />
        </View>
        <View style={{ gap: 10 }}>
          <Text variant="label" muted>Color de acento</Text>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            {(Object.keys(ACCENTS) as AccentKey[]).map((k) => (
              <PressScale key={k} onPress={() => { tap(); update({ accent: k }); }}>
                <View accessibilityLabel={ACCENTS[k].name} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: ACCENTS[k].main, alignItems: 'center', justifyContent: 'center', borderWidth: settings.accent === k ? 3 : 0, borderColor: theme.text }}>
                  {settings.accent === k ? <Icon name="check" size={20} color="#04130D" /> : null}
                </View>
              </PressScale>
            ))}
          </View>
        </View>
        <RowItem icon="bell-outline" title="Avisos de presupuesto" hint="Al llegar al 80 % y al 100 % del límite" right={<Toggle value={settings.budgetAlerts} onChange={(v) => update({ budgetAlerts: v })} label="Avisos de presupuesto" />} />
        <View style={{ height: 1, backgroundColor: theme.border }} />
        <RowItem icon="vibrate" title="Vibración al tocar" right={<Toggle value={settings.haptics} onChange={(v) => update({ haptics: v })} label="Vibración al tocar" />} />
      </Card>

      <SectionTitle title="Categorías" />
      <Card padded={false} style={{ paddingHorizontal: 16 }}>
        <RowItem icon="shape-outline" title="Gestionar categorías" hint="Crea, edita o archiva las de gastos e ingresos" onPress={() => router.push('/categorias')} />
      </Card>

      <SectionTitle title="Redondeo para ahorrar" />
      <Card style={{ gap: 12 }}>
        <Text variant="small" muted>Cada gasto se redondea al euro siguiente y la diferencia se aparta sola en el objetivo que elijas. Por ejemplo, un café de 1,30 € aparta 0,70 €.</Text>
        {roundGoals.length === 0 ? (
          <Text variant="caption" faint>Crea primero un objetivo en la pestaña Ahorros.</Text>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Desactivado" active={!settings.roundupGoalId} onPress={() => update({ roundupGoalId: 0 })} />
            {roundGoals.map((g) => (
              <Chip key={g.id} label={g.name} active={settings.roundupGoalId === g.id} onPress={() => update({ roundupGoalId: g.id })} />
            ))}
          </View>
        )}
      </Card>

      <SectionTitle title="IA en el móvil" />
      <Card style={{ gap: 12 }}>
        <Text variant="small" muted>Sugiere la categoría al escribir la nota de un movimiento. Funciona sin internet y tus datos no salen del teléfono. Se descarga una sola vez ({MODEL_SIZE_LABEL}); mejor con Wi-Fi.</Text>
        {aiError ? <Text variant="small" color={theme.expense}>{aiError}</Text> : null}
        {aiReady ? (
          <>
            <Text variant="small" color={theme.accentBright}>Modelo instalado</Text>
            <Button label="Quitar el modelo" variant="danger" small onPress={dropModel} />
          </>
        ) : (
          <Button
            label={aiProgress !== null ? `Descargando… ${Math.round(aiProgress * 100)} %` : `Descargar modelo (${MODEL_SIZE_LABEL})`}
            icon="download"
            loading={aiProgress !== null}
            disabled={aiReady === null}
            onPress={getModel}
          />
        )}
      </Card>

      <SectionTitle title="Widget" />
      <Card>
        <Text variant="small" muted>Mantén pulsado un hueco libre del escritorio, elige Widgets y busca Money Tracker. Muestra tu saldo, tus ingresos y gastos del mes y botones para añadir un movimiento.</Text>
      </Card>

      <SectionTitle title="Datos" />
      <Card padded={false} style={{ paddingHorizontal: 16 }}>
        <RowItem icon="export-variant" title="Exportar movimientos" hint="Compártelos como texto CSV para abrir en Excel" onPress={busy ? undefined : doExport} />
        <View style={{ height: 1, backgroundColor: theme.border }} />
        <RowItem icon="trash-can-outline" title="Borrar todos los datos" hint="Movimientos, presupuestos y ahorros" onPress={wipe} />
      </Card>

      <View style={{ alignItems: 'center', gap: 4, marginTop: 28 }}>
        <Text variant="small" muted>Money Tracker 1.0</Text>
        <Text variant="caption" faint style={{ textAlign: 'center' }}>Tus datos se guardan solo en este teléfono. Sin cuentas, sin conexión a bancos.</Text>
      </View>
    </Screen>
  );
}
