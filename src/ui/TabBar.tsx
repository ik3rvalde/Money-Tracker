import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/settings';
import { fonts } from '../theme/theme';
import { Icon } from './Icon';
import { Text } from './primitives';

const ICONS: Record<string, string> = {
  index: 'view-grid-outline',
  movimientos: 'swap-vertical',
  presupuestos: 'chart-donut',
  ahorros: 'piggy-bank-outline',
  estadisticas: 'chart-areaspline',
};
const LABELS: Record<string, string> = {
  index: 'Inicio',
  movimientos: 'Movimientos',
  presupuestos: 'Presupuestos',
  ahorros: 'Ahorros',
  estadisticas: 'Estadísticas',
};

function Item({ name, focused, onPress, onLongPress }: { name: string; focused: boolean; onPress: () => void; onLongPress: () => void }) {
  const { theme, tap } = useApp();
  const v = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: focused ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: 6 }).start();
  }, [focused, v]);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={LABELS[name]}
      onPress={() => {
        tap();
        onPress();
      }}
      onLongPress={onLongPress}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 62 }}
    >
      <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -1] }) }], alignItems: 'center', gap: 3 }}>
        <View style={{ width: 46, height: 28, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            style={{
              position: 'absolute',
              width: 46,
              height: 28,
              borderRadius: 14,
              backgroundColor: theme.accentSoft,
              opacity: v,
              transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }],
            }}
          />
          <Icon name={ICONS[name] ?? 'circle-outline'} size={22} color={focused ? theme.accentBright : theme.textFaint} />
        </View>
        <Text variant="caption" color={focused ? theme.text : theme.textFaint} style={{ fontSize: 10.5, fontFamily: focused ? fonts.semibold : fonts.medium }} numberOfLines={1}>
          {LABELS[name]}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/** Barra de navegación inferior flotante. */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const { theme } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingBottom: Math.max(insets.bottom, 10) }}>
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: theme.surface,
          borderRadius: 28,
          borderWidth: 1,
          borderColor: theme.border,
          paddingHorizontal: 4,
          ...Platform.select({ android: { elevation: 12 }, default: {} }),
        }}
      >
        {state.routes.map((route, i) => (
          <Item
            key={route.key}
            name={route.name}
            focused={state.index === i}
            onPress={() => {
              const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (state.index !== i && !e.defaultPrevented) navigation.navigate(route.name);
            }}
            onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
          />
        ))}
      </View>
    </View>
  );
}
