import { useState, useRef, useCallback } from 'react';
import { saveRecordingToFile, getRecordingUri, SavedRecording } from '@/lib/fileStorage';
import { Capacitor } from '@capacitor/core';
import CameraRecorder from '@/lib/camera-recorder';
import { toast } from '@/lib/toast';

interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  audioUrl: string | null;
  videoUrl: string | null;
}

export function useMediaRecorder() {
  const [state, setState] = useState<RecordingState>({
    isRecording: false,
    isPaused: false,
    duration: 0,
    audioUrl: null,
    videoUrl: null,
  });

  // Dual camera support - separate recorders for front and back
  const backRecorderRef = useRef<MediaRecorder | null>(null);
  const backStreamRef = useRef<MediaStream | null>(null);
  const backChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);

  const startRecording = useCallback(async (alertId: string, includeVideo = true) => {
    try {
      if (!includeVideo) {
        // Audio-only recording (fallback)
        return startAudioOnlyRecording(alertId);
      }

      // Use native Camera2 plugin on Android for back camera recording only
      const isNative = Capacitor.isNativePlatform();
      if (isNative) {
        try {
          console.log('🎥 Using native Camera2 for back camera recording...');
          startTimeRef.current = Date.now();

          // Start native back camera recording
          const result = await CameraRecorder.startDualRecording();

          if (result.success) {
            console.log('✅ Native back camera started');
            console.log('  Back video:', result.backVideoPath);

            // Start duration timer
            timerRef.current = setInterval(() => {
              setState(prev => ({
                ...prev,
                duration: Math.floor((Date.now() - startTimeRef.current) / 1000),
              }));
            }, 1000);

            setState(prev => ({
              ...prev,
              isRecording: true,
              isPaused: false,
              duration: 0,
            }));

            toast.success('Recording back camera');
            return true;
          } else {
            console.warn('⚠️ Native camera failed, falling back to Web');
          }
        } catch (error) {
          console.warn('⚠️ Native camera error, falling back to Web:', error);
          // Fall through to Web fallback
        }
      }

      // Web fallback - back camera only
      console.log('🎥 Starting back camera recording (Web fallback)...');
      startTimeRef.current = Date.now();

      // Get supported MIME type
      let mimeType: string;
      if (MediaRecorder.isTypeSupported('video/mp4;codecs=h264,aac')) {
        mimeType = 'video/mp4;codecs=h264,aac';
      } else if (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a')) {
        mimeType = 'video/mp4;codecs=avc1,mp4a';
      } else if (MediaRecorder.isTypeSupported('video/mp4')) {
        mimeType = 'video/mp4';
      } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) {
        mimeType = 'video/webm;codecs=vp8,opus';
      } else if (MediaRecorder.isTypeSupported('video/webm;codecs=h264')) {
        mimeType = 'video/webm;codecs=h264';
      } else if (MediaRecorder.isTypeSupported('video/webm')) {
        mimeType = 'video/webm';
      } else {
        mimeType = '';
      }

      console.log('🎬 Using mimeType:', mimeType);

      // Start back camera recording
      try {
        console.log('📷 Starting back camera...');
        const backStream = await navigator.mediaDevices.getUserMedia({
          audio: true, // Include audio
          video: {
            facingMode: 'environment', // Back camera
            width: { ideal: 1280, max: 1920 },
            height: { ideal: 720, max: 1080 },
            frameRate: { ideal: 30, max: 30 }
          }
        });
        backStreamRef.current = backStream;

        const options: any = mimeType ? { mimeType } : {};
        const backRecorder = new MediaRecorder(backStream, options);
        backRecorderRef.current = backRecorder;
        backChunksRef.current = [];

        backRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            backChunksRef.current.push(event.data);
          }
        };

        backRecorder.onstop = async () => {
          console.log('⏹️ Back camera recording stopped');
          const blob = new Blob(backChunksRef.current, { type: mimeType || 'video/mp4' });
          const duration = (Date.now() - startTimeRef.current) / 1000;

          // Save to device filesystem
          const savedRecording = await saveRecordingToFile(
            blob,
            alertId,
            'video',
            'back' // Label as back camera
          );

          const recordingData = {
            ...savedRecording,
            duration,
            camera: 'back',
          };

          // Store in localStorage
          const existingKey = `recordings_${alertId}`;
          const existing = localStorage.getItem(existingKey);
          const recordings = existing ? JSON.parse(existing) : [];
          recordings.push(recordingData);
          localStorage.setItem(existingKey, JSON.stringify(recordings));
          console.log(`📝 Back camera recording saved:`, recordingData);
        };

        backRecorder.start(1000);
        console.log('✅ Back camera recording started');

        // Start duration timer
        timerRef.current = setInterval(() => {
          setState(prev => ({
            ...prev,
            duration: Math.floor((Date.now() - startTimeRef.current) / 1000),
          }));
        }, 1000);

        setState(prev => ({
          ...prev,
          isRecording: true,
          isPaused: false,
          duration: 0,
        }));

        console.log('✅ Back camera recording started');
        return true;
      } catch (error) {
        console.error('❌ Back camera not available:', error);
        return false;
      }
    } catch (error) {
      console.error('❌ Failed to start dual camera recording:', error);
      return false;
    }
  }, []);

  // Audio-only fallback
  const startAudioOnlyRecording = async (alertId: string) => {
    try {
      console.log('🎤 Starting audio-only recording...');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100
        },
        video: false
      });
      backStreamRef.current = stream;

      let mimeType: string;
      if (MediaRecorder.isTypeSupported('audio/mp4;codecs=mp4a')) {
        mimeType = 'audio/mp4;codecs=mp4a';
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
      } else if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      } else if (MediaRecorder.isTypeSupported('audio/webm')) {
        mimeType = 'audio/webm';
      } else {
        mimeType = '';
      }

      const options: any = mimeType ? { mimeType } : {};
      const recorder = new MediaRecorder(stream, options);
      backRecorderRef.current = recorder;
      backChunksRef.current = [];
      startTimeRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          backChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(backChunksRef.current, { type: mimeType || 'audio/mp4' });
        const duration = (Date.now() - startTimeRef.current) / 1000;

        const savedRecording = await saveRecordingToFile(blob, alertId, 'audio');
        const recordingData = { ...savedRecording, duration };

        const existingKey = `recordings_${alertId}`;
        const existing = localStorage.getItem(existingKey);
        const recordings = existing ? JSON.parse(existing) : [];
        recordings.push(recordingData);
        localStorage.setItem(existingKey, JSON.stringify(recordings));
      };

      recorder.start(1000);

      timerRef.current = setInterval(() => {
        setState(prev => ({
          ...prev,
          duration: Math.floor((Date.now() - startTimeRef.current) / 1000),
        }));
      }, 1000);

      setState(prev => ({
        ...prev,
        isRecording: true,
        isPaused: false,
        duration: 0,
      }));

      return true;
    } catch (error) {
      console.error('❌ Failed to start audio recording:', error);
      return false;
    }
  };

  const stopRecording = useCallback(async (alertId?: string) => {
    // Stop native recording (if used)
    const isNative = Capacitor.isNativePlatform();
    if (isNative) {
      try {
        console.log('🛑 Stopping native back camera recording...');
        const result = await CameraRecorder.stopDualRecording();

        if (result.success && alertId) {
          const duration = (Date.now() - startTimeRef.current) / 1000;

          // Save back camera recording
          if (result.backVideoPath) {
            const backRecording = {
              filename: result.backVideoPath,
              timestamp: Date.now(),
              type: 'video',
              size: 0, // Will be calculated by native storage
              duration,
              camera: 'back',
              playbackUrl: result.backVideoPath,
            };

            const existingKey = `recordings_${alertId}`;
            const existing = localStorage.getItem(existingKey);
            const recordings = existing ? JSON.parse(existing) : [];
            recordings.push(backRecording);
            localStorage.setItem(existingKey, JSON.stringify(recordings));
            console.log('✅ Native recording saved to history');
          }
        }
      } catch (error) {
        console.warn('⚠️ Error stopping native recording:', error);
      }
    }

    // Stop Web fallback recordings
    if (backRecorderRef.current && backRecorderRef.current.state !== 'inactive') {
      backRecorderRef.current.stop();
    }
    if (backStreamRef.current) {
      backStreamRef.current.getTracks().forEach(track => track.stop());
      backStreamRef.current = null;
    }

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setState(prev => ({
      ...prev,
      isRecording: false,
      isPaused: false,
    }));

    console.log('Recording stopped');
  }, []);

  const pauseRecording = useCallback(() => {
    if (backRecorderRef.current && backRecorderRef.current.state === 'recording') {
      backRecorderRef.current.pause();
    }
    setState(prev => ({ ...prev, isPaused: true }));
  }, []);

  const resumeRecording = useCallback(() => {
    if (backRecorderRef.current && backRecorderRef.current.state === 'paused') {
      backRecorderRef.current.resume();
    }
    setState(prev => ({ ...prev, isPaused: false }));
  }, []);

  const getRecordings = useCallback(async (alertId: string) => {
    const key = `recordings_${alertId}`;
    const stored = localStorage.getItem(key);
    if (!stored) return [];

    const recordings = JSON.parse(stored) as SavedRecording[];

    // Get playback URIs for all recordings
    const withUris = await Promise.all(
      recordings.map(async (rec) => ({
        ...rec,
        playbackUrl: await getRecordingUri(rec.filename),
      }))
    );

    return withUris;
  }, []);

  return {
    ...state,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    getRecordings,
  };
}
