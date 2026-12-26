import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useApp } from '../state/settings';
import { fonts, radius, space } from '../theme/theme';
import { Icon } from './Icon';

// ───────────── Texto ─────────────

export type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'small' | 'caption' | 'label' | 'amount';

const TEXT_STYLES: Record<TextVariant, TextStyle> = {
  display: { fontFamily: fonts.display, fontSize: 36, lineHeight: 42, letterSpacing: -1 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  label: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.1, textTransform: 'uppercase' },
  amount: { fontFamily: fonts.heading, fontSize: 16, lineHeight: 22, fontVariant: ['tabular-nums'] },
};

interface TextProps {
  variant?: TextVariant;
  color?: string;
  muted?: boolean;
  faint?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  children?: React.ReactNode;
  onPress?: () => void;
  adjustsFontSizeToFit?: boolean;
}

export function Text({ variant = 'body', color, muted, faint, style, ...rest }: TextProps) {
  const { theme } = useApp();
  const c = color ?? (faint ? theme.textFaint : muted ? theme.textMuted : theme.text);
  return <RNText {...rest} allowFontScaling={false} style={[TEXT_STYLES[variant], { color: c }, style]} />;
}

// ───────────── Aparición suave ─────────────

export function FadeIn({ children, delay = 0, style, distance = 14 }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle>; distance?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }] }]}>{children}</Animated.View>
  );
}

// ───────────── Tarjeta ─────────────

export function Card({ children, style, onPress, padded = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; padded?: boolean }) {
  const { theme, tap } = useApp();
  const base: ViewStyle = {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.lg,
    padding: padded ? space.lg : 0,
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <PressScale onPress={() => { tap(); onPress(); }} style={[base, style]}>
      {children}
    </PressScale>
  );
}

export function PressScale({ children, onPress, style, disabled, onLongPress }: { children: React.ReactNode; onPress?: () => void; onLongPress?: () => void; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 0 }).start();
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} disabled={disabled} onPressIn={() => to(0.97)} onPressOut={() => to(1)}>
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

// ───────────── Botones ─────────────

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, small, style }: ButtonProps) {
  const { theme, tap } = useApp();
  const colors = {
    primary: { bg: theme.accent, fg: theme.onAccent, border: theme.accent },
    secondary: { bg: theme.surface2, fg: theme.text, border: theme.border },
    ghost: { bg: 'transparent', fg: theme.accentBright, border: 'transparent' },
    danger: { bg: 'transparent', fg: theme.expense, border: theme.expense + '55' },
  }[variant];
  const off = disabled || loading;
  return (
    <PressScale
      disabled={off}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.md,
          height: small ? 40 : 54,
          paddingHorizontal: small ? 16 : 22,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: off ? 0.5 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={colors.fg} /> : icon ? <Icon name={icon} size={small ? 18 : 20} color={colors.fg} /> : null}
      {!loading && <RNText allowFontScaling={false} style={{ fontFamily: fonts.semibold, fontSize: small ? 14 : 16, color: colors.fg }}>{label}</RNText>}
    </PressScale>
  );
}

export function IconButton({ icon, onPress, label, size = 44, color, bg }: { icon: string; onPress: () => void; label: string; size?: number; color?: string; bg?: string }) {
  const { theme, tap } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg ?? theme.surface2,
        borderColor: theme.border,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={size * 0.5} color={color ?? theme.text} />
    </Pressable>
  );
}

// ───────────── Etiquetas y selectores ─────────────

