import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetData } from './data';

const BG = '#0E1211';
const BORDER = '#222927';
const INCOME = '#34D399';
const EXPENSE = '#F0766B';

function RoundButton({ label, color, uri, a11y }: { label: string; color: `#${string}`; uri: string; a11y: string }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      accessibilityLabel={a11y}
      style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: color, justifyContent: 'center', alignItems: 'center' }}
    >
      <TextWidget text={label} style={{ fontSize: 22, fontWeight: '700', color: '#04130D' }} />
    </FlexWidget>
  );
}

export function BalanceWidget({ data }: { data: WidgetData }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: BG,
        borderRadius: 26,
        borderWidth: 1,
        borderColor: BORDER,
        padding: 16,
      }}
    >
      <FlexWidget style={{ flex: 1, flexDirection: 'column', justifyContent: 'center' }}>
        <TextWidget text={`SALDO DISPONIBLE · ${data.month.toUpperCase()}`} maxLines={1} truncate="END" style={{ fontSize: 10, fontWeight: '600', color: '#93A19B' }} />
        <TextWidget text={data.balance} maxLines={1} truncate="END" style={{ fontSize: 28, fontWeight: '700', color: data.negative ? EXPENSE : '#EEF3F0' }} />
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
          <TextWidget text={`↑ ${data.income}`} maxLines={1} style={{ fontSize: 12, fontWeight: '600', color: INCOME }} />
          <TextWidget text={`   ↓ ${data.expense}`} maxLines={1} style={{ fontSize: 12, fontWeight: '600', color: EXPENSE }} />
        </FlexWidget>
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <RoundButton label="+" color={data.accent} uri="moneytracker://movimiento?tipo=income" a11y="Añadir ingreso" />
        <FlexWidget style={{ height: 8, width: 1 }} />
        <RoundButton label="−" color="#F0766B" uri="moneytracker://movimiento?tipo=expense" a11y="Añadir gasto" />
      </FlexWidget>
    </FlexWidget>
  );
}
