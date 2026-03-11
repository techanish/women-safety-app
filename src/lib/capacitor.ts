/**
 * Capacitor Native API Utilities
 * Provides wrapper functions for Capacitor plugins
 */

import { Capacitor } from '@capacitor/core';
import { Geolocation, Position } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Network } from '@capacitor/network';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Toast } from '@capacitor/toast';
import { Share } from '@capacitor/share';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { Device } from '@capacitor/device';
import SMSSender from '@/lib/sms-sender';

/**
 * Check if running on native platform
 */
export const isNative = (): boolean => {
  return Capacitor.isNativePlatform();
};

/**
 * Check if running on Android
 */
export const isAndroid = (): boolean => {
  return Capacitor.getPlatform() === 'android';
};

/**
 * Geolocation APIs
 */
export const geo = {
  /**
   * Get current position
   */
  async getCurrentPosition(): Promise<Position> {
    try {
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      });
      return position;
    } catch (error) {
      console.error('Error getting position:', error);
      throw error;
    }
  },

  /**
   * Watch position changes
   */
  watchPosition(callback: (position: Position | null) => void) {
    return Geolocation.watchPosition(
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      },
      callback
    );
  },

  /**
   * Clear position watch
   */
  async clearWatch(watchId: string) {
    await Geolocation.clearWatch({ id: watchId });
  },

  /**
   * Check and request permissions
   */
  async checkPermissions() {
    return await Geolocation.checkPermissions();
  },

  async requestPermissions() {
    return await Geolocation.requestPermissions();
  }
};

/**
 * Local Notifications APIs
 */
export const notifications = {
  /**
   * Schedule a notification
   */
  async schedule(options: {
    title: string;
    body: string;
    id?: number;
    schedule?: any;
  }) {
    if (!isNative()) {
      console.log('Notifications only available on native platform');
      return;
    }

    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            title: options.title,
            body: options.body,
            id: options.id || Date.now(),
            schedule: options.schedule,
            sound: undefined,
            attachments: undefined,
            actionTypeId: '',
            extra: null
          }
        ]
      });
    } catch (error) {
      console.error('Error scheduling notification:', error);
    }
  },

  /**
   * Request notification permissions
   */
  async requestPermissions() {
    if (!isNative()) return { display: 'granted' };
    return await LocalNotifications.requestPermissions();
  },

  /**
   * Check notification permissions
   */
  async checkPermissions() {
    if (!isNative()) return { display: 'granted' };
    return await LocalNotifications.checkPermissions();
  },

  /**
   * Cancel a notification
   */
  async cancel(id: number) {
    if (!isNative()) return;
    await LocalNotifications.cancel({ notifications: [{ id }] });
  }
};

/**
 * Haptic Feedback APIs
 */
