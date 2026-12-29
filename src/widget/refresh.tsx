import React from 'react';
import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { BalanceWidget } from './BalanceWidget';
import { BudgetWidget } from './BudgetWidget';
import { TodayWidget } from './TodayWidget';
import { loadBudgetData, loadTodayData, loadWidgetData } from './data';

const push = (widgetName: string, render: () => React.ReactElement) =>
  requestWidgetUpdate({ widgetName, renderWidget: render, widgetNotFound: () => {} }).catch(() => {});

/** Vuelve a pintar los widgets con los datos actuales. No hace nada fuera de Android y nunca lanza errores. */
export function refreshWidget(db: SQLiteDatabase): void {
  if (Platform.OS !== 'android') return;
  loadWidgetData(db).then((data) => push('Balance', () => <BalanceWidget data={data} />)).catch(() => {});
  loadTodayData(db).then((data) => push('Today', () => <TodayWidget data={data} />)).catch(() => {});
  loadBudgetData(db).then((data) => push('Budget', () => <BudgetWidget data={data} />)).catch(() => {});
}
