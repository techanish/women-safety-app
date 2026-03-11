import { useEffect, useCallback, useState, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import BackgroundVoiceDetection from '@/lib/background-voice-detection';
import { useSafety } from '@/contexts/SafetyContext';
import { toast } from '@/lib/toast';

/**
 * React hook for background voice detection
 * Manages motion-triggered voice detection service that works when app is closed
 */
export function useBackgroundVoiceDetection() {
  const { settings, triggerSOS, voiceDetectionEnabled, isSafeMode } = useSafety();
  const [isServiceRunning, setIsServiceRunning] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const listenerRef = useRef<{ remove: () => void } | null>(null);
  const isNative = Capacitor.isNativePlatform();

  /**
   * Start the background voice detection service
   */
  const startService = useCallback(async () => {
    if (!isNative) {
      console.log('Background voice detection only available on native platforms');
      return false;
    }

    if (isServiceRunning) {
      console.log('Background voice detection already running');
      return true;
    }

    setIsInitializing(true);

    try {
      console.log('Starting background voice detection service...');

      // Check permissions first
      const { VoiceRecorder } = await import('capacitor-voice-recorder');
      const micPermission = await VoiceRecorder.hasAudioRecordingPermission();

      if (!micPermission.value) {
        console.log('Requesting microphone permission...');
        const requestResult = await VoiceRecorder.requestAudioRecordingPermission();

        if (!requestResult.value) {
          console.error('Microphone permission denied');
          toast.error('Microphone permission required for background voice detection');
          return false;
        }
      }

      const result = await BackgroundVoiceDetection.startBackgroundDetection({
        keywords: settings.voiceKeywords,
        shakeThreshold: 25, // Default shake sensitivity
        audioTimeout: 10000, // 10 seconds
      });

      if (result.success) {
        setIsServiceRunning(true);
        console.log('Background voice detection service started successfully');
        toast.success('Background voice guard activated');
        return true;
      } else {
        console.error('Failed to start service:', result.message);
        // Don't show error toast if plugin is not implemented
        if (!result.message.includes('not implemented')) {
          toast.error(`Failed to start: ${result.message}`);
        }
        return false;
      }
    } catch (error) {
      console.error('Error starting background voice detection:', error);
      // Only show error if it's not about unimplemented plugin
      const errorMsg = String(error);
      if (!errorMsg.includes('not implemented')) {
        toast.error(`Error: ${error}`);
      } else {
        console.warn('Background voice detection plugin not available - using foreground detection only');
      }
      return false;
    } finally {
      setIsInitializing(false);
    }
  }, [isNative, isServiceRunning, settings.voiceKeywords]);

  /**
   * Stop the background voice detection service
   */
  const stopService = useCallback(async () => {
    if (!isNative) {
      return false;
    }

    if (!isServiceRunning) {
      console.log('Background voice detection not running');
      return true;
    }

    setIsInitializing(true);

    try {
      console.log('Stopping background voice detection service...');

      const result = await BackgroundVoiceDetection.stopBackgroundDetection();

      if (result.success) {
        setIsServiceRunning(false);
        console.log('Background voice detection service stopped');
        toast.info('Background voice guard deactivated');
        return true;
      } else {
        console.error('Failed to stop service:', result.message);
        return false;
      }
    } catch (error) {
      console.error('Error stopping background voice detection:', error);
      return false;
    } finally {
      setIsInitializing(false);
    }
  }, [isNative, isServiceRunning]);

  /**
   * Update service settings (keywords, threshold, etc.)
   */
  const updateServiceSettings = useCallback(async () => {
    if (!isNative || !isServiceRunning) {
      return;
    }

    try {
      await BackgroundVoiceDetection.updateSettings({
        keywords: settings.voiceKeywords,
      });
      console.log('Background voice detection settings updated');
    } catch (error) {
      console.error('Error updating service settings:', error);
    }
  }, [isNative, isServiceRunning, settings.voiceKeywords]);

  /**
   * Check service status on mount
   */
  useEffect(() => {
    if (!isNative) return;

    const checkStatus = async () => {
      try {
        const status = await BackgroundVoiceDetection.getStatus();
        setIsServiceRunning(status.isRunning);
      } catch (error) {
        console.error('Error checking service status:', error);
        // Plugin not implemented on this platform
        console.warn('Background voice detection plugin not available on this platform');
      }
    };

    checkStatus();
  }, [isNative]);

  /**
   * Register listener for keyword detection events from native
   */
  useEffect(() => {
    if (!isNative) return;

    const registerListener = async () => {
      try {
        listenerRef.current = await BackgroundVoiceDetection.addListener(
          'keywordDetected',
          (data: { keyword: string }) => {
            console.log('Keyword detected in background:', data.keyword);

            // Trigger SOS when keyword detected
            triggerSOS('voice');

            // Show notification
            toast.error(`Emergency keyword detected: "${data.keyword}"`);
          }
        );

        console.log('Keyword detection listener registered');
      } catch (error) {
        console.error('Error registering keyword listener:', error);
        // Plugin not available - fall back to foreground detection
        console.warn('Background listener not available - using foreground detection only');
      }
    };

    registerListener();

    return () => {
      if (listenerRef.current) {
        listenerRef.current.remove();
        listenerRef.current = null;
        console.log('Keyword detection listener removed');
      }
    };
  }, [isNative, triggerSOS]);

  /**
   * Auto-start/stop service based on settings
   */
  useEffect(() => {
    if (!isNative) return;

    // Start service if:
    // - Voice detection enabled
    // - Shake detection enabled (motion-triggered)
    // - Not in safe mode
    const shouldRun = voiceDetectionEnabled && settings.shakeDetectionEnabled && !isSafeMode;

    if (shouldRun && !isServiceRunning && !isInitializing) {
      startService();
    } else if (!shouldRun && isServiceRunning && !isInitializing) {
      stopService();
    }
  }, [
    isNative,
    voiceDetectionEnabled,
    settings.shakeDetectionEnabled,
    isSafeMode,
    isServiceRunning,
    isInitializing,
    startService,
    stopService,
  ]);

  /**
   * Update service settings when keywords change
   */
  useEffect(() => {
    updateServiceSettings();
  }, [updateServiceSettings]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      // Service continues running in background even when component unmounts
      // This is intentional - only stop via settings toggle
    };
  }, []);

  return {
    isServiceRunning,
    isInitializing,
    startService,
    stopService,
    isNative,
  };
}
