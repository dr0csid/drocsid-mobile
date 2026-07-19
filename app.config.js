module.exports = {
  expo: {
    name: "Drocsid",
    slug: "drocsid-mobile",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/logo.png",
    userInterfaceStyle: "dark",
    notification: {
      icon: "./assets/notification-icon.png",
      color: "#6366f1"
    },
    splash: {
      image: "./assets/splash.png",
      resizeMode: "contain",
      backgroundColor: "#18181b"
    },
    assetBundlePatterns: [
      "**/*"
    ],
    scheme: "drocsid-mobile",
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.anonymous.drocsidmobile",
      infoPlist: {
        UIBackgroundModes: ["audio", "voip"]
      }
    },
    android: {
      package: "com.anonymous.drocsidmobile",
      googleServicesFile: "./google-services.json",
      permissions: [
        "CAMERA",
        "RECORD_AUDIO",
        "MODIFY_AUDIO_SETTINGS",
        "BLUETOOTH",
        "ACCESS_NETWORK_STATE",
        "ACCESS_WIFI_STATE",
        "FOREGROUND_SERVICE",
        "FOREGROUND_SERVICE_MICROPHONE",
        "WAKE_LOCK"
      ],
      adaptiveIcon: {
        foregroundImage: "./assets/logo-maskable.png",
        backgroundColor: "#18181b"
      }
    },
    plugins: [
      "./plugins/withLiveKit",
      "expo-image-picker",
      "expo-system-ui",
      [
        "expo-build-properties",
        {
          "android": {
            "kotlinVersion": "1.9.24",
            "minSdkVersion": 24,
            "compileSdkVersion": 34,
            "targetSdkVersion": 34,
            "buildToolsVersion": "34.0.0",
            "extraMavenRepos": [
              "https://www.jitpack.io",
              "../../node_modules/@notifee/react-native/android/libs"
            ]
          }
        }
      ]
    ],
    extra: {
      // Force cache bust
      eas: {
        projectId: "3aa06fe1-0e7e-4cfb-bdd5-a131aa26fb26"
      },
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
      supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      livekitUrl: process.env.EXPO_PUBLIC_LIVEKIT_URL || process.env.LIVEKIT_URL,
      appUrl: process.env.EXPO_PUBLIC_APP_URL || process.env.APP_URL,
      backendUrl: process.env.EXPO_PUBLIC_BACKEND_URL || process.env.VITE_BACKEND_URL,
      livekitTokenEndpoint: process.env.EXPO_PUBLIC_LIVEKIT_TOKEN_ENDPOINT || process.env.VITE_LIVEKIT_TOKEN_ENDPOINT,
      enableGoogleAuth: process.env.EXPO_PUBLIC_VITE_ENABLE_GOOGLE_AUTH || process.env.VITE_ENABLE_GOOGLE_AUTH,
    }
  }
};
