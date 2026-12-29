import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { TodayData } from './data';

export function TodayWidget({ data }: { data: TodayData }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: '#0E1211',
        borderRadius: 26,
        borderWidth: 1,
        borderColor: '#222927',
        padding: 14,
      }}
    >
      <FlexWidget style={{ flexDirection: 'column' }}>
        <TextWidget text="GASTADO HOY" maxLines={1} style={{ fontSize: 10, fontWeight: '600', color: '#93A19B' }} />
        <TextWidget text={data.today} maxLines={1} truncate="END" style={{ fontSize: 26, fontWeight: '700', color: '#EEF3F0' }} />
        <TextWidget text={`${data.monthLabel}: ${data.month}`} maxLines={1} truncate="END" style={{ fontSize: 11, color: '#93A19B' }} />
      </FlexWidget>
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'moneytracker://movimiento?tipo=expense' }}
        accessibilityLabel="Añadir gasto"
        style={{ height: 36, borderRadius: 18, backgroundColor: data.accent, justifyContent: 'center', alignItems: 'center' }}
      >
        <TextWidget text="+ Gasto" style={{ fontSize: 14, fontWeight: '700', color: '#04130D' }} />
      </FlexWidget>
    </FlexWidget>
  );
}
