import { useRef, useCallback, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import SirenPlayer from '@/lib/siren-player';
import { toast } from '@/lib/toast';

export function useSiren() {
  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const isPlayingRef = useRef(false);
  const animationFrameRef = useRef<number | null>(null);
  const isNative = Capacitor.isNativePlatform();

  const startSiren = useCallback(async () => {
    if (isPlayingRef.current) return;

    // Use native plugin on Android for main speaker + max volume (bypasses silent mode)
    if (isNative) {
      try {
        console.log('🔊 Trying native siren (main speaker, max volume, bypasses silent mode)');
        const result = await SirenPlayer.startSiren();
        if (result.success) {
          isPlayingRef.current = true;
          console.log('✅ Native siren started:', result.message);
          return; // Success - no need for Web Audio fallback
        } else {
          console.warn('⚠️ Native siren unavailable, falling back to Web Audio:', result.message);
          // Don't return - fall through to Web Audio fallback
        }
      } catch (error) {
        console.warn('⚠️ Native siren unavailable (plugin not implemented), using Web Audio:', error);
        // Fall through to Web Audio fallback
      }
    }

    // Web Audio fallback (respects system volume/silent mode)
    try {
      console.log('🔊 Starting Web Audio siren (respects system volume)');
      // Create audio context
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      const ctx = audioContextRef.current;

      // Resume context if suspended (required on mobile)
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      // Create oscillator for siren sound
      oscillatorRef.current = ctx.createOscillator();
      gainRef.current = ctx.createGain();

      // Set up oscillator - use sawtooth for harsh urgent sound
      oscillatorRef.current.type = 'sawtooth';
      oscillatorRef.current.frequency.setValueAtTime(600, ctx.currentTime);

      // Set up gain - increased volume
      gainRef.current.gain.setValueAtTime(0.8, ctx.currentTime);

      // Connect nodes
      oscillatorRef.current.connect(gainRef.current);
      gainRef.current.connect(ctx.destination);

      // Start oscillator
      oscillatorRef.current.start();
      isPlayingRef.current = true;

      console.log('✅ Siren started with Web Audio');

      // Create siren effect by modulating frequency
      let lastModulationTime = ctx.currentTime;
      const modulateSiren = () => {
        if (!oscillatorRef.current || !audioContextRef.current || !isPlayingRef.current) return;

        const ctx = audioContextRef.current;
        const now = ctx.currentTime;

        // Create a siren sweep effect between 600Hz and 1000Hz (more urgent)
        oscillatorRef.current.frequency.cancelScheduledValues(now);
        oscillatorRef.current.frequency.setValueAtTime(600, now);
        oscillatorRef.current.frequency.linearRampToValueAtTime(1000, now + 0.5);
        oscillatorRef.current.frequency.linearRampToValueAtTime(600, now + 1);

        lastModulationTime = now;

        // Schedule next modulation
        animationFrameRef.current = requestAnimationFrame(() => {
          setTimeout(modulateSiren, 900);
        });
      };

      modulateSiren();

      toast({
        title: "Siren Activated",
        description: "Siren is now playing at maximum volume",
      });
    } catch (error) {
      console.error('Failed to start siren:', error);
      toast({
        title: "Siren Error",
        description: "Failed to start siren. Check browser permissions.",
        variant: "destructive"
      });
    }
  }, [isNative]);

  const stopSiren = useCallback(async () => {
    isPlayingRef.current = false;

    // Stop native siren if on native platform
    if (isNative) {
      try {
        console.log('🔇 Stopping native siren');
        await SirenPlayer.stopSiren();
        console.log('✅ Native siren stopped');
        return;
      } catch (error) {
        console.log('ℹ️ Native siren plugin not implemented, stopping Web Audio');
        // Continue to cleanup Web Audio fallback
      }
    }

    // Stop Web Audio
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    if (oscillatorRef.current) {
      try {
        oscillatorRef.current.stop();
        oscillatorRef.current.disconnect();
        console.log('✅ Web Audio siren stopped');
      } catch (e) {
        // Oscillator might already be stopped
      }
      oscillatorRef.current = null;
    }

    if (gainRef.current) {
      gainRef.current.disconnect();
      gainRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
  }, [isNative]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopSiren();
    };
  }, [stopSiren]);

  return { startSiren, stopSiren, isPlaying: isPlayingRef.current };
}
