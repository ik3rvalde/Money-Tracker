import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface Props {
  name: string;
  size?: number;
  color?: string;
}

/** Los iconos de las categorías se guardan como texto; si alguno no existiera, se muestra un círculo. */
export function Icon({ name, size = 22, color = '#fff' }: Props) {
  const valid = name in (MaterialCommunityIcons.glyphMap as Record<string, number>);
  return <MaterialCommunityIcons name={(valid ? name : 'circle-outline') as IconName} size={size} color={color} />;
}

/** Iconos que se pueden elegir al crear categorías y objetivos. */
export const PICKABLE_ICONS: string[] = [
  'food-apple-outline', 'silverware-fork-knife', 'coffee-outline', 'cart-outline', 'car-outline', 'bus', 'airplane', 'gas-station-outline',
  'home-outline', 'flash-outline', 'wifi', 'phone-outline', 'gamepad-variant-outline', 'movie-open-outline', 'music-note', 'dumbbell',
  'heart-pulse', 'pill', 'tshirt-crew-outline', 'shoe-sneaker', 'school-outline', 'book-open-variant', 'gift-outline', 'paw',
  'baby-face-outline', 'laptop', 'tools', 'bank-outline', 'briefcase-outline', 'cash-plus', 'piggy-bank-outline', 'chart-line',
  'beach', 'diamond-stone', 'shield-check-outline', 'autorenew', 'dots-horizontal-circle-outline', 'star-outline',
];
