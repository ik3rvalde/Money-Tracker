import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { BudgetWidgetData } from './data';

const WARN = '#F5B544';
const BAD = '#F0766B';

export function BudgetWidget({ data }: { data: BudgetWidgetData }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'center',
        backgroundColor: '#0E1211',
        borderRadius: 26,
        borderWidth: 1,
        borderColor: '#222927',
        padding: 16,
      }}
    >
      <TextWidget text={`PRESUPUESTOS · ${data.monthLabel.toUpperCase()}`} maxLines={1} truncate="END" style={{ fontSize: 10, fontWeight: '600', color: '#93A19B' }} />
      {data.items.length === 0 ? (
        <TextWidget text="Crea un presupuesto en la app para verlo aquí." style={{ fontSize: 13, color: '#93A19B', marginTop: 8 }} />
      ) : (
        data.items.map((b) => {
          const color = b.ratio >= 1 ? BAD : b.ratio >= 0.8 ? WARN : data.accent;
          const pct = Math.max(2, Math.min(100, Math.round(b.ratio * 100)));
          return (
            <FlexWidget key={b.name} style={{ flexDirection: 'column', marginTop: 8, width: 'match_parent' }}>
              <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent' }}>
                <TextWidget text={b.name} maxLines={1} truncate="END" style={{ fontSize: 12, fontWeight: '600', color: '#EEF3F0' }} />
                <TextWidget text={`${b.spent} / ${b.limit}`} maxLines={1} style={{ fontSize: 11, color: '#93A19B' }} />
              </FlexWidget>
              <FlexWidget style={{ height: 6, width: 'match_parent', borderRadius: 3, backgroundColor: '#222927', marginTop: 3, flexDirection: 'row' }}>
                <FlexWidget style={{ height: 6, flex: pct, borderRadius: 3, backgroundColor: color }} />
                <FlexWidget style={{ height: 6, flex: 100 - pct }} />
              </FlexWidget>
            </FlexWidget>
          );
        })
      )}
    </FlexWidget>
  );
}
