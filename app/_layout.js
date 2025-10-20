import React, { useEffect } from 'react';
import { Stack, usePathname, useRouter } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useUser } from '../hooks/useUser';

export default function Layout() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading } = useUser();

  useEffect(() => {
    if (loading) return;
    const isAuthRoute = pathname === '/' || pathname === '/register';
    if (!user && !isAuthRoute) {
      router.replace('/');
    } else if (user && isAuthRoute) {
      router.replace('/home');
    }
  }, [user, loading, pathname]);

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false }} />
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}