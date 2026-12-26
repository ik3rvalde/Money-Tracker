import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, type StyleProp, type TextStyle } from 'react-native';
import { useApp } from '../state/settings';
import { Text, type TextVariant } from './primitives';

/** Cifra que cuenta hasta su valor cada vez que cambia. */
export function AnimatedMoney({ cents, variant = 'amount', color, style, sign, round }: { cents: number; variant?: TextVariant; color?: string; style?: StyleProp<TextStyle>; sign?: boolean; round?: boolean }) {
  const { money } = useApp();
  const v = useRef(new Animated.Value(cents)).current;
  const [shown, setShown] = useState(cents);

  useEffect(() => {
    const id = v.addListener(({ value }) => setShown(Math.round(value)));
    return () => v.removeListener(id);
  }, [v]);

  useEffect(() => {
    Animated.timing(v, { toValue: cents, duration: 750, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [cents, v]);

  return (
    <Text variant={variant} color={color} style={style} numberOfLines={1} adjustsFontSizeToFit>
      {money(shown, { sign, round })}
    </Text>
  );
}
