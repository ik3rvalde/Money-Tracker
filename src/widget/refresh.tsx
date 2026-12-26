import React from 'react';
import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { BalanceWidget } from './BalanceWidget';
import { loadWidgetData } from './data';

/** Vuelve a pintar el widget con los datos actuales. No hace nada fuera de Android y nunca lanza errores. */
export function refreshWidget(db: SQLiteDatabase): void {
  if (Platform.OS !== 'android') return;
  loadWidgetData(db)
    .then((data) =>
      requestWidgetUpdate({
        widgetName: 'Balance',
        renderWidget: () => <BalanceWidget data={data} />,
        widgetNotFound: () => {},
      })
    )
    .catch(() => {});
}
