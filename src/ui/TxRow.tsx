import React from 'react';
import { View } from 'react-native';
import { useApp } from '../state/settings';
import { alpha } from '../theme/theme';
import type { Tx } from '../db/types';
import { Icon } from './Icon';
import { PressScale, Text } from './primitives';
import { relativeDayLabel } from '../lib/dates';

export function CategoryBadge({ icon, color, size = 44 }: { icon: string; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: alpha(color, 0.16), alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size * 0.5} color={color} />
    </View>
  );
}

export function TxRow({ tx, onPress, showDate = true }: { tx: Tx; onPress?: () => void; showDate?: boolean }) {
  const { theme, money } = useApp();
  const income = tx.type === 'income';
  return (
    <PressScale onPress={onPress} disabled={!onPress}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 }}>
        <CategoryBadge icon={tx.categoryIcon} color={tx.categoryColor} />
        <View style={{ flex: 1 }}>
          <Text variant="heading" numberOfLines={1} style={{ fontSize: 15.5 }}>{tx.note || tx.categoryName}</Text>
          <Text variant="caption" muted numberOfLines={1}>
            {tx.note ? `${tx.categoryName}` : ''}
            {tx.note && showDate ? ' · ' : ''}
            {showDate ? relativeDayLabel(tx.date) : ''}
          </Text>
        </View>
        <Text variant="amount" color={income ? theme.income : theme.text}>
          {income ? '+' : '−'}
          {money(tx.amountCents)}
        </Text>
      </View>
    </PressScale>
  );
}
