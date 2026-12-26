import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useApp } from '../state/settings';
import { useReveal } from './useReveal';

/** Barras finas, una por día. `highlight` marca el día de hoy; los días futuros se dibujan atenuados. */
export function MiniBars({ values, highlight, height = 56 }: { values: number[]; highlight: number; height?: number }) {
  const { theme } = useApp();
  const [w, setW] = useState(0);
  const reveal = useReveal(values.join(','), 700);
  const max = Math.max(1, ...values);
  const n = values.length;
  const slot = n ? w / n : 0;
  const bw = Math.max(2, slot * 0.58);
  return (
    <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={height}>
          {values.map((v, i) => {
            const h = Math.max(3, (v / max) * (height - 4)) * (v > 0 ? reveal : 1);
            const future = i > highlight;
            return (
              <Rect
                key={i}
                x={slot * i + (slot - bw) / 2}
                y={height - h}
                width={bw}
                height={h}
                rx={bw / 2}
                fill={i === highlight ? theme.accentBright : v > 0 ? theme.accent : theme.surface3}
                opacity={future ? 0.35 : v > 0 ? 0.9 : 1}
              />
            );
          })}
        </Svg>
      )}
    </View>
  );
}
