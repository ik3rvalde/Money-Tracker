import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { countTransactions } from '../src/db/repo';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as NavigationBar from 'expo-navigation-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SQLiteProvider } from 'expo-sqlite';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Sora_600SemiBold, Sora_700Bold } from '@expo-google-fonts/sora';
import { DB_NAME, migrate } from '../src/db/schema';
import { DataProvider } from '../src/state/data';
import { SettingsProvider, useApp } from '../src/state/settings';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});

export const unstable_settings = { initialRouteName: '(tabs)' };

function Shell() {
  const { theme, ready, settings, update } = useApp();
  const db = useSQLiteContext();
  const router = useRouter();

  // Primera vez: bienvenida. Quien ya tenía movimientos de antes no la ve.
  useEffect(() => {
    if (!ready || settings.onboarded) return;
    countTransactions(db)
      .then((n) => (n > 0 ? update({ onboarded: true }) : router.replace('/bienvenida')))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, settings.onboarded]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useEffect(() => {
    NavigationBar.setButtonStyleAsync('light').catch(() => {});
  }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: theme.bg }} />;

  const modal = { presentation: 'modal' as const, animation: 'slide_from_bottom' as const };
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg }, animation: 'fade_from_bottom' }}>
        <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
        <Stack.Screen name="bienvenida" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="movimiento" options={modal} />
        <Stack.Screen name="deuda" options={modal} />
        <Stack.Screen name="deudas" />
        <Stack.Screen name="deuda-detalle" />
        <Stack.Screen name="comparar" />
        <Stack.Screen name="presupuesto" options={modal} />
        <Stack.Screen name="meta" options={modal} />
        <Stack.Screen name="categoria" options={modal} />
        <Stack.Screen name="meta-detalle" />
        <Stack.Screen name="categorias" />
        <Stack.Screen name="ajustes" />
      </Stack>
    </>
  );
}

export default function Root() {
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Sora_600SemiBold, Sora_700Bold });

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#090B0A' }}>
      <SafeAreaProvider>
        <SQLiteProvider databaseName={DB_NAME} onInit={migrate}>
          <DataProvider>
            <SettingsProvider>
              <Shell />
            </SettingsProvider>
          </DataProvider>
        </SQLiteProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

