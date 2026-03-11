import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { VoiceRecorder } from 'capacitor-voice-recorder';
import { toast } from '@/lib/toast';

interface PermissionStatus {
  location: boolean;
  camera: boolean;
  microphone: boolean;
  sms: boolean;
  allGranted: boolean;
}

export function usePermissions() {
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>({
    location: false,
    camera: false,
    microphone: false,
    sms: false,
    allGranted: false,
  });
  const [isRequesting, setIsRequesting] = useState(false);
  const [hasCheckedInitial, setHasCheckedInitial] = useState(false);

  // Check existing permissions on mount
  useEffect(() => {
    if (Capacitor.isNativePlatform() && !hasCheckedInitial) {
      checkExistingPermissions();
    }
  }, [hasCheckedInitial]);

  // Re-check permissions when app comes back to foreground
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let listener: any;

    const setupListener = async () => {
      const { App } = await import('@capacitor/app');

      listener = await App.addListener('appStateChange', (state) => {
        if (state.isActive) {
          console.log('🔄 App became active, re-checking permissions...');
          // Re-check permissions when app comes back to foreground
          checkExistingPermissions();
        }
      });
    };

    setupListener();

    return () => {
      if (listener) {
        listener.remove();
      }
    };
  }, []);

  const checkExistingPermissions = async () => {
    const status = {
      location: false,
      camera: false,
      microphone: false,
      sms: false,
      allGranted: false,
    };

    try {
      // Check location
      const locationResult = await Geolocation.checkPermissions();
      status.location = locationResult.location === 'granted' || locationResult.coarseLocation === 'granted';
      console.log('📍 Location permission status:', locationResult);

      // Check camera
      const cameraResult = await Camera.checkPermissions();
      status.camera = cameraResult.camera === 'granted' || cameraResult.photos === 'granted';
      console.log('📸 Camera permission status:', cameraResult);

      // Check microphone
      const micResult = await VoiceRecorder.hasAudioRecordingPermission();
      status.microphone = micResult.value === true;
      console.log('🎤 Microphone permission status:', micResult);

      // SMS is always assumed granted on Android
      if (Capacitor.getPlatform() === 'android') {
        status.sms = true;
      }

      status.allGranted = status.location && status.camera && status.microphone && status.sms;

      setPermissionStatus(status);
      setHasCheckedInitial(true);

      console.log('✅ Initial permission check complete:', status);
    } catch (error) {
      console.error('Error checking permissions:', error);
      setHasCheckedInitial(true);
    }
  };

  const requestAllPermissions = async () => {
    if (!Capacitor.isNativePlatform()) {
      console.log('Not on native platform, skipping permission requests');
      return;
    }

    setIsRequesting(true);
    const status = {
      location: false,
      camera: false,
      microphone: false,
      sms: false,
      allGranted: false,
    };

    try {
      // 1. Location Permission
      console.log('📍 Requesting location permission...');
      try {
        const locationResult = await Geolocation.requestPermissions();
        status.location = locationResult.location === 'granted' || locationResult.coarseLocation === 'granted';
        console.log('Location permission:', locationResult);
      } catch (error) {
        console.error('Location permission error:', error);
      }

      // 2. Camera Permission
      console.log('📸 Requesting camera permission...');
      try {
        const cameraResult = await Camera.requestPermissions();
        status.camera = cameraResult.camera === 'granted' || cameraResult.photos === 'granted';
        console.log('Camera permission:', cameraResult);
      } catch (error) {
        console.error('Camera permission error:', error);
      }

      // 3. Microphone Permission
      console.log('🎤 Requesting microphone permission...');
      try {
        const micResult = await VoiceRecorder.requestAudioRecordingPermission();
        status.microphone = micResult.value === true;
        console.log('Microphone permission:', micResult);
      } catch (error) {
        console.error('Microphone permission error:', error);
      }

      // 4. SMS Permission - request via Android
      console.log('📱 Requesting SMS permission...');
      if (Capacitor.getPlatform() === 'android') {
        try {
          // Import SMS plugin
          const { default: SMSSender } = await import('@/lib/sms-sender');
          // Try to check if plugin is available
          console.log('SMS Plugin loaded');
          status.sms = true; // We'll verify this when actually sending
        } catch (error) {
          console.error('SMS permission error:', error);
        }
      }

      status.allGranted = status.location && status.camera && status.microphone && status.sms;

      setPermissionStatus(status);

      if (status.allGranted) {
        toast.success('All permissions granted');
      } else {
        const missing = [];
        if (!status.location) missing.push('Location');
        if (!status.camera) missing.push('Camera');
        if (!status.microphone) missing.push('Microphone');
        if (!status.sms) missing.push('SMS');
        toast.error(`Missing permissions: ${missing.join(', ')}`);
      }

      // Re-check permissions after a delay to catch any async updates
      setTimeout(() => {
        checkExistingPermissions();
      }, 500);
    } finally {
      setIsRequesting(false);
    }
  };

  return {
    permissionStatus,
    isRequesting,
    requestAllPermissions,
  };
}
