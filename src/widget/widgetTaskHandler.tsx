import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { BalanceWidget } from './BalanceWidget';
import { BudgetWidget } from './BudgetWidget';
import { TodayWidget } from './TodayWidget';
import { loadBudgetData, loadTodayData, loadWidgetData } from './data';

/** Android llama a esto cuando se añade, redimensiona o toca refrescar el widget (aunque la app esté cerrada). */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      try {
        const name = props.widgetInfo.widgetName;
        if (name === 'Today') props.renderWidget(<TodayWidget data={await loadTodayData()} />);
        else if (name === 'Budget') props.renderWidget(<BudgetWidget data={await loadBudgetData()} />);
        else props.renderWidget(<BalanceWidget data={await loadWidgetData()} />);
      } catch {
        // Si falla la lectura, se conserva lo que ya mostraba el widget.
      }
      break;
    }
    default:
      break;
  }
}
