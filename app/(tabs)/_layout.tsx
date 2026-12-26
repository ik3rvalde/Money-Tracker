import React from 'react';
import { Tabs } from 'expo-router';
import { TabBar } from '../../src/ui/TabBar';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: '#090B0A' } }}>
      <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
      <Tabs.Screen name="movimientos" options={{ title: 'Movimientos' }} />
      <Tabs.Screen name="presupuestos" options={{ title: 'Presupuestos' }} />
      <Tabs.Screen name="ahorros" options={{ title: 'Ahorros' }} />
      <Tabs.Screen name="estadisticas" options={{ title: 'Estadísticas' }} />
    </Tabs>
  );
}
