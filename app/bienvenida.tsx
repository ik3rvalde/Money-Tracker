import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useApp } from '../src/state/settings';
import { CURRENCIES, parseAmount } from '../src/lib/money';
import { errorMessage } from '../src/lib/validation';
import { Button, Chip, Field, FadeIn, Text } from '../src/ui/primitives';

const BARS = [92, 150, 210];

/** Las tres barras crecen una tras otra y la moneda cae encima. */
function Logo() {
  const { theme } = useApp();
  const grow = useRef(BARS.map(() => new Animated.Value(0))).current;
  const coin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.stagger(
        140,
        grow.map((v) => Animated.timing(v, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: false }))
      ),
      Animated.spring(coin, { toValue: 1, useNativeDriver: true, speed: 9, bounciness: 14 }),
    ]).start();
  }, [grow, coin]);
  return (
    <View style={{ height: 270, width: 190, justifyContent: 'flex-end', alignItems: 'flex-end', flexDirection: 'row', gap: 14 }}>
      {BARS.map((h, i) => (
        <Animated.View key={i} style={{ width: 52, height: grow[i].interpolate({ inputRange: [0, 1], outputRange: [0, h] }), borderRadius: 16, overflow: 'hidden' }}>
          <LinearGradient colors={[theme.accentBright, theme.accent]} style={{ flex: 1 }} start={{ x: 0.6, y: 0 }} end={{ x: 0, y: 1 }} />
        </Animated.View>
      ))}
      <Animated.View
        style={{
          position: 'absolute',
          right: 0,
          top: 270 - 210 - 46,
          width: 38,
          height: 38,
          borderRadius: 19,
          backgroundColor: theme.warning,
          opacity: coin,
          transform: [{ translateY: coin.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) }],
        }}
      />
    </View>
  );
}

export default function Bienvenida() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, settings, update, tap } = useApp();
  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState(settings.currency);
  const [initial, setInitial] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const next = () => {
    tap();
    setStep((s) => s + 1);
  };

  const finish = async () => {
    setError(null);
    const cents = initial.trim() === '' ? 0 : parseAmount(initial);
    if (cents === null) {
      setError('Escribe una cantidad válida, por ejemplo 1250,50.');
      setStep(1);
      return;
    }
    setBusy(true);
    try {
      await update({ currency, initialBalanceCents: cents, onboarded: true });
      tap('success');
      router.replace('/(tabs)');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const dots = (
    <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: i === step ? 22 : 7, height: 7, borderRadius: 4, backgroundColor: i === step ? theme.accent : theme.border }} />
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20, paddingHorizontal: 24 }}>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {step === 0 ? (
          <View key="s0" style={{ alignItems: 'center', gap: 28 }}>
            <Logo />
            <FadeIn delay={1200} style={{ alignItems: 'center', gap: 10 }}>
              <Text variant="display" style={{ textAlign: 'center' }}>Money Tracker</Text>
              <Text variant="body" muted style={{ textAlign: 'center', maxWidth: 300 }}>
                Apunta tus gastos e ingresos, controla tus presupuestos y ahorra para lo que quieras. Todo se guarda solo en tu teléfono.
              </Text>
            </FadeIn>
          </View>
        ) : null}

        {step === 1 ? (
          <FadeIn key="s1" style={{ gap: 22 }}>
            <View style={{ gap: 8 }}>
              <Text variant="title">Tu moneda</Text>
              <Text variant="body" muted>Podrás cambiarla cuando quieras en Ajustes.</Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CURRENCIES.map((c) => (
                <Chip key={c.code} label={`${c.symbol} ${c.code}`} active={currency === c.code} onPress={() => setCurrency(c.code)} />
              ))}
            </View>
            <Field
              label="¿Cuánto dinero tienes ahora? (opcional)"
              value={initial}
              onChangeText={(t) => setInitial(t.replace(/[^0-9.,]/g, ''))}
              placeholder="0,00"
              keyboardType="decimal-pad"
              maxLength={14}
              error={error}
            />
          </FadeIn>
        ) : null}

        {step === 2 ? (
          <FadeIn key="s2" style={{ gap: 18 }}>
            <Text variant="title">Todo listo</Text>
            <View style={{ gap: 14 }}>
              <Text variant="body" muted>• Toca + para apuntar un gasto o un ingreso.</Text>
              <Text variant="body" muted>• En Presupuestos pones un límite por categoría y te avisa cuando te acercas.</Text>
              <Text variant="body" muted>• En Ahorros creas objetivos y vas apartando dinero.</Text>
              <Text variant="body" muted>• Si quieres, en Ajustes puedes activar la IA del móvil: sugiere la categoría al escribir la nota, sin internet.</Text>
            </View>
          </FadeIn>
        ) : null}
      </View>

      <View style={{ gap: 18 }}>
        {dots}
        {step < 2 ? <Button label={step === 0 ? 'Empezar' : 'Siguiente'} onPress={next} /> : <Button label="Entrar" onPress={finish} loading={busy} />}
      </View>
    </View>
  );
}
