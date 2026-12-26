import React from 'react';
import { View } from 'react-native';
import { useApp } from '../state/settings';
import type { Category } from '../db/types';
import { Chip } from './primitives';

export function CategoryPicker({ categories, value, onChange }: { categories: Category[]; value: number | null; onChange: (id: number) => void }) {
  const { theme } = useApp();
  void theme;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {categories.map((c) => (
        <Chip key={c.id} label={c.name} icon={c.icon} color={c.color} active={value === c.id} onPress={() => onChange(c.id)} />
      ))}
    </View>
  );
}
