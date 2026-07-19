import { useState, useEffect, useCallback } from 'react';
import { Platform, Alert } from 'react-native';
import { supabase, useSupabase } from '../contexts/SupabaseContext';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';

// Standard VAPID Public Key for Web Push
const VAPID_PUBLIC_KEY = 'BEl69Z73mqdfS076_I3iS99T-27f9S_f9S_mN-b2tKk9S9Uq8rBp9S_aKqp6A3Kk9S9Uq8rBp9S_aKqp6A3Kk9S9Uq8rA';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const win = (global as any).window;
  if (!win || !win.atob) {
    throw new Error('atob is not supported in this environment');
  }

  const rawData = win.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications() {
  const { authUser } = useSupabase();
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [loading, setLoading] = useState(false);
  const [pushToken, setPushToken] = useState<string | null>(null);

  // Check current status
  const checkSubscriptionStatus = useCallback(async () => {
    if (!authUser) return;
    try {
      setLoading(true);
      if (Platform.OS === 'web') {
        const { data, error } = await supabase
          .from('push_subscriptions')
          .select('*')
          .eq('user_id', authUser.id)
          .maybeSingle();

        if (!error && data) {
          setIsSubscribed(true);
          const NotificationAPI = (global as any).Notification;
          if (NotificationAPI) {
            setPermissionStatus(NotificationAPI.permission as any);
          }
        } else {
          setIsSubscribed(false);
        }
      } else {
        const { data, error } = await supabase
          .from('expo_push_tokens')
          .select('*')
          .eq('user_id', authUser.id)
          .limit(1)
          .maybeSingle();

        if (!error && data) {
          setIsSubscribed(true);
          setPushToken(data.token);
          try {
            const settings: any = await Notifications.getPermissionsAsync();
            setPermissionStatus((settings.granted || settings.status === 'granted') ? 'granted' : 'denied');
          } catch (e) {
            setPermissionStatus('denied');
          }
        } else {
          setIsSubscribed(false);
        }
      }
    } catch (err) {
      console.log('Error checking push subscription status:', err);
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    if (authUser) {
      checkSubscriptionStatus();
      if (Platform.OS !== 'web') {
        registerPushTokenForUser(authUser.id).catch(err => {
          console.error('🔔 [DROCSID_PUSH] Background auto-registration error:', err);
        });
      }
    }
  }, [authUser, checkSubscriptionStatus]);

  // Web registration
  const registerWebPush = async () => {
    if (Platform.OS !== 'web') return null;

    const nav = (global as any).navigator;
    const win = (global as any).window;
    const NotificationAPI = (global as any).Notification;

    if (!nav || !('serviceWorker' in nav) || !win || !('PushManager' in win)) {
      console.warn('Web Push Notifications are not supported by this browser.');
      return null;
    }

    try {
      // 1. Register service worker at root
      console.log('Registering service worker...');
      const registration = await (nav.serviceWorker as any).register('/sw.js', {
        scope: '/'
      });
      console.log('Service Worker registered with scope:', registration.scope);

      // 2. Request notification permission
      if (!NotificationAPI) {
        throw new Error('Notification API not found');
      }
      const permission = await NotificationAPI.requestPermission();
      setPermissionStatus(permission as any);
      if (permission !== 'granted') {
        throw new Error('Permission for notifications was denied.');
      }

      // 3. Subscribe to Web Push
      console.log('Subscribing to push manager...');
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        const value64 = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: value64
        });
      }

      console.log('Received web subscription payload:', subscription);
      return subscription;
    } catch (err) {
      console.error('Error during Web Push registration:', err);
      throw err;
    }
  };

  // Mobile Native registration
  const registerMobilePush = async () => {
    if (Platform.OS === 'web') return null;

    if (!Device.isDevice) {
      console.warn('Physical device required for Push Notifications.');
      return null;
    }

    try {
      // 1. Request permission
      console.log('Checking native push notification permissions...');
      const existingPermissions: any = await Notifications.getPermissionsAsync();
      let finalStatus = existingPermissions.status;
      
      if (finalStatus !== 'granted') {
        const requestPermissionsResult: any = await Notifications.requestPermissionsAsync();
        finalStatus = requestPermissionsResult.status;
      }
      
      setPermissionStatus(finalStatus as any);
      if (finalStatus !== 'granted') {
        throw new Error('Permission for notifications denied.');
      }

      // 2. Configure Android channel
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'default',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF231F7C',
        });
      }

      // 3. Get Expo Push Token
      console.log('Getting Expo Push Token...');
      const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId || '3aa06fe1-0e7e-4cfb-bdd5-a131aa26fb26';
      console.log('Project ID detected for push token:', projectId);
      const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
      
      console.log('Expo Push Token received:', tokenData.data);
      setPushToken(tokenData.data);

      // Mock subscription payload that perfectly matches the `subscription jsonb` schema
      const subscriptionPayload = {
        endpoint: 'https://exp.host/--/api/v2/push/send',
        keys: {
          p256dh: '',
          auth: ''
        },
        expoPushToken: tokenData.data,
        platform: Platform.OS
      };

      return subscriptionPayload;
    } catch (err) {
      console.error('Error during Mobile Push registration:', err);
      throw err;
    }
  };

  // Subscribe user
  const subscribe = async () => {
    if (!authUser) {
      console.warn('User must be logged in to subscribe to push notifications.');
      return;
    }

    try {
      setLoading(true);
      let payload: any = null;

      if (Platform.OS === 'web') {
        payload = await registerWebPush();
      } else {
        payload = await registerMobilePush();
      }

      if (!payload) {
        throw new Error('No push payload could be generated.');
      }

      // 1. Send push token to backend for Expo, or store in push_subscriptions for Web
      if (Platform.OS === 'web') {
        const { error } = await supabase
          .from('push_subscriptions')
          .upsert({
            user_id: authUser.id,
            subscription: payload,
            created_at: new Date().toISOString()
          }, {
            onConflict: 'user_id'
          });

        if (error) {
          throw error;
        }
      } else {
        const { error } = await supabase
          .from('expo_push_tokens')
          .upsert({ 
            user_id: authUser.id, 
            token: payload.expoPushToken 
          }, { 
            onConflict: 'user_id, token' 
          });

        if (error) {
          console.error("Erreur lors de la sauvegarde du token:", error);
          throw new Error('Erreur lors de l\'enregistrement du token push sur le serveur.');
        }
      }

      setIsSubscribed(true);
      console.log('Push subscription fully registered!');
      Alert.alert('Succès', 'Les notifications push ont été activées sur votre appareil.');
    } catch (err: any) {
      console.error('Core subscription failure:', err);
      Alert.alert('Erreur', err.message || 'Impossible d\'activer les notifications push.');
    } finally {
      setLoading(false);
    }
  };

  // Unsubscribe user
  const unsubscribe = async () => {
    if (!authUser) return;
    try {
      setLoading(true);

      // If Web, try unsubscribing from browser PushManager
      if (Platform.OS === 'web') {
        const nav = (global as any).navigator;
        if (nav && 'serviceWorker' in nav) {
          const registration = await (nav.serviceWorker as any).ready;
          const subscription = await registration.pushManager.getSubscription();
          if (subscription) {
            await subscription.unsubscribe();
            console.log('Unsubscribed from browser push manager.');
          }
        }
      }

      // Remove from backend if mobile, or Supabase if web
      if (Platform.OS === 'web') {
        const { error } = await supabase
          .from('push_subscriptions')
          .delete()
          .eq('user_id', authUser.id);

        if (error) {
          throw error;
        }
      } else {
        if (pushToken) {
          const { error } = await supabase
            .from('expo_push_tokens')
            .delete()
            .match({ user_id: authUser.id, token: pushToken });

          if (error) {
            console.error('Failed to unsubscribe via backend API:', error);
          }
        }
      }

      setIsSubscribed(false);
      setPushToken(null);
      console.log('Push subscription removed successfully.');
      Alert.alert('Désactivé', 'Les notifications push ont été désactivées.');
    } catch (err: any) {
      console.error('Error during unsubscribe:', err);
      Alert.alert('Erreur', err.message || 'Impossible de désactiver les notifications.');
    } finally {
      setLoading(false);
    }
  };

  return {
    isSubscribed,
    permissionStatus,
    loading,
    pushToken,
    subscribe,
    unsubscribe,
    checkSubscriptionStatus
  };
}

