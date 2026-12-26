# Money Tracker

App Android de finanzas personales. Todo se guarda en el teléfono (SQLite), sin cuentas ni conexión a bancos, y funciona sin internet.

- Inicio: saldo disponible, ingresos, gastos y ahorro del mes
- Movimientos: alta, edición y borrado, búsqueda y filtros por fecha, categoría e importe
- Presupuestos mensuales por categoría
- Ahorros: objetivos con aportaciones y retiradas
- Estadísticas: evolución del saldo, ingresos frente a gastos y reparto por categorías
- Ajustes: moneda, saldo inicial, tema y color, categorías, exportar CSV, borrar datos
- Widget de Android con el saldo y botones para añadir ingresos o gastos

## Tecnología
Expo SDK 54 · React Native · TypeScript · Expo Router · expo-sqlite · react-native-svg · react-native-android-widget

## Estructura
- `app/` pantallas (Expo Router)
- `src/db/` esquema, migraciones y consultas
- `src/lib/` dinero, fechas y validación
- `src/state/` datos, ajustes y acciones
- `src/ui/` y `src/charts/` componentes y gráficos
- `src/widget/` widget de Android
- `signing/debug.keystore` clave fija para que las actualizaciones conserven los datos

## Compilar la APK
Sube el proyecto a GitHub: la pestaña Actions ejecuta "Build APK" y deja el archivo `MoneyTracker-apk` con `app-release.apk`.
También se puede compilar con EAS (`eas build -p android --profile apk`).

## Desarrollo
```
npm ci
npm run typecheck
npx expo prebuild --platform android
npx expo run:android
```
