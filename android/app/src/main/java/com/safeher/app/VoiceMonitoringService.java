package com.safeher.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import android.util.Log;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class VoiceMonitoringService extends Service {
    private static final String TAG = "VoiceMonitoringService";
    private static final String CHANNEL_ID = "voice_monitoring_channel";
    private static final int NOTIFICATION_ID = 1001;

    private SpeechRecognizer speechRecognizer;
    private Intent recognizerIntent;
    private boolean isListening = false;
    private List<String> keywords = Arrays.asList("help me", "save me", "bachao", "मदद", "बचाओ", "help");

    @Override
    public void onCreate() {
        super.onCreate();
        Log.d(TAG, "Voice Monitoring Service created");
        createNotificationChannel();
        initializeSpeechRecognizer();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Log.d(TAG, "Voice Monitoring Service started");

        // Start foreground service with notification
        Notification notification = createNotification();
        startForeground(NOTIFICATION_ID, notification);

        // Start voice recognition
        startListening();

        return START_STICKY; // Restart service if killed
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        Log.d(TAG, "Voice Monitoring Service destroyed");
        stopListening();
        if (speechRecognizer != null) {
            speechRecognizer.destroy();
        }
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Voice Monitoring",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Monitoring voice for emergency keywords");
            channel.setShowBadge(false);

            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification createNotification() {
        Intent notificationIntent = new Intent(this, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this,
            0,
            notificationIntent,
            PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("SafeHer Protection Active")
            .setContentText("Listening for emergency keywords")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build();
    }

    private void initializeSpeechRecognizer() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            Log.e(TAG, "Speech recognition not available");
            stopSelf();
            return;
        }

        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
        speechRecognizer.setRecognitionListener(new RecognitionListener() {
            @Override
            public void onReadyForSpeech(Bundle params) {
                Log.d(TAG, "Ready for speech");
            }

            @Override
            public void onBeginningOfSpeech() {
                Log.d(TAG, "Speech started");
            }

            @Override
            public void onRmsChanged(float rmsdB) {
                // Audio level changed
            }

            @Override
            public void onBufferReceived(byte[] buffer) {
                // Buffer received
            }

            @Override
            public void onEndOfSpeech() {
                Log.d(TAG, "Speech ended");
            }

            @Override
            public void onError(int error) {
                Log.e(TAG, "Speech recognition error: " + error);
                // Restart listening after error
                if (isListening) {
                    restartListening();
                }
            }

            @Override
            public void onResults(Bundle results) {
                ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (matches != null) {
                    for (String result : matches) {
                        Log.d(TAG, "Recognized: " + result);
                        checkForKeywords(result);
                    }
                }
                // Continue listening
                if (isListening) {
                    restartListening();
                }
            }

            @Override
            public void onPartialResults(Bundle partialResults) {
                ArrayList<String> matches = partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (matches != null) {
                    for (String result : matches) {
                        Log.d(TAG, "Partial: " + result);
                        checkForKeywords(result);
                    }
                }
            }

            @Override
            public void onEvent(int eventType, Bundle params) {
                // Event received
            }
        });

        recognizerIntent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        recognizerIntent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        recognizerIntent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
        recognizerIntent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        recognizerIntent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
    }

    private void startListening() {
        if (speechRecognizer != null && !isListening) {
            isListening = true;
            speechRecognizer.startListening(recognizerIntent);
            Log.d(TAG, "Started listening");
        }
    }

    private void stopListening() {
        if (speechRecognizer != null && isListening) {
            isListening = false;
            speechRecognizer.stopListening();
            Log.d(TAG, "Stopped listening");
        }
    }

    private void restartListening() {
        // Small delay before restarting
        new android.os.Handler().postDelayed(new Runnable() {
            @Override
            public void run() {
                if (isListening && speechRecognizer != null) {
                    speechRecognizer.startListening(recognizerIntent);
                }
            }
        }, 500); // 500ms delay
    }

    private void checkForKeywords(String text) {
        String lowerText = text.toLowerCase();
        for (String keyword : keywords) {
            if (lowerText.contains(keyword.toLowerCase())) {
                Log.w(TAG, "KEYWORD DETECTED: " + keyword);
                triggerSOS(keyword);
                break;
            }
        }
    }

    private void triggerSOS(String keyword) {
        Log.w(TAG, "KEYWORD DETECTED: " + keyword);

        // Broadcast keyword detection to the app
        Intent broadcastIntent = new Intent("com.safeher.app.KEYWORD_DETECTED");
        broadcastIntent.putExtra("keyword", keyword);
        sendBroadcast(broadcastIntent);

        // Update notification
        updateNotificationForSOS(keyword);

        // Launch the app with deep link
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        launchIntent.setAction(Intent.ACTION_VIEW);
        launchIntent.setData(android.net.Uri.parse("safeher://trigger_sos?keyword=" + android.net.Uri.encode(keyword)));
        launchIntent.putExtra("trigger_sos", true);
        launchIntent.putExtra("keyword", keyword);
        startActivity(launchIntent);
    }

    private void updateNotificationForSOS(String keyword) {
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager != null) {
            Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("🚨 EMERGENCY DETECTED")
                .setContentText("Keyword detected: " + keyword)
                .setSmallIcon(android.R.drawable.ic_dialog_alert)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .build();

            manager.notify(NOTIFICATION_ID, notification);
        }
    }
}
