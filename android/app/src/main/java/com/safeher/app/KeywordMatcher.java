package com.safeher.app;

import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.util.Log;

/**
 * Simple voice activity detection using amplitude analysis
 * MVP implementation - detects ANY speech after shake
 * Architecture ready for future upgrade to PocketSphinx or TensorFlow Lite
 */
public class KeywordMatcher {
    private static final String TAG = "KeywordMatcher";

    // Audio recording parameters
    private static final int SAMPLE_RATE = 16000; // 16kHz - standard for speech
    private static final int CHANNEL_CONFIG = AudioFormat.CHANNEL_IN_MONO;
    private static final int AUDIO_FORMAT = AudioFormat.ENCODING_PCM_16BIT;
    private static final int BUFFER_SIZE = AudioRecord.getMinBufferSize(
        SAMPLE_RATE,
        CHANNEL_CONFIG,
        AUDIO_FORMAT
    ) * 2;

    // Voice activity detection parameters
    private static final double VOICE_THRESHOLD = 1500; // Amplitude threshold for voice detection
    private static final int MIN_VOICE_FRAMES = 5; // Minimum consecutive frames with voice
    private static final int SILENCE_FRAMES_TO_STOP = 15; // Frames of silence before stopping

    private AudioRecord audioRecord;
    private boolean isListening = false;
    private Thread recordingThread;
    private KeywordDetectedListener listener;
    private String[] keywords;
    private long audioTimeoutMs = 10000; // 10 seconds default

    /**
     * Interface for keyword detection callbacks
     */
    public interface KeywordDetectedListener {
        void onKeywordDetected(String keyword);
        void onListeningStarted();
        void onListeningStopped(String reason);
        void onError(String error);
    }

    /**
     * Constructor
     * @param keywords Array of keywords to detect (for future ML upgrade)
     */
    public KeywordMatcher(String[] keywords) {
        this.keywords = keywords != null ? keywords : new String[]{"help", "sos"};
    }

    /**
     * Start listening for voice activity
     * @param listener Callback for keyword detection events
     */
    public void startListening(KeywordDetectedListener listener) {
        if (isListening) {
            Log.w(TAG, "Already listening");
            return;
        }

        this.listener = listener;

        try {
            // Initialize AudioRecord
            audioRecord = new AudioRecord(
                MediaRecorder.AudioSource.MIC,
                SAMPLE_RATE,
                CHANNEL_CONFIG,
                AUDIO_FORMAT,
                BUFFER_SIZE
            );

            // Check if AudioRecord initialized successfully
            if (audioRecord.getState() != AudioRecord.STATE_INITIALIZED) {
                Log.e(TAG, "AudioRecord initialization failed");
                if (listener != null) {
                    listener.onError("Failed to initialize audio recording");
                }
                return;
            }

            isListening = true;
            audioRecord.startRecording();

            if (listener != null) {
                listener.onListeningStarted();
            }

            Log.d(TAG, "Started listening for voice activity (timeout: " + audioTimeoutMs + "ms)");

            // Start recording thread
            recordingThread = new Thread(new RecordingRunnable());
            recordingThread.start();

        } catch (SecurityException e) {
            Log.e(TAG, "Microphone permission not granted", e);
            if (listener != null) {
                listener.onError("Microphone permission not granted");
            }
        } catch (Exception e) {
            Log.e(TAG, "Error starting audio recording", e);
            if (listener != null) {
                listener.onError("Error starting audio: " + e.getMessage());
            }
        }
    }

    /**
     * Stop listening for voice activity
     */
    public void stopListening() {
        isListening = false;

        if (recordingThread != null) {
            recordingThread.interrupt();
            try {
                recordingThread.join(1000); // Wait up to 1 second
            } catch (InterruptedException e) {
                Log.w(TAG, "Interrupted while waiting for recording thread to stop");
            }
            recordingThread = null;
        }

        if (audioRecord != null) {
            try {
                if (audioRecord.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) {
                    audioRecord.stop();
                }
                audioRecord.release();
            } catch (Exception e) {
                Log.e(TAG, "Error stopping audio recording", e);
            }
            audioRecord = null;
        }

        Log.d(TAG, "Stopped listening");
    }

