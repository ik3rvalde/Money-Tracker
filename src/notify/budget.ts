import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const CHANNEL = 'presupuestos';
let ready = false;

async function setup(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  if (!ready) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Avisos de presupuesto',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    ready = true;
  }
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Muestra el aviso de presupuesto. Nunca lanza errores: si no hay permiso, simplemente no avisa. */
export async function notifyBudget(title: string, body: string): Promise<void> {
  try {
    if (!(await setup())) return;
    await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null });
  } catch {
    // Sin permiso o sin servicio de notificaciones: no pasa nada.
  }
}
