import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useApp } from '../state/settings';
import { addDays, daysInMonth, isValidISO, longDate, monthLabel, shiftMonth, todayISO, weekdayMonFirst } from '../lib/dates';
import { radius } from '../theme/theme';
import { Icon } from './Icon';
import { Chip, IconButton, Text } from './primitives';

const WEEK = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Calendario mensual sencillo. */
export function Calendar({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const { theme, tap } = useApp();
  const [ym, setYm] = useState(value.slice(0, 7));
  const today = todayISO();
  const first = `${ym}-01`;
  const offset = weekdayMonFirst(first);
  const total = daysInMonth(ym);
  const cells: (string | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push(`${ym}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  return (
    <View style={{ backgroundColor: theme.surface2, borderRadius: radius.lg, borderWidth: 1, borderColor: theme.border, padding: 12, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="chevron-left" label="Mes anterior" size={36} onPress={() => setYm(shiftMonth(ym, -1))} />
        <Text variant="heading">{monthLabel(ym)}</Text>
        <IconButton icon="chevron-right" label="Mes siguiente" size={36} onPress={() => setYm(shiftMonth(ym, 1))} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map((w) => (
          <View key={w} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
            <Text variant="caption" faint>{w}</Text>
          </View>
        ))}
      </View>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {r.map((d, j) => {
            const sel = d === value;
            return (
              <View key={j} style={{ flex: 1, alignItems: 'center' }}>
                {d ? (
                  <Pressable
                    onPress={() => {
                      tap();
                      onChange(d);
                    }}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: sel ? theme.accent : 'transparent',
                      borderWidth: d === today && !sel ? 1 : 0,
                      borderColor: theme.accent,
                    }}
                  >
                    <Text variant="small" color={sel ? theme.onAccent : theme.text} style={{ fontVariant: ['tabular-nums'] }}>{Number(d.slice(8))}</Text>
                  </Pressable>
                ) : (
                  <View style={{ width: 38, height: 38 }} />
                )}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Selector de fecha con atajos (hoy, ayer) y calendario desplegable. */
export function DateField({ label = 'Fecha', value, onChange }: { label?: string; value: string; onChange: (iso: string) => void }) {
  const { theme } = useApp();
  const [open, setOpen] = useState(false);
  const today = todayISO();
  const yesterday = addDays(today, -1);
  const safe = isValidISO(value) ? value : today;
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label" muted>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip label="Hoy" active={safe === today} onPress={() => { onChange(today); setOpen(false); }} />
        <Chip label="Ayer" active={safe === yesterday} onPress={() => { onChange(yesterday); setOpen(false); }} />
        <Chip label={safe === today || safe === yesterday ? 'Otro día' : longDate(safe)} icon="calendar-month-outline" active={open || (safe !== today && safe !== yesterday)} onPress={() => setOpen((o) => !o)} />
      </View>
      {open ? (
        <Calendar
          value={safe}
          onChange={(d) => {
            onChange(d);
            setOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}
