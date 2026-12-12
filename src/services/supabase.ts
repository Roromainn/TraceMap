import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { chunkedStorage } from '../utils/chunkedStorage';
import { supabaseConfig } from '../utils/supabaseConfig';

// Valeurs lues depuis .env (voir .env.example), jamais écrites dans le code.
const { url, anonKey } = supabaseConfig(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
);

// Jetons chiffrés sur l'appareil (SecureStore), découpés si nécessaire.
const expoStorage = chunkedStorage(SecureStore);

export const supabase = createClient(url, anonKey, {
  auth: {
    // SecureStore n'existe pas sur le web : Supabase utilise alors localStorage.
    storage: Platform.OS === 'web' ? undefined : expoStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
