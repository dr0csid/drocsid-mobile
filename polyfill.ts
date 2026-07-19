import 'fast-text-encoding';
import 'react-native-get-random-values';
import { registerGlobals } from '@livekit/react-native-webrtc';
import { ReadableStream, WritableStream, TransformStream } from 'web-streams-polyfill';

// Polyfill web streams for Hermes
if (typeof global.ReadableStream === 'undefined') {
  (global as any).ReadableStream = ReadableStream;
}
if (typeof global.WritableStream === 'undefined') {
  (global as any).WritableStream = WritableStream;
}
if (typeof global.TransformStream === 'undefined') {
  (global as any).TransformStream = TransformStream;
}

// Polyfill navigator and userAgent for LiveKit browserParser
if (typeof global.navigator === 'undefined') {
  (global as any).navigator = {
    userAgent: 'react-native',
  };
} else if (typeof (global.navigator as any).userAgent === 'undefined' || !(global.navigator as any).userAgent) {
  try {
    (global.navigator as any).userAgent = 'react-native';
  } catch (e) {
    try {
      const originalNavigator = global.navigator;
      const newNavigator = Object.create(originalNavigator);
      newNavigator.userAgent = 'react-native';
      (global as any).navigator = newNavigator;
    } catch (err) {}
  }
}

// Register LiveKit WebRTC globals securely on startup
registerGlobals();

const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

if (typeof global.btoa === 'undefined') {
  global.btoa = (input: string = '') => {
    const str = String(input);
    let output = '';
    for (let i = 0; i < str.length; i += 3) {
      const c1 = str.charCodeAt(i);
      const c2 = i + 1 < str.length ? str.charCodeAt(i + 1) : NaN;
      const c3 = i + 2 < str.length ? str.charCodeAt(i + 2) : NaN;

      const byte1 = c1 >> 2;
      const byte2 = ((c1 & 3) << 4) | (isNaN(c2) ? 0 : c2 >> 4);
      const byte3 = isNaN(c2) ? 64 : (((c2 & 15) << 2) | (isNaN(c3) ? 0 : c3 >> 6));
      const byte4 = isNaN(c3) ? 64 : (c3 & 63);

      output += chars.charAt(byte1) + chars.charAt(byte2) + 
                (byte3 === 64 ? '=' : chars.charAt(byte3)) + 
                (byte4 === 64 ? '=' : chars.charAt(byte4));
    }
    return output;
  };
}

if (typeof global.atob === 'undefined') {
  global.atob = (input: string = '') => {
    const str = String(input).replace(/[=]+$/, '');
    let output = '';
    if (str.length % 4 === 1) {
      throw new Error("'atob' failed: The string to be decoded is not correctly encoded.");
    }
    for (let i = 0; i < str.length; i += 4) {
      const bc1 = chars.indexOf(str.charAt(i));
      const bc2 = i + 1 < str.length ? chars.indexOf(str.charAt(i + 1)) : 0;
      const bc3 = i + 2 < str.length ? chars.indexOf(str.charAt(i + 2)) : -1;
      const bc4 = i + 3 < str.length ? chars.indexOf(str.charAt(i + 3)) : -1;

      const byte1 = (bc1 << 2) | (bc2 >> 4);
      const byte2 = bc3 === -1 ? -1 : (((bc2 & 15) << 4) | (bc3 >> 2));
      const byte3 = bc4 === -1 ? -1 : (((bc3 & 3) << 6) | bc4);

      output += String.fromCharCode(byte1);
      if (byte2 !== -1) output += String.fromCharCode(byte2);
      if (byte3 !== -1) output += String.fromCharCode(byte3);
    }
    return output;
  };
}

if (typeof global.DOMException === 'undefined') {
  global.DOMException = class DOMException extends Error {
    constructor(message?: string, name?: string) {
      super(message);
      this.name = name || 'DOMException';
    }
  } as any;
}


