import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { useApp } from '../state/settings';
import { Text } from '../ui/primitives';
import { useReveal } from './useReveal';

export interface DonutSlice {
  key: string;
  value: number;
  color: string;
}

/** Anillo de reparto. `selected` resalta un trozo y `center` pinta el texto del centro. */
export function Donut({ slices, size = 190, thickness = 22, selected, center }: { slices: DonutSlice[]; size?: number; thickness?: number; selected?: string | null; center?: React.ReactNode }) {
  const { theme } = useApp();
  const reveal = useReveal(slices.map((s) => `${s.key}:${s.value}`).join(','));
  const total = slices.reduce((a, s) => a + s.value, 0);
  const r = (size - thickness - 8) / 2;
  const C = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 4 : 0;
  let acc = 0;

  return (
    <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={theme.surface2} strokeWidth={thickness} fill="none" />
          {total > 0 &&
            slices.map((s) => {
              const frac = s.value / total;
              const len = Math.max(0, frac * C - gap) * reveal;
              const start = acc * C;
              acc += frac;
              const on = selected === s.key;
              return (
                <Circle
                  key={s.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={s.color}
                  strokeWidth={on ? thickness + 6 : thickness}
                  strokeOpacity={selected && !on ? 0.35 : 1}
                  strokeDasharray={`${len} ${C}`}
                  strokeDashoffset={-start}
                  strokeLinecap="butt"
                  fill="none"
                />
              );
            })}
        </G>
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center', width: size - thickness * 2 - 24 }}>{center}</View>
    </View>
  );
}
