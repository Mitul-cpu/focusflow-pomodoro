import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastBanner } from '@/components/Toast';
import { AppProvider, useApp } from '@/context/AppContext';
import { useTheme } from '@/theme/ThemeContext';

function RootNavigator() {
  const { isReady, toastMessage, appRootRef } = useApp();
  const { colors, resolvedTheme } = useTheme();

  if (!isReady) {
    return <View style={[styles.splash, { backgroundColor: colors.background }]} />;
  }

  return (
    <View
      ref={appRootRef}
      collapsable={false}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="analytics" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
      </Stack>
      <ToastBanner message={toastMessage} />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded) {
    return <View style={[styles.splash, { backgroundColor: '#000000' }]} />;
  }

  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  splash: {
    flex: 1,
  },
});
