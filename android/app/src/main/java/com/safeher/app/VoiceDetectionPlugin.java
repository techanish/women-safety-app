package com.safeher.app;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

/**
 * Capacitor plugin for background voice detection
 * Bridges React/TypeScript to VoiceDetectionService
 */
@CapacitorPlugin(
    name = "BackgroundVoiceDetection",
    permissions = {
        @Permission(strings = {
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.FOREGROUND_SERVICE,
            Manifest.permission.WAKE_LOCK,
            Manifest.permission.BODY_SENSORS
        }, alias = "voiceDetection")
    }
)
public class VoiceDetectionPlugin extends Plugin {
    private static final String TAG = "VoiceDetectionPlugin";

    private BroadcastReceiver keywordReceiver;
    private boolean isServiceRunning = false;

    @Override
    public void load() {
        super.load();

        // Register broadcast receiver for keyword detection events
        registerKeywordReceiver();

        Log.d(TAG, "Plugin loaded");
    }

    /**
     * Start background voice detection service
     */
    @PluginMethod
    public void startBackgroundDetection(PluginCall call) {
        Log.d(TAG, "startBackgroundDetection called");

        // Check permissions
        if (!hasRequiredPermissions()) {
            String message = "Required permissions not granted. Please enable microphone and sensor permissions.";
            Log.e(TAG, message);
            call.reject(message);
            return;
        }

        // Check if already running
        if (isServiceRunning) {
            Log.d(TAG, "Service already running");
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Service already running");
            call.resolve(ret);
            return;
        }

        try {
            // Extract settings from call
            JSArray keywordsArray = call.getArray("keywords");
            String[] keywords = null;

            if (keywordsArray != null) {
                keywords = new String[keywordsArray.length()];
                for (int i = 0; i < keywordsArray.length(); i++) {
                    keywords[i] = keywordsArray.getString(i);
                }
            }

            float shakeThreshold = call.getFloat("shakeThreshold", 25.0f);
            int audioTimeout = call.getInt("audioTimeout", 10000);

            // Create intent to start service
            Intent serviceIntent = new Intent(getContext(), VoiceDetectionService.class);
            serviceIntent.setAction(VoiceDetectionService.ACTION_START_DETECTION);

            if (keywords != null) {
                serviceIntent.putExtra(VoiceDetectionService.EXTRA_KEYWORDS, keywords);
            }
            serviceIntent.putExtra(VoiceDetectionService.EXTRA_SHAKE_THRESHOLD, shakeThreshold);
            serviceIntent.putExtra(VoiceDetectionService.EXTRA_AUDIO_TIMEOUT, (long) audioTimeout);

            // Start foreground service
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                getContext().startForegroundService(serviceIntent);
            } else {
                getContext().startService(serviceIntent);
            }

            isServiceRunning = true;

            Log.d(TAG, "Background voice detection service started");

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Background voice detection started");
            call.resolve(ret);

        } catch (Exception e) {
            Log.e(TAG, "Error starting background voice detection", e);
            call.reject("Failed to start background voice detection: " + e.getMessage());
        }
    }

    /**
     * Stop background voice detection service
     */
    @PluginMethod
    public void stopBackgroundDetection(PluginCall call) {
        Log.d(TAG, "stopBackgroundDetection called");

        try {
            Intent serviceIntent = new Intent(getContext(), VoiceDetectionService.class);
            serviceIntent.setAction(VoiceDetectionService.ACTION_STOP_DETECTION);
            getContext().startService(serviceIntent);

            isServiceRunning = false;

            Log.d(TAG, "Background voice detection service stopped");

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Background voice detection stopped");
            call.resolve(ret);

        } catch (Exception e) {
            Log.e(TAG, "Error stopping background voice detection", e);
            call.reject("Failed to stop background voice detection: " + e.getMessage());
        }
    }

    /**
     * Update settings while service is running
     */
    @PluginMethod
    public void updateSettings(PluginCall call) {
        Log.d(TAG, "updateSettings called");

        try {
            Intent serviceIntent = new Intent(getContext(), VoiceDetectionService.class);
            serviceIntent.setAction(VoiceDetectionService.ACTION_UPDATE_SETTINGS);

            // Extract settings
            JSArray keywordsArray = call.getArray("keywords");
            if (keywordsArray != null) {
                String[] keywords = new String[keywordsArray.length()];
                for (int i = 0; i < keywordsArray.length(); i++) {
                    keywords[i] = keywordsArray.getString(i);
                }
                serviceIntent.putExtra(VoiceDetectionService.EXTRA_KEYWORDS, keywords);
            }

            Float shakeThreshold = call.getFloat("shakeThreshold");
            if (shakeThreshold != null) {
                serviceIntent.putExtra(VoiceDetectionService.EXTRA_SHAKE_THRESHOLD, shakeThreshold);
            }

            Integer audioTimeout = call.getInt("audioTimeout");
            if (audioTimeout != null) {
                serviceIntent.putExtra(VoiceDetectionService.EXTRA_AUDIO_TIMEOUT, (long) audioTimeout);
            }

            getContext().startService(serviceIntent);

            Log.d(TAG, "Settings updated");

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Settings updated");
            call.resolve(ret);

        } catch (Exception e) {
            Log.e(TAG, "Error updating settings", e);
            call.reject("Failed to update settings: " + e.getMessage());
        }
    }

    /**
     * Get service status
     */
    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("isRunning", isServiceRunning);
        ret.put("hasPermissions", hasRequiredPermissions());
        call.resolve(ret);
    }

    /**
     * Register broadcast receiver for keyword detection events
     */
    private void registerKeywordReceiver() {
        keywordReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (VoiceDetectionService.BROADCAST_KEYWORD_DETECTED.equals(intent.getAction())) {
                    String keyword = intent.getStringExtra(VoiceDetectionService.BROADCAST_EXTRA_KEYWORD);
                    Log.d(TAG, "Keyword detected broadcast received: " + keyword);

                    // Notify JS layer via Capacitor event
                    JSObject data = new JSObject();
                    data.put("keyword", keyword);
                    notifyListeners("keywordDetected", data);
                }
            }
        };

        // Register receiver with intent filter
        IntentFilter filter = new IntentFilter(VoiceDetectionService.BROADCAST_KEYWORD_DETECTED);
        getContext().registerReceiver(keywordReceiver, filter);

        Log.d(TAG, "Keyword broadcast receiver registered");
    }

    /**
     * Unregister broadcast receiver
     */
    private void unregisterKeywordReceiver() {
        if (keywordReceiver != null) {
            try {
                getContext().unregisterReceiver(keywordReceiver);
                keywordReceiver = null;
                Log.d(TAG, "Keyword broadcast receiver unregistered");
            } catch (Exception e) {
                Log.w(TAG, "Error unregistering receiver", e);
            }
        }
    }

    /**
     * Check if all required permissions are granted
     */
    public boolean hasRequiredPermissions() {
        // Check RECORD_AUDIO permission
        boolean hasAudioPermission = ContextCompat.checkSelfPermission(
            getContext(),
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED;

        // Check BODY_SENSORS permission (for accelerometer on Android 12+)
        boolean hasSensorPermission = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            hasSensorPermission = ContextCompat.checkSelfPermission(
                getContext(),
                Manifest.permission.BODY_SENSORS
            ) == PackageManager.PERMISSION_GRANTED;
        }

        return hasAudioPermission && hasSensorPermission;
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        unregisterKeywordReceiver();
        Log.d(TAG, "Plugin destroyed");
    }
}
