const { withSettingsGradle, withGradleProperties, withMainApplication } = require('@expo/config-plugins');
const path = require('path');

/**
 * Custom Expo Config Plugin to fix LiveKit WebRTC project name mismatch in Android Gradle.
 * It manually includes the :livekit_react-native-webrtc project with the exact name expected by @livekit/react-native.
 * It also adds Gradle compatibility properties and setup calls.
 */
module.exports = function withLiveKitWebRTC(config) {
  // Fix for LiveKit WebRTC project name
  config = withSettingsGradle(config, (config) => {
    if (!config.modResults.contents.includes(':livekit_react-native-webrtc')) {
      config.modResults.contents += `
include ':livekit_react-native-webrtc'
project(':livekit_react-native-webrtc').projectDir = new File(rootProject.projectDir, '../node_modules/@livekit/react-native-webrtc/android')
`;
    }
    return config;
  });

  // Fix for Gradle 8 compatibility issues (like the "release" property error)
  config = withGradleProperties(config, (config) => {
    config.modResults.push({
      type: 'property',
      key: 'android.defaults.buildfeatures.buildconfig',
      value: 'true',
    });
    return config;
  });

  // Initialize LiveKitAudioModule in MainApplication
  config = withMainApplication(config, (config) => {
    let contents = config.modResults.contents;
    
    // Add import if not present
    if (!contents.includes('import com.livekit.reactnative.LiveKitReactNative')) {
      // Find the package declaration to insert imports below it
      contents = contents.replace(
        /package [^\n]+/,
        `$&
import com.livekit.reactnative.LiveKitReactNative`
      );
    }
    
    // Add initialization call if not present
    if (!contents.includes('LiveKitReactNative.setup')) {
      const onCreateTarget = 'super.onCreate()';
      contents = contents.replace(
        onCreateTarget,
        `${onCreateTarget}
    LiveKitReactNative.setup(this)`
      );
    }
    
    config.modResults.contents = contents;
    return config;
  });

  return config;
};
