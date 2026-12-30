import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Live mode needs real credentials. When they are absent the app boots in Mode Découverte
 * (offline demo) instead of crashing at import time with a blank screen.
 */
export const isSupabaseConfigured = Boolean(url && key && !url.includes('YOUR_PROJECT_REF'));

export const supabase = createClient(url || 'https://demo-placeholder.supabase.co', key || 'demo-placeholder-key', {
  auth: {
    ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
    autoRefreshToken: isSupabaseConfigured,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
});

// Registered once at module load: native runtimes should refresh only while active.
if (isSupabaseConfigured && Platform.OS !== 'web') {
  AppState.addEventListener('change', state => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
