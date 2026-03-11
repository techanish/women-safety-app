package com.safeher.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;
import androidx.core.app.NotificationCompat;

/**
 * Foreground service for background voice detection
 * Monitors accelerometer for shake, then activates voice detection
 */
public class VoiceDetectionService extends Service {
    private static final String TAG = "VoiceDetectionService";

    // Notification
    private static final String CHANNEL_ID = "SafeHer_VoiceDetection";
    private static final int NOTIFICATION_ID = 1001;

    // Intent actions
    public static final String ACTION_START_DETECTION = "com.safeher.app.START_DETECTION";
    public static final String ACTION_STOP_DETECTION = "com.safeher.app.STOP_DETECTION";
    public static final String ACTION_UPDATE_SETTINGS = "com.safeher.app.UPDATE_SETTINGS";

    // Intent extras
    public static final String EXTRA_KEYWORDS = "keywords";
    public static final String EXTRA_SHAKE_THRESHOLD = "shakeThreshold";
    public static final String EXTRA_AUDIO_TIMEOUT = "audioTimeout";

    // Broadcast actions
    public static final String BROADCAST_KEYWORD_DETECTED = "com.safeher.app.KEYWORD_DETECTED";
    public static final String BROADCAST_EXTRA_KEYWORD = "keyword";

    // Components
    private MotionSensorManager motionSensorManager;
    private KeywordMatcher keywordMatcher;
    private PowerManager.WakeLock wakeLock;

    // State
    private boolean isListening = false;
    private String[] keywords = {"help", "save me", "sos"};
    private float shakeThreshold = 25.0f;
    private long audioTimeout = 10000; // 10 seconds

    @Override
    public void onCreate() {
        super.onCreate();
        Log.d(TAG, "Service created");

        // Create notification channel
        createNotificationChannel();

        // Initialize motion sensor manager
        motionSensorManager = new MotionSensorManager(this);

        // Acquire wake lock to keep service running
        PowerManager powerManager = (PowerManager) getSystemService(POWER_SERVICE);
        wakeLock = powerManager.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            "SafeHer::VoiceDetectionWakeLock"
        );
        wakeLock.acquire();

