import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { listCategories } from '../src/db/repo';
import type { TxType } from '../src/db/types';
import { useQuery } from '../src/state/data';
import { useActions } from '../src/state/actions';
import { useApp } from '../src/state/settings';
import { errorMessage } from '../src/lib/validation';
import { Icon } from '../src/ui/Icon';
import { Screen } from '../src/ui/Screen';
import { CategoryBadge } from '../src/ui/TxRow';
import { Button, Card, EmptyState, ErrorNote, IconButton, PressScale, Segmented, SectionTitle, Text } from '../src/ui/primitives';

export default function Categorias() {
  const router = useRouter();
  const { theme } = useApp();
  const actions = useActions();
  const [type, setType] = useState<TxType>('expense');
  const [error, setError] = useState<string | null>(null);
  const q = useQuery((db) => listCategories(db, { includeArchived: true }), []);
  const all = (q.data ?? []).filter((c) => c.type === type);
  const active = all.filter((c) => !c.archived);
  const archived = all.filter((c) => c.archived);

  return (
    <Screen title="Categorías" tabs={false} right={<IconButton icon="chevron-left" label="Volver" onPress={() => router.back()} />}>
      <Segmented value={type} onChange={setType} options={[{ value: 'expense', label: 'Gastos', color: theme.expense }, { value: 'income', label: 'Ingresos', color: theme.income }]} />
      {q.error ? <ErrorNote text={q.error} onRetry={q.reload} /> : null}
      {error ? <Text variant="small" color={theme.expense} style={{ marginTop: 12 }}>{error}</Text> : null}

      <View style={{ marginTop: 16 }}>
        <Button label="Nueva categoría" icon="plus" variant="secondary" onPress={() => router.push({ pathname: '/categoria', params: { tipo: type } })} />
      </View>

      {q.data && active.length === 0 ? (
        <Card style={{ marginTop: 16 }}>
          <EmptyState icon="shape-outline" title="No hay categorías" text="Crea al menos una para poder registrar movimientos de este tipo." />
        </Card>
      ) : null}

      {active.length > 0 ? (
        <Card padded={false} style={{ marginTop: 16, paddingHorizontal: 16 }}>
          {active.map((c, i) => (
            <PressScale key={c.id} onPress={() => router.push({ pathname: '/categoria', params: { id: String(c.id) } })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: theme.border }}>
                <CategoryBadge icon={c.icon} color={c.color} size={42} />
                <Text variant="heading" style={{ flex: 1, fontSize: 15.5 }}>{c.name}</Text>
                <Icon name="pencil-outline" size={20} color={theme.textFaint} />
              </View>
            </PressScale>
          ))}
        </Card>
      ) : null}

      {archived.length > 0 ? (
        <>
          <SectionTitle title="Archivadas" />
          <Text variant="caption" muted style={{ marginBottom: 8 }}>Ya no aparecen al crear movimientos, pero siguen en tu historial.</Text>
          <Card padded={false} style={{ paddingHorizontal: 16 }}>
            {archived.map((c, i) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: theme.border, opacity: 0.8 }}>
                <CategoryBadge icon={c.icon} color={c.color} size={42} />
                <Text variant="small" style={{ flex: 1 }}>{c.name}</Text>
                <Button label="Restaurar" variant="ghost" small onPress={() => { setError(null); actions.restoreCategory(c.id).catch((e) => setError(errorMessage(e))); }} />
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
