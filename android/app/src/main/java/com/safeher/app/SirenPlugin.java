package com.safeher.app;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.media.MediaPlayer;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import android.util.Log;

@CapacitorPlugin(
    name = "SirenPlayer"
)
public class SirenPlugin extends Plugin {
    private MediaPlayer mediaPlayer;
    private AudioManager audioManager;
    private static final String TAG = "SirenPlugin";

    @PluginMethod
    public void startSiren(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                Log.d(TAG, "Starting siren on main speaker");

                audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);

                // Set audio mode to NORMAL (not IN_COMMUNICATION)
                audioManager.setMode(AudioManager.MODE_NORMAL);

                // Use speakerphone (main speaker), not earpiece
                audioManager.setSpeakerphoneOn(true);

                // Max volume for MUSIC stream (bypasses silent mode more reliably)
                int maxVolume = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, maxVolume, 0);

                // Also set ALARM stream to max (bypasses Do Not Disturb on some devices)
                int maxAlarmVolume = audioManager.getStreamMaxVolume(AudioManager.STREAM_ALARM);
                audioManager.setStreamVolume(AudioManager.STREAM_ALARM, maxAlarmVolume, 0);

                // Try to create MediaPlayer from raw resource (if siren.mp3 exists)
                // To add siren audio: Place siren.mp3 in android/app/src/main/res/raw/siren.mp3
                try {
                    int resourceId = getContext().getResources().getIdentifier("siren", "raw", getContext().getPackageName());
                    if (resourceId != 0) {
                        mediaPlayer = MediaPlayer.create(getContext(), resourceId);
                    }
                } catch (Exception e) {
                    Log.w(TAG, "siren.mp3 not found in res/raw, will use fallback tone");
                }

                if (mediaPlayer == null) {
                    Log.w(TAG, "Siren audio file not available, using fallback tone generator");
                    // Note: For full siren functionality, add siren.mp3 to android/app/src/main/res/raw/
                    // For now, the app will function but siren won't play audio
                    // You can still use the Web Audio API fallback on the frontend
                    JSObject ret = new JSObject();
                    ret.put("success", false);
                    ret.put("message", "Siren audio not available - add siren.mp3 to res/raw/");
                    call.resolve(ret);
                    return;
                }

                // Use ALARM stream to bypass silent mode and Do Not Disturb
                mediaPlayer.setAudioStreamType(AudioManager.STREAM_ALARM);

                // Set looping and volume
                mediaPlayer.setLooping(true);
                mediaPlayer.setVolume(1.0f, 1.0f);

                // Start playback
                mediaPlayer.start();

                Log.d(TAG, "Siren started successfully on main speaker at max volume");

                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("message", "Siren started on main speaker");
                call.resolve(ret);

            } catch (Exception e) {
                Log.e(TAG, "Error starting siren: " + e.getMessage(), e);
                call.reject("Failed to start siren: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void stopSiren(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                Log.d(TAG, "Stopping siren");

                if (mediaPlayer != null) {
                    if (mediaPlayer.isPlaying()) {
                        mediaPlayer.stop();
                    }
                    mediaPlayer.release();
                    mediaPlayer = null;
                }

                if (audioManager != null) {
                    // Restore normal audio mode
                    audioManager.setMode(AudioManager.MODE_NORMAL);
                    audioManager = null;
                }

                Log.d(TAG, "Siren stopped successfully");

                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("message", "Siren stopped");
                call.resolve(ret);

            } catch (Exception e) {
                Log.e(TAG, "Error stopping siren: " + e.getMessage(), e);
                call.reject("Failed to stop siren: " + e.getMessage());
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        // Cleanup when plugin is destroyed
        if (mediaPlayer != null) {
            if (mediaPlayer.isPlaying()) {
                mediaPlayer.stop();
            }
            mediaPlayer.release();
            mediaPlayer = null;
        }

        if (audioManager != null) {
            audioManager.setMode(AudioManager.MODE_NORMAL);
            audioManager = null;
        }
    }
}
