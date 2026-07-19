import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform, DevSettings } from 'react-native';

const extra = Constants.expoConfig?.extra || {};

export interface AppConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  socketUrl: string;
  livekitUrl: string;
  livekitTokenEndpoint: string;
}

export const defaultEnv: AppConfig = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseKey || 'placeholder_key',
  socketUrl: process.env.EXPO_PUBLIC_SOCKET_URL || process.env.EXPO_PUBLIC_BACKEND_URL || extra.socketUrl || extra.backendUrl || 'http://localhost:3000',
  livekitUrl: process.env.EXPO_PUBLIC_LIVEKIT_URL || extra.livekitUrl || '',
  livekitTokenEndpoint: process.env.EXPO_PUBLIC_LIVEKIT_TOKEN_ENDPOINT || extra.livekitTokenEndpoint || '',
};

let currentConfig: AppConfig = { ...defaultEnv };

export const getConfig = () => currentConfig;

export const loadConfig = async (): Promise<AppConfig> => {
  try {
    const stored = await AsyncStorage.getItem('app_connection_config');
    if (stored) {
      currentConfig = { ...defaultEnv, ...JSON.parse(stored) };
    } else {
      currentConfig = { ...defaultEnv };
    }
  } catch (e) {
    console.error("Failed to load config", e);
  }
  return currentConfig;
};

export const saveConfig = async (newConfig: AppConfig) => {
  currentConfig = { ...newConfig };
  await AsyncStorage.setItem('app_connection_config', JSON.stringify(currentConfig));
};

export const isConfigured = (config: AppConfig): boolean => {
  const url = config.supabaseUrl;
  const key = config.supabaseAnonKey;
  
  if (!url || url === 'https://placeholder.supabase.co' || url.trim() === '') {
    return false;
  }
  if (!key || key === 'placeholder_key' || key.trim() === '') {
    return false;
  }
  return true;
};

let restartCallback: (() => void) | null = null;

export const registerRestartCallback = (cb: () => void) => {
  restartCallback = cb;
};

export const restartApp = async () => {
  try {
    if (Platform.OS === 'web') {
      const win = (globalThis as any).window;
      if (win && win.location && typeof win.location.reload === 'function') {
        win.location.reload();
      }
      return;
    }
    
    // Tenter d'utiliser DevSettings pour recharger en mode développement
    try {
      if (DevSettings && typeof DevSettings.reload === 'function') {
        DevSettings.reload();
        return;
      }
    } catch (e2) {
      console.warn("DevSettings.reload non disponible ou a échoué:", e2);
    }

    // Déclencher le re-rendu complet de l'arbre React via le callback enregistré
    if (restartCallback) {
      restartCallback();
    }
  } catch (err) {
    console.error("Échec de toutes les méthodes de redémarrage:", err);
  }
};