export const haptics = {
  /**
   * Light impact
   */
  async light() {
    if (!isNative()) return;
    await Haptics.impact({ style: ImpactStyle.Light });
  },

  /**
   * Medium impact
   */
  async medium() {
    if (!isNative()) return;
    await Haptics.impact({ style: ImpactStyle.Medium });
  },

  /**
   * Heavy impact
   */
  async heavy() {
    if (!isNative()) return;
    await Haptics.impact({ style: ImpactStyle.Heavy });
  },

  /**
   * Vibrate for SOS
   */
  async sos() {
    if (!isNative()) return;
    // SOS pattern: 3 short, 3 long, 3 short
    await Haptics.vibrate({ duration: 200 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    await Haptics.vibrate({ duration: 200 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    await Haptics.vibrate({ duration: 200 });
    await new Promise((resolve) => setTimeout(resolve, 300));
    await Haptics.vibrate({ duration: 500 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    await Haptics.vibrate({ duration: 500 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    await Haptics.vibrate({ duration: 500 });
    await new Promise((resolve) => setTimeout(resolve, 300));
    await Haptics.vibrate({ duration: 200 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    await Haptics.vibrate({ duration: 200 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    await Haptics.vibrate({ duration: 200 });
  }
};

/**
 * Network APIs
 */
export const network = {
  /**
   * Get current network status
   */
  async getStatus() {
    if (!isNative()) {
      return { connected: navigator.onLine, connectionType: 'wifi' };
    }
    return await Network.getStatus();
  },

  /**
   * Listen for network changes
   */
  addListener(callback: (status: any) => void) {
    if (!isNative()) {
      window.addEventListener('online', () =>
        callback({ connected: true, connectionType: 'wifi' })
      );
      window.addEventListener('offline', () =>
        callback({ connected: false, connectionType: 'none' })
      );
      return;
    }
    Network.addListener('networkStatusChange', callback);
  }
};

/**
 * App APIs
 */
export const app = {
  /**
   * Get app info
   */
  async getInfo() {
    if (!isNative()) {
      return { name: 'SafeHer', version: '1.0.0', build: '1' };
    }
    return await App.getInfo();
  },

  /**
   * Listen for app state changes
   */
  addStateChangeListener(callback: (state: any) => void) {
    if (!isNative()) return;
    App.addListener('appStateChange', callback);
  },

  /**
   * Listen for URL open events
   */
  addUrlOpenListener(callback: (url: any) => void) {
    if (!isNative()) return;
    App.addListener('appUrlOpen', callback);
  }
};

/**
 * Status Bar APIs
 */
export const statusBar = {
  /**
   * Set status bar style
   */
  async setStyle(style: 'dark' | 'light') {
    if (!isNative()) return;
    await StatusBar.setStyle({ style: style === 'dark' ? Style.Dark : Style.Light });
  },

  /**
   * Set background color
   */
  async setBackgroundColor(color: string) {
    if (!isNative()) return;
    await StatusBar.setBackgroundColor({ color });
  },

  /**
   * Show status bar
   */
  async show() {
    if (!isNative()) return;
    await StatusBar.show();
  },

  /**
   * Hide status bar
   */
  async hide() {
    if (!isNative()) return;
    await StatusBar.hide();
  }
};

/**
 * Splash Screen APIs
 */
export const splashScreen = {
  /**
   * Hide splash screen
   */
  async hide() {
    if (!isNative()) return;
    await SplashScreen.hide();
  },

  /**
   * Show splash screen
   */
  async show() {
    if (!isNative()) return;
    await SplashScreen.show();
  }
};

/**
 * Toast APIs
 */
export const toast = {
  /**
   * Show a toast message
   */
  async show(text: string, duration: 'short' | 'long' = 'short') {
    if (!isNative()) {
      console.log('Toast:', text);
      return;
    }
    await Toast.show({
      text,
      duration: duration === 'short' ? 'short' : 'long'
    });
  }
};

/**
 * Share APIs
 */
export const share = {
  /**
   * Share content
   */
  async share(options: { title?: string; text?: string; url?: string }) {
    if (!isNative()) {
      if (navigator.share) {
        await navigator.share(options);
      } else {
        console.log('Share not supported');
      }
      return;
    }
    await Share.share(options);
  }
};

/**
 * Keep Awake APIs
 */
export const keepAwake = {
  /**
   * Keep screen awake
   */
  async enable() {
    if (!isNative()) return;
    await KeepAwake.keepAwake();
  },

  /**
   * Allow screen to sleep
   */
  async disable() {
    if (!isNative()) return;
    await KeepAwake.allowSleep();
  }
};

/**
 * Device APIs
 */
export const device = {
  /**
   * Get device info
   */
  async getInfo() {
    if (!isNative()) {
      return {
        model: 'Web',
        platform: 'web',
        operatingSystem: 'unknown',
        osVersion: 'unknown',
        manufacturer: 'unknown',
        isVirtual: false,
        webViewVersion: 'unknown'
      };
    }
    return await Device.getInfo();
  },

  /**
   * Get device ID
   */
  async getId() {
    if (!isNative()) {
      return { identifier: 'web-' + Date.now() };
    }
    return await Device.getId();
  },

  /**
   * Get battery info
   */
  async getBatteryInfo() {
    if (!isNative()) {
      return { batteryLevel: 1, isCharging: false };
    }
    return await Device.getBatteryInfo();
  }
};

/**
 * SMS Helper (automatic sending on Android)
 */
export const sms = {
  /**
   * Send SMS automatically in background (Android only)
   */
  async send(phone: string, message: string) {
    if (!isAndroid()) {
      console.log('SMS fallback for non-Android');
      // Fallback for web/iOS - open SMS app
      window.location.href = `sms:${phone}?body=${encodeURIComponent(message)}`;
      return;
    }

    try {
      // Use custom native SMS plugin for Android
      const result = await SMSSender.send({ phone, message });
      console.log('SMS sent:', result.message);
      return result;
    } catch (error) {
      console.error('Error sending SMS:', error);
      throw error;
    }
  },

  /**
   * Send SMS to multiple contacts automatically
   */
  async sendToMultiple(phones: string[], message: string) {
    if (phones.length === 0) return;

    if (!isAndroid()) {
      // Fallback for web/iOS
      window.location.href = `sms:${phones.join(',')}?body=${encodeURIComponent(message)}`;
      return;
    }

    try {
      // Use custom native SMS plugin for Android
      const result = await SMSSender.sendToMultiple({ phones, message });
      console.log(`SMS sent to ${result.sent} contacts, ${result.failed} failed`);
      return result;
    } catch (error) {
      console.error('Error sending SMS to multiple contacts:', error);
      throw error;
    }
  }
};

/**
 * Initialize Capacitor when app starts
 */
export const initializeCapacitor = async () => {
  if (!isNative()) {
    console.log('Running on web platform');
    return;
  }

  try {
    // Hide splash screen after a delay
    setTimeout(async () => {
      await splashScreen.hide();
    }, 2000);

    // Set status bar style
    await statusBar.setStyle('dark');
    await statusBar.setBackgroundColor('#ec4899');

    // Request all necessary permissions
    console.log('Requesting permissions...');

    // Location permissions
    const geoPermissions = await geo.requestPermissions();
    console.log('Location permissions:', geoPermissions);

    // Notification permissions
    const notifPermissions = await notifications.requestPermissions();
    console.log('Notification permissions:', notifPermissions);

    // Camera permissions
    try {
      const { Camera } = await import('@capacitor/camera');
      const cameraPermissions = await Camera.requestPermissions();
      console.log('Camera permissions:', cameraPermissions);
    } catch (error) {
      console.error('Error requesting camera permissions:', error);
    }

    // Microphone permissions (for voice detection)
    try {
      const { VoiceRecorder } = await import('capacitor-voice-recorder');
      const micPermissions = await VoiceRecorder.requestAudioRecordingPermission();
      console.log('Microphone permissions:', micPermissions);
    } catch (error) {
      console.error('Error requesting microphone permissions:', error);
    }

    console.log('Capacitor initialized successfully');
  } catch (error) {
    console.error('Error initializing Capacitor:', error);
  }
};

export default {
  isNative,
  isAndroid,
  geo,
  notifications,
  haptics,
  network,
  app,
  statusBar,
  splashScreen,
  toast,
  share,
  keepAwake,
  device,
  sms,
  initializeCapacitor
};