export async function triggerPushNotification(
  targetUserId: string,
  title: string,
  body: string,
  data: any
) {
  // OBSOLETE: The backend (Database Webhook / Edge Function) now automatically handles sending push notifications.
  // This function is kept empty for backward compatibility in the mobile app, but no longer inserts anything or calls Expo directly.
  console.log(`[Push] triggerPushNotification is obsolete. Backend handles push for ${targetUserId} asynchronously.`);
}

export async function registerPushTokenForUser(userId: string): Promise<{ success: boolean; token?: string; error?: any }> {
  console.log('🔔 [DROCSID_PUSH] Starting automatic push token registration for user ID:', userId);
  
  if (Platform.OS === 'web') {
    console.log('🔔 [DROCSID_PUSH] Automatic registration not yet supported on Web platform.');
    return { success: false, error: 'Web auto-registration skipped' };
  }

  try {
    // 1. Check current permissions
    console.log('🔔 [DROCSID_PUSH] Checking existing push notification permissions...');
    const permissions = await Notifications.getPermissionsAsync();
    let finalStatus = permissions.status;

    // If permission not granted or undetermined, request it
    if (finalStatus !== 'granted') {
      console.log('🔔 [DROCSID_PUSH] Permissions not granted (current:', finalStatus, '). Requesting permissions...');
      const requestResult = await Notifications.requestPermissionsAsync();
      finalStatus = requestResult.status;
    }

    console.log('🔔 [DROCSID_PUSH] Push notification permission status is:', finalStatus);
    if (finalStatus !== 'granted') {
      console.warn('🔔 [DROCSID_PUSH] Permission for notifications was denied by user.');
      return { success: false, error: 'Permission denied' };
    }

    // 2. Configure Android channel if needed
    if (Platform.OS === 'android') {
      console.log('🔔 [DROCSID_PUSH] Configuring default Android notification channel...');
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    // 3. Retrieve Expo Push Token
    let token: string | undefined;
    try {
      const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId || '3aa06fe1-0e7e-4cfb-bdd5-a131aa26fb26';
      console.log('🔔 [DROCSID_PUSH] Fetching Expo Push Token with Project ID:', projectId);
      
      const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
      if (!tokenData || !tokenData.data) {
        throw new Error('No push token data received from Expo.');
      }
      token = tokenData.data;
      console.log('🔔 [DROCSID_PUSH] Expo Push Token successfully fetched:', token);
    } catch (tokenError: any) {
      console.error('❌ [PUSH_ERROR] Critical failure while fetching Expo Push Token:', tokenError);
      console.error('❌ [PUSH_ERROR] Error message:', tokenError?.message || 'Unknown error');
      
      // Detailed diagnosis for the common Firebase API Key error
      if (Platform.OS === 'android' && tokenError?.message?.includes('Firebase')) {
        console.error('❌ [PUSH_ERROR] DIAGNOSIS: Firebase API Key missing or invalid. Check google-services.json and app.config.js.');
      }
      
      return { success: false, error: tokenError };
    }

    // 4. Save/UPSERT token in Supabase
    if (!token) return { success: false, error: 'Token is undefined' };
    
    console.log('🔔 [DROCSID_PUSH] Upserting push token to Supabase `expo_push_tokens` table for user:', userId);
    
    const { error: upsertError } = await supabase
      .from('expo_push_tokens')
      .upsert({
        user_id: userId,
        token: token,
      }, {
        onConflict: 'user_id, token'
      });

    if (upsertError) {
      console.error('❌ [DROCSID_PUSH] Supabase upsert error:', upsertError);
      throw upsertError;
    }

    console.log('✅ [DROCSID_PUSH] Push token successfully registered & persisted in Supabase!');
    return { success: true, token };
  } catch (error) {
    console.error('❌ [DROCSID_PUSH] Failed to register push token automatically:', error);
    return { success: false, error };
  }
}

