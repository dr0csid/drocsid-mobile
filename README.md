<div align="center">
  <img src="assets/logo.png" alt="Drocsid Logo" width="128" height="128" />
  <h1>Drocsid Mobile</h1>
  <p><strong>The official mobile companion for the Drocsid platform.</strong></p>
</div>

Drocsid Mobile is the React Native + Expo companion app for Drocsid. It connects to your own Drocsid backend, Supabase instance, and LiveKit deployment, and it also supports native push notifications on Android and iOS.

### Overview

- Real-time text chat
- Voice chat
- Direct messages
- Push notifications for mentions and DMs
- Multilingual UI
- Native mobile configuration

### Setup requirements

Before building the mobile app, make sure you have:

- Node.js 18+
- Android Studio for Android builds
- Xcode for iOS builds on macOS
- A valid Drocsid backend : Socket, Supabase, Livekit WSS url & token endpoint
- A valid Supabase URL and anon key
- A valid LiveKit WSS URL and token endpoint
- Firebase configured for Android push notifications

### Environment configuration

Create a `.env` file with your instance details (you can clone/rename the .env.example file):

```env
EXPO_PUBLIC_SUPABASE_URL="https://your-supabase-url"
EXPO_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
EXPO_PUBLIC_SOCKET_URL="https://your-backend-url"
EXPO_PUBLIC_LIVEKIT_URL="wss://your-livekit-url"
EXPO_PUBLIC_LIVEKIT_TOKEN_ENDPOINT="https://your-backend-url/api/livekit/token"
```

### Server configuration

You can also use the in-app **Configuration Serveur** screen from the login page to set the connection URLs dynamically. This is useful for testing or for switching between instances without rebuilding the app.

### Android push notifications

To enable push notifications on Android:

1. Create a Firebase project in Firebase Console.
2. Add an Android app using the exact package name of your app, for example `com.drocsid.app`.
3. Download `google-services.json`.
4. Add `google-services.json` to the Expo mobile project and reference it in `app.json` or your Expo config.
5. If your workflow requires it, retrieve the Firebase Cloud Messaging Server Key so Expo can relay Android notifications through FCM.

### Build Android APK

If you build the Android APK locally, use the native Android toolchain flow:

1 **Clone the repository**:
```bash
git clone https://github.com/dr0csid/drocsid-mobile.git
cd drocsid-mobile
```

2. **Install Dependencies**:
```bash
npm install
```

3. Refresh the native Android project files:
```bash
npx expo prebuild --clean
```

4. Build the release APK:
> **Note**: If you get an error about the Android SDK path, create a `local.properties` file in the `android` folder and add the path to your SDK. For example, on Windows: `sdk.dir=C\:\\Users\\YourUsername\\AppData\\Local\\Android\\Sdk`.

```bash
cd android
./gradlew assembleRelease
```
The compiled apk file should be located in the folder : android\app\build\outputs\apk\release

Once you are in the app, you should connect to the backend using the Server configuration screen (Profil -> Server Configuration).
If you compiled the apk file with the .env filed filled in, this step is done automatically

---

### Mobile Push Notifications (Expo Push API)
Drocsid mobile (React Native / Expo) uses native Expo Push tokens stored automatically in PostgreSQL (`expo_push_tokens` table) to deliver background push alerts. No external VAPID key generation is needed!


---

<img src="assets/logo-big.png" />




