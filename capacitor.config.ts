import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.safeher.app',
  appName: 'SafeHer',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: true
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#ec4899',
      showSpinner: true,
      androidSpinnerStyle: 'small',
      spinnerColor: '#ffffff'
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#ec4899',
      sound: 'beep.wav'
    },
    Geolocation: {
      requestPermissions: true
    },
    StatusBar: {
      style: 'dark',
      backgroundColor: '#ec4899'
    }
  }
};

export default config;
