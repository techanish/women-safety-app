package com.safeher.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "BackgroundVoiceDetection")
public class BackgroundVoiceDetectionPlugin extends Plugin {
    private BroadcastReceiver keywordReceiver;
    private static final String PREFS_NAME = "SafeHerPrefs";
    private static final String KEY_PENDING_KEYWORD = "pending_keyword";

    @Override
    public void load() {
        // Register broadcast receiver for keyword detection
        keywordReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String keyword = intent.getStringExtra("keyword");

                // Save to SharedPreferences for app to check on startup
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit().putString(KEY_PENDING_KEYWORD, keyword).apply();

                // Also notify listeners if app is running
                JSObject ret = new JSObject();
                ret.put("keyword", keyword);
                notifyListeners("keywordDetected", ret);
            }
        };

        IntentFilter filter = new IntentFilter("com.safeher.app.KEYWORD_DETECTED");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getContext().registerReceiver(keywordReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().registerReceiver(keywordReceiver, filter);
        }
    }

    @PluginMethod
    public void startBackgroundDetection(PluginCall call) {
        Intent serviceIntent = new Intent(getContext(), VoiceMonitoringService.class);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                getContext().startForegroundService(serviceIntent);
            } else {
                getContext().startService(serviceIntent);
            }

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Background voice detection started");
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("success", false);
            ret.put("message", "Failed to start service: " + e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void stopBackgroundDetection(PluginCall call) {
        Intent serviceIntent = new Intent(getContext(), VoiceMonitoringService.class);

        try {
            getContext().stopService(serviceIntent);

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Background voice detection stopped");
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("success", false);
            ret.put("message", "Failed to stop service: " + e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        // Simple status check
        JSObject ret = new JSObject();
        ret.put("isRunning", true); // Simplified - could check actual service state
        call.resolve(ret);
    }

    @PluginMethod
    public void updateSettings(PluginCall call) {
        // Could update keywords in the service
        JSObject ret = new JSObject();
        ret.put("success", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void checkPendingTrigger(PluginCall call) {
        // Check if there's a pending keyword trigger from when app was closed
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String pendingKeyword = prefs.getString(KEY_PENDING_KEYWORD, null);

        JSObject ret = new JSObject();
        if (pendingKeyword != null) {
            ret.put("hasPending", true);
            ret.put("keyword", pendingKeyword);
            // Clear the pending trigger
            prefs.edit().remove(KEY_PENDING_KEYWORD).apply();
        } else {
            ret.put("hasPending", false);
        }

        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        if (keywordReceiver != null) {
            getContext().unregisterReceiver(keywordReceiver);
        }
    }
}
