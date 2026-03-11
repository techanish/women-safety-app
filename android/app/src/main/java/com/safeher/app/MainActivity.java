package com.safeher.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.JSObject;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Register custom plugins
        registerPlugin(SMSPlugin.class);
        registerPlugin(SirenPlugin.class);
        registerPlugin(CameraRecorderPlugin.class);
        registerPlugin(VoiceDetectionPlugin.class);
        registerPlugin(BackgroundVoiceDetectionPlugin.class);

        // Auto-start voice monitoring service
        startVoiceMonitoringService();

        // Handle SOS trigger from background service
        handleSOSIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleSOSIntent(intent);
    }

    private void startVoiceMonitoringService() {
        Intent serviceIntent = new Intent(this, VoiceMonitoringService.class);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(serviceIntent);
            } else {
                startService(serviceIntent);
            }
        } catch (Exception e) {
            // Service start failed - permissions might not be granted yet
            e.printStackTrace();
        }
    }

    private void handleSOSIntent(Intent intent) {
        if (intent != null && intent.getBooleanExtra("trigger_sos", false)) {
            String keyword = intent.getStringExtra("keyword");

            // Send event to JavaScript side
            JSObject ret = new JSObject();
            ret.put("keyword", keyword);
            ret.put("source", "background_service");

            // Notify background voice detection plugin
            getBridge().triggerJSEvent("app", "keywordDetected", ret.toString());
        }
    }
}