    /**
     * Set audio recording timeout
     * @param timeoutMs Maximum listening duration in milliseconds
     */
    public void setAudioTimeout(long timeoutMs) {
        this.audioTimeoutMs = timeoutMs;
    }

    /**
     * Update keywords (for future ML implementation)
     * @param keywords Array of keywords to detect
     */
    public void updateKeywords(String[] keywords) {
        this.keywords = keywords != null ? keywords : new String[]{"help", "sos"};
        Log.d(TAG, "Keywords updated: " + keywords.length + " keywords");
    }

    /**
     * Recording thread runnable - processes audio frames
     */
    private class RecordingRunnable implements Runnable {
        @Override
        public void run() {
            short[] audioBuffer = new short[BUFFER_SIZE / 2]; // 16-bit samples
            long startTime = System.currentTimeMillis();
            int voiceFrameCount = 0;
            int silenceFrameCount = 0;
            boolean voiceDetected = false;

            Log.d(TAG, "Recording thread started");

            while (isListening && !Thread.interrupted()) {
                // Check timeout
                if (System.currentTimeMillis() - startTime > audioTimeoutMs) {
                    Log.d(TAG, "Audio timeout reached");
                    if (listener != null) {
                        listener.onListeningStopped("timeout");
                    }
                    break;
                }

                // Read audio data
                int samplesRead = audioRecord.read(audioBuffer, 0, audioBuffer.length);

                if (samplesRead > 0) {
                    // Calculate RMS (Root Mean Square) amplitude
                    double rms = calculateRMS(audioBuffer, samplesRead);

                    // Voice activity detection based on amplitude
                    if (rms > VOICE_THRESHOLD) {
                        voiceFrameCount++;
                        silenceFrameCount = 0;

                        // If we detect voice for MIN_VOICE_FRAMES consecutive frames
                        if (voiceFrameCount >= MIN_VOICE_FRAMES && !voiceDetected) {
                            voiceDetected = true;
                            Log.d(TAG, "Voice activity detected! RMS: " + rms);

                            // For MVP: Trigger on ANY voice after shake
                            // Future: Implement actual keyword matching using PocketSphinx
                            if (listener != null) {
                                // Use first keyword as placeholder (user shook device, said something)
                                String detectedKeyword = keywords.length > 0 ? keywords[0] : "voice";
                                listener.onKeywordDetected(detectedKeyword);
                            }

                            // Stop listening after detection
                            if (listener != null) {
                                listener.onListeningStopped("keyword_detected");
                            }
                            break;
                        }
                    } else {
                        // Silence detected
                        if (voiceDetected) {
                            silenceFrameCount++;

                            // If silence continues for SILENCE_FRAMES_TO_STOP frames, stop
                            if (silenceFrameCount >= SILENCE_FRAMES_TO_STOP) {
                                Log.d(TAG, "Extended silence detected, stopping");
                                if (listener != null) {
                                    listener.onListeningStopped("silence");
                                }
                                break;
                            }
                        } else {
                            // Reset voice frame count if silence before voice confirmed
                            voiceFrameCount = 0;
                        }
                    }
                }
            }

            // Cleanup
            stopListening();
            Log.d(TAG, "Recording thread finished");
        }

        /**
         * Calculate RMS (Root Mean Square) amplitude of audio buffer
         * @param audioBuffer Audio samples
         * @param samplesRead Number of samples read
         * @return RMS amplitude
         */
        private double calculateRMS(short[] audioBuffer, int samplesRead) {
            long sum = 0;
            for (int i = 0; i < samplesRead; i++) {
                sum += audioBuffer[i] * audioBuffer[i];
            }
            double mean = sum / (double) samplesRead;
            return Math.sqrt(mean);
        }
    }

    /**
     * Check if currently listening
     * @return true if listening for voice activity
     */
    public boolean isListening() {
        return isListening;
    }
}
