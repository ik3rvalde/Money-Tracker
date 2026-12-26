import React from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/settings';
import { monthLabel, shiftMonth } from '../lib/dates';
import { Icon } from './Icon';
import { IconButton, PressScale, Text } from './primitives';

/** Botón flotante principal de cada pantalla. */
export function Fab({ onPress, label, icon = 'plus' }: { onPress: () => void; label: string; icon?: string }) {
  const { theme, tap } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', right: 20, bottom: 92 + Math.max(insets.bottom, 10) }}>
      <PressScale
        onPress={() => {
          tap();
          onPress();
        }}
      >
        <View accessibilityRole="button" accessibilityLabel={label} style={{ width: 60, height: 60, borderRadius: 22, overflow: 'hidden', elevation: 8 }}>
          <LinearGradient colors={[theme.accentBright, theme.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={icon} size={30} color={theme.onAccent} />
          </LinearGradient>
        </View>
      </PressScale>
    </View>
  );
}

/** Selector de mes con flechas. No deja avanzar más allá de `maxYm`. */
export function MonthSwitcher({ ym, onChange, maxYm }: { ym: string; onChange: (ym: string) => void; maxYm?: string }) {
  const atMax = maxYm ? ym >= maxYm : false;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <IconButton icon="chevron-left" label="Mes anterior" size={40} onPress={() => onChange(shiftMonth(ym, -1))} />
      <Text variant="heading">{monthLabel(ym)}</Text>
      <View style={{ opacity: atMax ? 0.3 : 1 }} pointerEvents={atMax ? 'none' : 'auto'}>
        <IconButton icon="chevron-right" label="Mes siguiente" size={40} onPress={() => onChange(shiftMonth(ym, 1))} />
      </View>
    </View>
  );
}

export function Row({ children, gap = 12, style }: { children: React.ReactNode; gap?: number; style?: object }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

/** Interruptor con el estilo de la app. */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { theme, tap } = useApp();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onChange(!value);
      }}
      style={{ width: 52, height: 30, borderRadius: 15, backgroundColor: value ? theme.accent : theme.surface3, padding: 3, justifyContent: 'center' }}
    >
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: value ? theme.onAccent : theme.textMuted, alignSelf: value ? 'flex-end' : 'flex-start' }} />
    </Pressable>
  );
}
