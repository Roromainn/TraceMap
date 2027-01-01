import React, { useEffect } from 'react';
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ToastProvider } from '../contexts/ToastContext';
import { supabase } from '../services/supabase';
import { useSessionStore } from '../stores/sessionStore';
import { useMapStore } from '../stores/mapStore';
import { ALL_DATES } from '../utils/dateFilter';

/** Restaure la session Supabase et redirige selon l'état de connexion. */
function useAuthGate() {
  const { user, isLoading, setSession } = useSessionStore();
  const segments = useSegments();
  const router = useRouter();
  const navigationReady = !!useRootNavigationState()?.key;

  useEffect(() => {
    // Émet INITIAL_SESSION à l'abonnement, puis chaque connexion/déconnexion.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession({ user: session?.user ?? null, session });
      // La période choisie ne doit pas suivre au compte suivant.
      if (!session) useMapStore.getState().setDateFilter(ALL_DATES);
    });
    return () => data.subscription.unsubscribe();
  }, [setSession]);

  useEffect(() => {
    if (isLoading || !navigationReady) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!user && !inAuthGroup) {
      router.replace('/(auth)/sign-in');
    } else if (user && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, isLoading, navigationReady, segments, router]);
}

export default function RootLayout() {
  useAuthGate();

  return (
    <ToastProvider>
      <SafeAreaProvider>
        {/* The app is light only; without this a phone in dark mode draws white icons on white. */}
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          {/* Auth routes - first screen users see */}
          <Stack.Screen name="(auth)" />
          
          {/* Main app tabs */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          
          {/* Activity detail - nested under activity folder */}
          <Stack.Screen name="activity" options={{ headerShown: false }} />
        </Stack>
      </SafeAreaProvider>
    </ToastProvider>
  );
}
