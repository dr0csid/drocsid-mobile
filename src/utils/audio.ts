import { Audio } from 'expo-av';
import { Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SoundMap = {
  connect: require('../../assets/connect.wav'),
  disconnect: require('../../assets/disconnect.wav'),
  message: require('../../assets/message.wav'),
  mute: require('../../assets/mute.wav'),
  unmute: require('../../assets/unmute.wav'),
  deafen: require('../../assets/deafen.wav'),
  undeafen: require('../../assets/undeafen.wav'),
  screen_start: require('../../assets/screen_share_start.wav'),
  screen_stop: require('../../assets/screen_share_stop.wav'),
  screen_join: require('../../assets/screen_share_join.wav'),
  screen_leave: require('../../assets/screen_share_leave.wav'),
  move: require('../../assets/move.wav'),
  ptt_activate: require('../../assets/ptt_activate.wav'),
  ptt_deactivate: require('../../assets/ptt_deactivate.wav'),
};

type SoundKey = keyof typeof SoundMap;

let sounds: Partial<Record<SoundKey, Audio.Sound>> = {};

export const playSound = async (key: SoundKey) => {
  try {
    let inAppSounds = true;
    let enableVibration = true;

    try {
      const data = await AsyncStorage.getItem('notification_settings');
      if (data) {
        const parsed = JSON.parse(data);
        if (parsed.inAppSounds !== undefined) inAppSounds = parsed.inAppSounds;
        if (parsed.vibration !== undefined) enableVibration = parsed.vibration;
      }
    } catch(e) {}

    if (inAppSounds) {
      if (!sounds[key]) {
        const { sound } = await Audio.Sound.createAsync(SoundMap[key]);
        sounds[key] = sound;
      }
      await sounds[key]?.replayAsync();
    }

    if (enableVibration && key === 'message') {
      Vibration.vibrate(200);
    }
  } catch (err) {
    console.error(`Failed to play sound ${key}:`, err);
  }
};