        Log.d(TAG, "Wake lock acquired");
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            return START_STICKY;
        }

        String action = intent.getAction();
        Log.d(TAG, "onStartCommand: " + action);

        if (ACTION_START_DETECTION.equals(action)) {
            handleStartDetection(intent);
        } else if (ACTION_STOP_DETECTION.equals(action)) {
            handleStopDetection();
        } else if (ACTION_UPDATE_SETTINGS.equals(action)) {
            handleUpdateSettings(intent);
        }

        // START_STICKY ensures service restarts if killed by system
        return START_STICKY;
    }

    /**
     * Handle start detection action
     */
    private void handleStartDetection(Intent intent) {
        // Extract settings from intent
        String[] keywordsArray = intent.getStringArrayExtra(EXTRA_KEYWORDS);
        if (keywordsArray != null) {
            keywords = keywordsArray;
        }

        shakeThreshold = intent.getFloatExtra(EXTRA_SHAKE_THRESHOLD, 25.0f);
        audioTimeout = intent.getLongExtra(EXTRA_AUDIO_TIMEOUT, 10000);

        Log.d(TAG, "Starting detection with " + keywords.length + " keywords, shake threshold: "
            + shakeThreshold + ", audio timeout: " + audioTimeout);

        // Start foreground service with notification
        startForeground(NOTIFICATION_ID, createNotification());

        // Start motion monitoring
        motionSensorManager.setThreshold(shakeThreshold);
        motionSensorManager.startMonitoring(new MotionSensorManager.ShakeListener() {
            @Override
            public void onShakeDetected(float magnitude) {
                handleShakeDetected(magnitude);
            }
        });

        isListening = true;
        Log.d(TAG, "Voice detection service started successfully");
    }

    /**
     * Handle stop detection action
     */
    private void handleStopDetection() {
        Log.d(TAG, "Stopping detection");

        isListening = false;

        // Stop motion monitoring
        if (motionSensorManager != null) {
            motionSensorManager.stopMonitoring();
        }

        // Stop keyword matcher if active
        if (keywordMatcher != null) {
            keywordMatcher.stopListening();
            keywordMatcher = null;
        }

        // Stop foreground service
        stopForeground(true);
        stopSelf();

        Log.d(TAG, "Voice detection service stopped");
    }

    /**
     * Handle update settings action
     */
    private void handleUpdateSettings(Intent intent) {
        String[] keywordsArray = intent.getStringArrayExtra(EXTRA_KEYWORDS);
        if (keywordsArray != null) {
            keywords = keywordsArray;
            Log.d(TAG, "Keywords updated: " + keywords.length + " keywords");
        }

        float newThreshold = intent.getFloatExtra(EXTRA_SHAKE_THRESHOLD, -1);
        if (newThreshold > 0) {
            shakeThreshold = newThreshold;
            if (motionSensorManager != null) {
                motionSensorManager.setThreshold(shakeThreshold);
            }
            Log.d(TAG, "Shake threshold updated: " + shakeThreshold);
        }

        long newTimeout = intent.getLongExtra(EXTRA_AUDIO_TIMEOUT, -1);
        if (newTimeout > 0) {
            audioTimeout = newTimeout;
            Log.d(TAG, "Audio timeout updated: " + audioTimeout);
        }
    }

    /**
     * Handle shake detection event
     */
    private void handleShakeDetected(float magnitude) {
        Log.d(TAG, "Shake detected with magnitude: " + magnitude + ", starting voice detection");

        // Don't start new listening if already listening
        if (keywordMatcher != null && keywordMatcher.isListening()) {
            Log.d(TAG, "Already listening for keywords, ignoring shake");
            return;
        }

        // Initialize keyword matcher
        keywordMatcher = new KeywordMatcher(keywords);
        keywordMatcher.setAudioTimeout(audioTimeout);

        // Start listening for keywords
        keywordMatcher.startListening(new KeywordMatcher.KeywordDetectedListener() {
            @Override
            public void onKeywordDetected(String keyword) {
                Log.d(TAG, "Keyword detected: " + keyword);
                broadcastKeywordDetected(keyword);
            }

            @Override
            public void onListeningStarted() {
                Log.d(TAG, "Audio recording started");
                updateNotification("Listening for keywords...");
            }

            @Override
            public void onListeningStopped(String reason) {
                Log.d(TAG, "Audio recording stopped: " + reason);
                updateNotification("Monitoring for shake...");
            }

            @Override
            public void onError(String error) {
                Log.e(TAG, "Keyword matcher error: " + error);
                updateNotification("Monitoring for shake...");
            }
        });
    }

    /**
     * Broadcast keyword detected event to app
     */
    private void broadcastKeywordDetected(String keyword) {
        Intent intent = new Intent(BROADCAST_KEYWORD_DETECTED);
        intent.putExtra(BROADCAST_EXTRA_KEYWORD, keyword);
        intent.setPackage(getPackageName()); // Limit to our app only
        sendBroadcast(intent);

        Log.d(TAG, "Broadcasted keyword detection: " + keyword);
    }

    /**
     * Create notification channel (Android 8+)
     */
    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "SafeHer Voice Detection",
                NotificationManager.IMPORTANCE_LOW // Low priority, non-intrusive
            );
            channel.setDescription("Monitors for emergency voice commands");
            channel.setShowBadge(false);

            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
                Log.d(TAG, "Notification channel created");
            }
        }
    }

    /**
     * Create persistent notification
     */
    private Notification createNotification() {
        return createNotificationWithText("Monitoring for shake...");
    }

    /**
     * Create notification with custom text
     */
    private Notification createNotificationWithText(String text) {
        // Intent to open app when notification clicked
        Intent notificationIntent = new Intent(this, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this,
            0,
            notificationIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        // Try to use app icon, fallback to system icon
        int iconId = getApplicationInfo().icon; // Use app icon
        if (iconId == 0) {
            iconId = android.R.drawable.ic_dialog_info; // System fallback
        }

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("SafeHer Voice Guard Active")
            .setContentText(text)
            .setSmallIcon(iconId)
            .setContentIntent(pendingIntent)
            .setOngoing(true) // Cannot be dismissed
            .setPriority(NotificationCompat.PRIORITY_LOW) // Low priority
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .build();
    }

    /**
     * Update notification text
     */
    private void updateNotification(String text) {
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) {
            manager.notify(NOTIFICATION_ID, createNotificationWithText(text));
        }
    }

    @Override
    public void onDestroy() {
        Log.d(TAG, "Service destroyed");

        // Stop monitoring
        if (motionSensorManager != null) {
            motionSensorManager.stopMonitoring();
        }

        // Stop keyword matcher
        if (keywordMatcher != null) {
            keywordMatcher.stopListening();
        }

        // Release wake lock
        if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
            Log.d(TAG, "Wake lock released");
        }

        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        // Not a bound service
        return null;
    }

    /**
     * Check if service is currently listening
     */
    public boolean isListening() {
        return isListening;
    }
}
