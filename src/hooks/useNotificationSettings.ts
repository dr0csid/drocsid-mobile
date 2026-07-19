import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../contexts/SupabaseContext';

export function useNotificationSettings() {
  const [notifyMentions, setNotifyMentions] = useState(true);
  const [notifyDms, setNotifyDms] = useState(true);
  const [notifyAllMessages, setNotifyAllMessages] = useState(false);
  const [inAppSounds, setInAppSounds] = useState(true);
  const [vibration, setVibration] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem('notification_settings').then(data => {
      if (data) {
        try {
          const parsed = JSON.parse(data);
          if (parsed.notifyMentions !== undefined) setNotifyMentions(parsed.notifyMentions);
          if (parsed.notifyDms !== undefined) setNotifyDms(parsed.notifyDms);
          if (parsed.notifyAllMessages !== undefined) setNotifyAllMessages(parsed.notifyAllMessages);
          if (parsed.inAppSounds !== undefined) setInAppSounds(parsed.inAppSounds);
          if (parsed.vibration !== undefined) setVibration(parsed.vibration);
        } catch (e) {}
      }
    });
  }, []);

  const saveSettings = async (newSettings: any) => {
    const combined = { notifyMentions, notifyDms, notifyAllMessages, inAppSounds, vibration, ...newSettings };
    AsyncStorage.setItem('notification_settings', JSON.stringify(combined));
    
    if (newSettings.notifyMentions !== undefined) setNotifyMentions(newSettings.notifyMentions);
    if (newSettings.notifyDms !== undefined) setNotifyDms(newSettings.notifyDms);
    if (newSettings.notifyAllMessages !== undefined) {
      setNotifyAllMessages(newSettings.notifyAllMessages);
      // Try to save to Supabase
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        supabase.from('profiles').update({ notify_all_messages: newSettings.notifyAllMessages }).eq('id', session.user.id).then(({ error }) => {
          if (error) console.error("Failed to save notify_all_messages to profiles DB:", error);
        });
      }
    }
    if (newSettings.inAppSounds !== undefined) setInAppSounds(newSettings.inAppSounds);
    if (newSettings.vibration !== undefined) setVibration(newSettings.vibration);
  };

  return { notifyMentions, notifyDms, notifyAllMessages, inAppSounds, vibration, saveSettings };
}
