import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';

/** Devuelve un progreso de 0 a 1 que se reinicia cuando cambia `key`; sirve para animar el dibujado de los gráficos. */
export function useReveal(key: unknown, duration = 850): number {
  const [p, setP] = useState(0);
  useEffect(() => {
    const v = new Animated.Value(0);
    const id = v.addListener(({ value }) => setP(value));
    Animated.timing(v, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => {
      v.removeListener(id);
      v.stopAnimation();
    };
  }, [key, duration]);
  return p;
}
