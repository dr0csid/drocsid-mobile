self.addEventListener('push', function(event) {
  console.log('[Service Worker] Push Received.');
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (e) {
      payload = {
        title: 'Nouveau message',
        body: event.data.text()
      };
    }
  }

  const title = payload.title || 'Drocsid';
  const options = {
    body: payload.body || 'Vous avez reçu un nouveau message.',
    icon: payload.icon || '/assets/logo.png',
    badge: payload.badge || '/assets/favicon.ico',
    vibrate: [100, 50, 100],
    data: payload.data || {},
    actions: [
      { action: 'open', title: 'Ouvrir l\'application' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener('notificationclick', function(event) {
  console.log('[Service Worker] Notification click Received.', event.notification.data);
  event.notification.close();

  // Highlight or open window
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      for (let i = 0; i < clientList.length; i++) {
        let client = clientList[i];
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});
