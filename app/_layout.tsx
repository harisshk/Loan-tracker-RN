import { useEffect, useState } from 'react';
import { Appearance, AppState, Platform } from 'react-native';
import { DarkTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { registerForPushNotificationsAsync } from '../utils/notifications';
import {
  getSmsAutoSyncEnabled,
  hasSmsPermissions,
  isAndroidSmsSupported,
  subscribeToIncomingSms,
  syncAndroidSms,
} from '../utils/androidSms';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '../constants/dashboardTheme';

// The app is dark only: keeps system pickers, alerts and the keyboard in step.
if (Platform.OS !== 'web') Appearance.setColorScheme('dark');

const navigationTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.page, card: colors.page, text: colors.text, primary: colors.primary },
};

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [isReady, setIsReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    registerForPushNotificationsAsync();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android' || !isAuthenticated || !isAndroidSmsSupported()) {
      return;
    }

    const runAutoSync = async () => {
      const enabled = await getSmsAutoSyncEnabled();
      if (!enabled) return;
      const permOk = await hasSmsPermissions();
      if (!permOk) return;
      await syncAndroidSms();
    };

    runAutoSync();
    const unsubscribeSms = subscribeToIncomingSms();
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        runAutoSync();
      }
    });

    return () => {
      unsubscribeSms();
      appStateSub.remove();
    };
  }, [isAuthenticated]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const user = await AsyncStorage.getItem('@auth_user');
        setIsAuthenticated(!!user);
      } catch (e) {
        setIsAuthenticated(false);
      } finally {
        setIsReady(true);
      }
    };
    checkAuth();
  }, [segments]);

  useEffect(() => {
    if (!isReady) return;

    const inAuthGroup = segments[0] === 'login';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isReady, isAuthenticated, segments]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
    <ThemeProvider value={navigationTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.page },
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="loans" />
        <Stack.Screen name="insurances" />
        <Stack.Screen name="add-loan" />
        <Stack.Screen name="add-insurance" />
        <Stack.Screen name="edit-insurance" />
        <Stack.Screen name="edit-loan" />
        <Stack.Screen name="history" />
        <Stack.Screen name="loan-detail" />
        <Stack.Screen name="amortization" />
        <Stack.Screen name="sync" />
        <Stack.Screen name="financial-plan" />
        <Stack.Screen name="maturity-alerts" />
        <Stack.Screen name="debt-free" />
        <Stack.Screen name="compare-loans" />
        <Stack.Screen name="add-transaction" />
        <Stack.Screen name="roadmap" />
        <Stack.Screen name="ai-advisor" />
      </Stack>
      <StatusBar style="light" />
    </ThemeProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
