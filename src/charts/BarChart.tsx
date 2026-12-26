import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { useApp } from '../state/settings';
import { Text } from '../ui/primitives';
import { formatCompact } from '../lib/money';
import { niceMax } from './geometry';
import { useReveal } from './useReveal';

export interface BarGroup {
  label: string;
  a: number; // ingresos
  b: number; // gastos
}

/** Barras agrupadas (ingresos frente a gastos por mes). Al tocar un grupo se marca y se informa a quien lo use. */
export function BarChart({ data, height = 170, selected, onSelect }: { data: BarGroup[]; height?: number; selected: number | null; onSelect: (i: number) => void }) {
  const { theme } = useApp();
  const [w, setW] = useState(0);
  const reveal = useReveal(data.map((d) => `${d.a}:${d.b}`).join(','));
  const max = useMemo(() => niceMax(Math.max(1, ...data.flatMap((d) => [d.a, d.b]))), [data]);
  const gw = data.length ? w / data.length : 0;
  const bw = Math.max(6, Math.min(18, gw * 0.26));
  const innerH = height - 6;

  return (
    <View>
      <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Svg width={w} height={height}>
            {[0, 0.5, 1].map((f) => (
              <Line key={f} x1={0} x2={w} y1={innerH - innerH * f + 3} y2={innerH - innerH * f + 3} stroke={theme.border} strokeWidth={1} strokeDasharray={f === 0 ? undefined : '3 6'} />
            ))}
            {data.map((d, i) => {
              const cx = gw * i + gw / 2;
              const hA = (d.a / max) * innerH * reveal;
              const hB = (d.b / max) * innerH * reveal;
              const on = selected === i;
              return (
                <React.Fragment key={i}>
                  {on && <Rect x={gw * i + 2} y={0} width={gw - 4} height={height} rx={12} fill={theme.surface3} opacity={0.7} />}
                  <Rect x={cx - bw - 2} y={innerH - hA + 3} width={bw} height={Math.max(hA, d.a > 0 ? 2 : 0)} rx={bw / 2.4} fill={theme.income} opacity={on || selected === null ? 1 : 0.45} />
                  <Rect x={cx + 2} y={innerH - hB + 3} width={bw} height={Math.max(hB, d.b > 0 ? 2 : 0)} rx={bw / 2.4} fill={theme.expense} opacity={on || selected === null ? 1 : 0.45} />
                </React.Fragment>
              );
            })}
          </Svg>
        )}
        <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, flexDirection: 'row' }}>
          {data.map((_, i) => (
            <Pressable key={i} style={{ flex: 1 }} onPress={() => onSelect(i)} accessibilityLabel={`Seleccionar ${data[i].label}`} />
          ))}
        </View>
        <Text variant="caption" faint style={{ position: 'absolute', left: 2, top: -2 }}>{formatCompact(max)}</Text>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 8 }}>
        {data.map((d, i) => (
          <Text key={i} variant="caption" color={selected === i ? theme.text : theme.textFaint} style={{ flex: 1, textAlign: 'center' }}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  );
}
