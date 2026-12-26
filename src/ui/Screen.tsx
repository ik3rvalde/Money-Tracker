import React from 'react';
import { RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useApp } from '../state/settings';
import { IconButton, Text } from './primitives';

interface ScreenProps {
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  /** Espacio inferior para que la barra flotante no tape el contenido. */
  tabs?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
}

/** Pantalla principal con cabecera grande y desplazamiento. */
export function Screen({ title, subtitle, right, children, tabs = true, refreshing, onRefresh, contentStyle }: ScreenProps) {
  const { theme } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView
        contentContainerStyle={[{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: (tabs ? 112 : 32) + insets.bottom }, contentStyle]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={theme.accent} colors={[theme.accent]} progressBackgroundColor={theme.surface2} /> : undefined}
      >
        {(title || right) && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, minHeight: 48 }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              {subtitle ? <Text variant="label" muted style={{ marginBottom: 4 }}>{subtitle}</Text> : null}
              {title ? <Text variant="title">{title}</Text> : null}
            </View>
            {right}
          </View>
        )}
        {children}
      </ScrollView>
    </View>
  );
}

interface ModalProps {
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** Pantalla emergente a pantalla completa con botón de cerrar y pie fijo para las acciones. */
export function ModalScreen({ title, children, footer }: ModalProps) {
  const { theme } = useApp();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={{ paddingTop: Math.max(insets.top, 12) + 4, paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="title" style={{ fontSize: 22 }}>{title}</Text>
        <IconButton icon="close" label="Cerrar" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} size={40} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28, gap: 18 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 12) + 4, gap: 10, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.bg }}>{footer}</View> : null}
    </View>
  );
}
