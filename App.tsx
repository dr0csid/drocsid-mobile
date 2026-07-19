import './polyfill';
import 'react-native-get-random-values';
import 'react-native-url-polyfill/auto';

import App from './src/App';
import notifee, { EventType } from '@notifee/react-native';

notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.ACTION_PRESS && detail.pressAction) {
    const actionId = detail.pressAction.id;
    console.log('Notifee background event:', actionId);
    if (actionId) {
      try {
        const { emitForegroundAction } = require('./src/services/ForegroundService');
        emitForegroundAction(actionId);
      } catch (err) {
        console.error('Error dispatching background action:', err);
      }
    }
  }
});

export default App;