export function Chip({ label, active, onPress, icon, color }: { label: string; active?: boolean; onPress?: () => void; icon?: string; color?: string }) {
  const { theme, tap } = useApp();
  const accent = color ?? theme.accent;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 38,
        paddingHorizontal: 14,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: active ? accent : theme.border,
        backgroundColor: active ? accent + '24' : theme.surface,
      }}
    >
      {icon ? <Icon name={icon} size={16} color={active ? accent : theme.textMuted} /> : null}
      <RNText allowFontScaling={false} style={{ fontFamily: fonts.medium, fontSize: 13.5, color: active ? theme.text : theme.textMuted }}>{label}</RNText>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string; color?: string }[]; value: T; onChange: (v: T) => void }) {
  const { theme, tap } = useApp();
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useRef(new Animated.Value(idx)).current;
  const w = useRef(0);
  useEffect(() => {
    Animated.spring(x, { toValue: idx, useNativeDriver: true, speed: 22, bounciness: 3 }).start();
  }, [idx, x]);
  const [width, setWidth] = React.useState(0);
  const segW = width / options.length;
  const active = options[idx];
  return (
    <View
      onLayout={(e) => {
        w.current = e.nativeEvent.layout.width;
        setWidth(e.nativeEvent.layout.width);
      }}
      style={{ flexDirection: 'row', backgroundColor: theme.surface2, borderRadius: radius.md, padding: 4, borderWidth: 1, borderColor: theme.border }}
    >
      {width > 0 && (
        <Animated.View
          style={{
            position: 'absolute',
            top: 4,
            left: 4,
            width: segW - 8 / options.length,
            height: 40,
            borderRadius: radius.md - 4,
            backgroundColor: (active.color ?? theme.accent) + '2B',
            borderWidth: 1,
            borderColor: (active.color ?? theme.accent) + '88',
            transform: [{ translateX: x.interpolate({ inputRange: options.map((_, i) => i), outputRange: options.map((_, i) => i * segW) }) }],
          }}
        />
      )}
      {options.map((o) => (
        <Pressable
          key={o.value}
          style={{ flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' }}
          onPress={() => {
            tap();
            onChange(o.value);
          }}
        >
          <RNText allowFontScaling={false} style={{ fontFamily: fonts.semibold, fontSize: 14, color: o.value === value ? theme.text : theme.textMuted }}>{o.label}</RNText>
        </Pressable>
      ))}
    </View>
  );
}

// ───────────── Campos ─────────────

export function Field({ label, error, ...input }: { label: string; error?: string | null } & TextInputProps) {
  const { theme } = useApp();
  const [focus, setFocus] = React.useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" muted>{label}</Text>
      <TextInput
        {...input}
        allowFontScaling={false}
        placeholderTextColor={theme.textFaint}
        selectionColor={theme.accent}
        onFocus={(e) => {
          setFocus(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          input.onBlur?.(e);
        }}
        style={[
          {
            height: 52,
            borderRadius: radius.md,
            paddingHorizontal: 16,
            backgroundColor: theme.surface2,
            borderWidth: 1,
            borderColor: error ? theme.expense : focus ? theme.accent : theme.border,
            color: theme.text,
            fontFamily: fonts.medium,
            fontSize: 16,
          },
          input.style,
        ]}
      />
      {error ? <Text variant="caption" color={theme.expense}>{error}</Text> : null}
    </View>
  );
}

// ───────────── Progreso ─────────────

export function ProgressBar({ value, color, height = 8, track }: { value: number; color: string; height?: number; track?: string }) {
  const { theme } = useApp();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: Math.max(0, Math.min(1, value)), duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value, v]);
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? theme.surface3, overflow: 'hidden' }}>
      <Animated.View style={{ height, borderRadius: height, backgroundColor: color, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

// ───────────── Estados vacíos ─────────────

export function EmptyState({ icon, title, text, action }: { icon: string; title: string; text: string; action?: React.ReactNode }) {
  const { theme } = useApp();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 10 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: theme.accentSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
        <Icon name={icon} size={32} color={theme.accentBright} />
      </View>
      <Text variant="heading" style={{ textAlign: 'center' }}>{title}</Text>
      <Text variant="small" muted style={{ textAlign: 'center', maxWidth: 280 }}>{text}</Text>
      {action ? <View style={{ marginTop: 10 }}>{action}</View> : null}
    </View>
  );
}

export function ErrorNote({ text, onRetry }: { text: string; onRetry?: () => void }) {
  const { theme } = useApp();
  return (
    <Card style={{ borderColor: theme.expense + '66', gap: 10 }}>
      <Text variant="small" color={theme.expense}>{text}</Text>
      {onRetry ? <Button label="Reintentar" onPress={onRetry} variant="secondary" small /> : null}
    </Card>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { theme } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.md }}>
      <Text variant="heading">{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <RNText allowFontScaling={false} style={{ fontFamily: fonts.semibold, fontSize: 13, color: theme.accentBright }}>{action}</RNText>
        </Pressable>
      ) : null}
    </View>
  );
}
