import notifee, { AndroidImportance, AndroidColor, AndroidCategory } from '@notifee/react-native';
import i18n from '../i18n';

let notificationId: string | null = null;
let currentChannelId: string | null = null;

// Registry for notification action handlers
type ActionListener = (actionId: string) => void;
const actionListeners = new Set<ActionListener>();

export const addForegroundActionListener = (listener: ActionListener) => {
  actionListeners.add(listener);
  return () => {
    actionListeners.delete(listener);
  };
};

export const emitForegroundAction = (actionId: string) => {
  actionListeners.forEach(listener => {
    try {
      listener(actionId);
    } catch (e) {
      console.error('Error emitting foreground action:', e);
    }
  });
};

notifee.registerForegroundService((notification) => {
  return new Promise(() => {
    // Long running task, keeping the service alive
    // It will be resolved/stopped when notifee.stopForegroundService() is called
  });
});

export const startForegroundService = async (channelName: string, isMuted: boolean, isDeafened: boolean) => {
  await notifee.requestPermission();

  const channelId = await notifee.createChannel({
    id: 'voice-call',
    name: 'Voice Call',
    importance: AndroidImportance.HIGH,
  });

  currentChannelId = channelId;

  const actions = [
    {
      title: isMuted ? i18n.t('voice.enable_mic') : i18n.t('voice.mute_mic'),
      pressAction: { id: 'toggle-mute' },
    },
    {
      title: isDeafened ? i18n.t('voice.enable_sound') : i18n.t('voice.deafen'),
      pressAction: { id: 'toggle-deafen' },
    },
    {
      title: i18n.t('voice.leave'),
      pressAction: { id: 'disconnect' },
    },
  ];

  notificationId = await notifee.displayNotification({
    title: i18n.t('voice.notification_title'),
    body: i18n.t('voice.connected_to', { channel: channelName }),
    android: {
      channelId,
      asForegroundService: true,
      color: AndroidColor.AQUA,
      colorized: true,
      ongoing: true,
      actions,
      category: AndroidCategory.CALL,
      importance: AndroidImportance.HIGH,
      pressAction: {
        id: 'default',
      },
    },
    ios: {
      foregroundPresentationOptions: {
        banner: false,
      },
    },
  });
};

export const updateForegroundService = async (channelName: string, isMuted: boolean, isDeafened: boolean) => {
  if (!notificationId || !currentChannelId) return;

  const actions = [
    {
      title: isMuted ? i18n.t('voice.enable_mic') : i18n.t('voice.mute_mic'),
      pressAction: { id: 'toggle-mute' },
    },
    {
      title: isDeafened ? i18n.t('voice.enable_sound') : i18n.t('voice.deafen'),
      pressAction: { id: 'toggle-deafen' },
    },
    {
      title: i18n.t('voice.leave'),
      pressAction: { id: 'disconnect' },
    },
  ];

  await notifee.displayNotification({
    id: notificationId,
    title: i18n.t('voice.notification_title'),
    body: i18n.t('voice.connected_to', { channel: channelName }),
    android: {
      channelId: currentChannelId,
      asForegroundService: true,
      color: AndroidColor.AQUA,
      colorized: true,
      ongoing: true,
      actions,
      category: AndroidCategory.CALL,
      importance: AndroidImportance.HIGH,
      pressAction: {
        id: 'default',
      },
    },
  });
};

export const stopForegroundService = async () => {
  if (notificationId) {
    if (notifee.stopForegroundService) {
      await notifee.stopForegroundService();
    }
    await notifee.cancelNotification(notificationId);
    notificationId = null;
  }
};

