import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop, Circle } from 'react-native-svg';
import { useApp } from '../state/settings';
import { Text } from '../ui/primitives';
import { smoothPath, type Pt } from './geometry';
import { useReveal } from './useReveal';

export interface AreaPoint {
  label: string;
  value: number;
}

const PAD_T = 14;
const PAD_B = 6;
const PAD_X = 6;

/** Línea suave con relleno. Se puede tocar o arrastrar el dedo para ver cada valor. */
export function AreaChart({ data, height = 180 }: { data: AreaPoint[]; height?: number }) {
  const { theme, money } = useApp();
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const reveal = useReveal(data.map((d) => d.value).join(','));

  const geo = useMemo(() => {
    if (w <= 0 || data.length === 0) return null;
    const vals = data.map((d) => d.value);
    let min = Math.min(...vals);
    let max = Math.max(...vals);
    if (min === max) {
      min -= 100;
      max += 100;
    }
    const span = max - min;
    const innerW = w - PAD_X * 2;
    const innerH = height - PAD_T - PAD_B;
    const pts: Pt[] = data.map((d, i) => ({
      x: PAD_X + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW),
      y: PAD_T + (1 - (d.value - min) / span) * innerH,
    }));
    const line = smoothPath(pts);
    const area = `${line} L${pts[pts.length - 1].x} ${height - PAD_B} L${pts[0].x} ${height - PAD_B} Z`;
    const zeroY = min < 0 && max > 0 ? PAD_T + (1 - (0 - min) / span) * innerH : null;
    return { pts, line, area, zeroY };
  }, [data, w, height]);

  const pick = (x: number) => {
    if (!geo) return;
    let best = 0;
    let bd = Infinity;
    geo.pts.forEach((p, i) => {
      const d = Math.abs(p.x - x);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    setSel(best);
  };

  const active = sel !== null && geo ? { p: geo.pts[sel], d: data[sel] } : null;
  const last = data.length ? data.length - 1 : 0;
  const ring = active ? active.p : geo?.pts[last];

  return (
    <View>
      <View
        style={{ height }}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        onTouchStart={(e) => pick(e.nativeEvent.locationX)}
        onTouchMove={(e) => pick(e.nativeEvent.locationX)}
      >
        {geo && (
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={theme.accent} stopOpacity={0.34} />
                <Stop offset="1" stopColor={theme.accent} stopOpacity={0} />
              </LinearGradient>
              <ClipPath id="reveal">
                <Rect x={0} y={0} width={w * reveal} height={height} />
              </ClipPath>
            </Defs>
            {[0.25, 0.5, 0.75].map((f) => (
              <Line key={f} x1={0} x2={w} y1={PAD_T + (height - PAD_T - PAD_B) * f} y2={PAD_T + (height - PAD_T - PAD_B) * f} stroke={theme.border} strokeWidth={1} strokeDasharray="3 6" />
            ))}
            {geo.zeroY !== null && <Line x1={0} x2={w} y1={geo.zeroY} y2={geo.zeroY} stroke={theme.textFaint} strokeWidth={1} />}
            <G clipPath="url(#reveal)">
              <Path d={geo.area} fill="url(#areaFill)" />
              <Path d={geo.line} stroke={theme.accentBright} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </G>
            {active && <Line x1={active.p.x} x2={active.p.x} y1={PAD_T - 6} y2={height - PAD_B} stroke={theme.textFaint} strokeWidth={1} strokeDasharray="2 4" />}
            {ring && reveal > 0.95 && (
              <>
                <Circle cx={ring.x} cy={ring.y} r={9} fill={theme.accent} opacity={0.18} />
                <Circle cx={ring.x} cy={ring.y} r={4.5} fill={theme.bg} stroke={theme.accentBright} strokeWidth={2.5} />
              </>
            )}
          </Svg>
        )}
        {active && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: Math.max(0, Math.min(w - 118, active.p.x - 59)),
              width: 118,
              paddingVertical: 6,
              borderRadius: 12,
              alignItems: 'center',
              backgroundColor: theme.surface3,
              borderWidth: 1,
              borderColor: theme.border,
            }}
          >
            <Text variant="caption" muted>{active.d.label}</Text>
            <Text variant="small" style={{ fontFamily: 'Sora_600SemiBold' }}>{money(active.d.value)}</Text>
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingHorizontal: PAD_X }}>
        {data.map((d, i) => (
          <Text key={i} variant="caption" color={sel === i ? theme.text : theme.textFaint} style={{ width: 30, textAlign: 'center', marginHorizontal: -6 }}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  );
}
