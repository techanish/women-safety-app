import { useEffect, useCallback, useRef } from 'react';
import { Capacitor } from '@capacitor/core';

interface ShakeDetectionOptions {
  threshold?: number;
  timeout?: number;
  onShake: () => void;
  enabled: boolean;
}

/**
 * Hook to detect device shake using accelerometer
 * Works on both web and native platforms
 */
export function useShakeDetection({
  threshold = 15, // Shake sensitivity threshold
  timeout = 1000, // Minimum time between shake detections (ms)
  onShake,
  enabled,
}: ShakeDetectionOptions) {
  const lastShakeTime = useRef<number>(0);
  const lastX = useRef<number>(0);
  const lastY = useRef<number>(0);
  const lastZ = useRef<number>(0);

  const handleMotion = useCallback(
    (event: DeviceMotionEvent) => {
      if (!enabled) return;

      const current = Date.now();
      if (current - lastShakeTime.current < timeout) {
        return;
      }

      const acceleration = event.accelerationIncludingGravity;
      if (!acceleration) return;

      const x = acceleration.x ?? 0;
      const y = acceleration.y ?? 0;
      const z = acceleration.z ?? 0;

      // Calculate change in acceleration
      const deltaX = Math.abs(x - lastX.current);
      const deltaY = Math.abs(y - lastY.current);
      const deltaZ = Math.abs(z - lastZ.current);

      // Check if the change exceeds the threshold
      if (deltaX + deltaY + deltaZ > threshold) {
        lastShakeTime.current = current;
        console.log('Shake detected!', { deltaX, deltaY, deltaZ });
        onShake();
      }

      // Update last values
      lastX.current = x;
      lastY.current = y;
      lastZ.current = z;
    },
    [enabled, threshold, timeout, onShake]
  );

  useEffect(() => {
    if (!enabled) return;

    const isNative = Capacitor.isNativePlatform();

    if (isNative) {
      console.log('Shake detection enabled on native platform');
    }

    // Check if DeviceMotionEvent is available
    if (typeof DeviceMotionEvent === 'undefined') {
      console.warn('DeviceMotionEvent not supported on this device');
      return;
    }

    // For iOS 13+, we need to request permission
    const requestPermission = async () => {
      if (typeof (DeviceMotionEvent as any).requestPermission === 'function') {
        try {
          const permissionState = await (DeviceMotionEvent as any).requestPermission();
          if (permissionState !== 'granted') {
            console.warn('Device motion permission denied');
            return false;
          }
        } catch (error) {
          console.error('Error requesting device motion permission:', error);
          return false;
        }
      }
      return true;
    };

    const setupListener = async () => {
      const hasPermission = await requestPermission();
      if (!hasPermission) return;

      window.addEventListener('devicemotion', handleMotion, true);
      console.log('Shake detection listener added');
    };

    setupListener();

    return () => {
      window.removeEventListener('devicemotion', handleMotion, true);
      console.log('Shake detection listener removed');
    };
  }, [enabled, handleMotion]);
}
