package com.safeher.app;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.ImageFormat;
import android.hardware.camera2.*;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.HandlerThread;
import android.util.Log;
import android.util.Size;
import android.view.Surface;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@CapacitorPlugin(
    name = "CameraRecorder",
    permissions = {
        @Permission(strings = {
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.WRITE_EXTERNAL_STORAGE
        }, alias = "camera")
    }
)
public class CameraRecorderPlugin extends Plugin {
    private static final String TAG = "CameraRecorderPlugin";

    private CameraManager cameraManager;
    private CameraDevice backCamera;
    private CameraCaptureSession backSession;
    private MediaRecorder backRecorder;

    private HandlerThread backgroundThread;
    private Handler backgroundHandler;

    private File backVideoFile;
    private boolean isRecording = false;

    @PluginMethod
    public void startDualRecording(PluginCall call) {
        // Check permissions
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED ||
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("camera", call, "recordingPermissionCallback");
            return;
        }

        try {
            Log.d(TAG, "Starting back camera recording only...");

            // Start background thread
            startBackgroundThread();

            // Initialize camera manager
            cameraManager = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);

            // Get back camera ID only
            String backCameraId = null;

            for (String cameraId : cameraManager.getCameraIdList()) {
                CameraCharacteristics characteristics = cameraManager.getCameraCharacteristics(cameraId);
                Integer facing = characteristics.get(CameraCharacteristics.LENS_FACING);

                if (facing != null && facing == CameraCharacteristics.LENS_FACING_BACK) {
                    backCameraId = cameraId;
                    break;
                }
            }

            if (backCameraId == null) {
                call.reject("Back camera not available");
                return;
            }

            // Create output file
            File outputDir = getContext().getExternalFilesDir(null);
            long timestamp = System.currentTimeMillis();
            backVideoFile = new File(outputDir, "back_" + timestamp + ".mp4");

            // Open back camera
            final String finalBackId = backCameraId;

            cameraManager.openCamera(finalBackId, new CameraDevice.StateCallback() {
                @Override
                public void onOpened(CameraDevice camera) {
                    backCamera = camera;
                    Log.d(TAG, "Back camera opened");
                    startRecordingBackCamera(call);
                }

                @Override
                public void onDisconnected(CameraDevice camera) {
                    backCamera = null;
                }

                @Override
                public void onError(CameraDevice camera, int error) {
                    Log.e(TAG, "Back camera error: " + error);
                    backCamera = null;
                    call.reject("Failed to open back camera: error " + error);
                }
            }, backgroundHandler);

        } catch (Exception e) {
            Log.e(TAG, "Error starting back camera recording", e);
            call.reject("Failed to start recording: " + e.getMessage());
        }
    }

    private void startRecordingBackCamera(PluginCall call) {
        if (isRecording) return;

        try {
            isRecording = true;

            // Setup back camera recording with audio
            if (backCamera != null) {
                setupMediaRecorder(backRecorder = new MediaRecorder(), backVideoFile, true);
                startCameraSession(backCamera, backRecorder, new CameraCaptureSession.StateCallback() {
                    @Override
                    public void onConfigured(CameraCaptureSession session) {
                        backSession = session;
                        Log.d(TAG, "Back camera session configured");
                    }

                    @Override
                    public void onConfigureFailed(CameraCaptureSession session) {
                        Log.e(TAG, "Back camera session failed");
                    }
                });
            }

            // Return success with file path
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("frontVideoPath", null);
            ret.put("backVideoPath", backVideoFile != null ? backVideoFile.getAbsolutePath() : null);
            call.resolve(ret);

        } catch (Exception e) {
            Log.e(TAG, "Error in startRecordingBackCamera", e);
            isRecording = false;
            call.reject("Failed to configure recording: " + e.getMessage());
        }
    }

    private void setupMediaRecorder(MediaRecorder recorder, File outputFile, boolean includeAudio) throws IOException {
        if (includeAudio) {
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
        }
        recorder.setVideoSource(MediaRecorder.VideoSource.SURFACE);
        recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
        recorder.setOutputFile(outputFile.getAbsolutePath());
        recorder.setVideoEncodingBitRate(10000000);
        recorder.setVideoFrameRate(30);
        recorder.setVideoSize(1280, 720);
        recorder.setVideoEncoder(MediaRecorder.VideoEncoder.H264);
        if (includeAudio) {
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
        }
        recorder.prepare();
    }

    private void startCameraSession(CameraDevice camera, MediaRecorder recorder, CameraCaptureSession.StateCallback callback) throws CameraAccessException {
        Surface recorderSurface = recorder.getSurface();

        CaptureRequest.Builder requestBuilder = camera.createCaptureRequest(CameraDevice.TEMPLATE_RECORD);
        requestBuilder.addTarget(recorderSurface);

        camera.createCaptureSession(Arrays.asList(recorderSurface), callback, backgroundHandler);

        recorder.start();
    }

    @PluginMethod
    public void stopDualRecording(PluginCall call) {
        try {
            Log.d(TAG, "Stopping back camera recording...");

            isRecording = false;

            // Stop back camera
            if (backRecorder != null) {
                try {
                    backRecorder.stop();
                    backRecorder.release();
                    backRecorder = null;
                } catch (Exception e) {
                    Log.e(TAG, "Error stopping back recorder", e);
                }
            }

            if (backSession != null) {
                backSession.close();
                backSession = null;
            }

            if (backCamera != null) {
                backCamera.close();
                backCamera = null;
            }

            stopBackgroundThread();

            // Return file path
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("frontVideoPath", null);
            ret.put("backVideoPath", backVideoFile != null ? backVideoFile.getAbsolutePath() : null);
            call.resolve(ret);

            Log.d(TAG, "Back camera recording stopped successfully");

        } catch (Exception e) {
            Log.e(TAG, "Error stopping back camera recording", e);
            call.reject("Failed to stop recording: " + e.getMessage());
        }
    }

    private void startBackgroundThread() {
        backgroundThread = new HandlerThread("CameraBackground");
        backgroundThread.start();
        backgroundHandler = new Handler(backgroundThread.getLooper());
    }

    private void stopBackgroundThread() {
        if (backgroundThread != null) {
            backgroundThread.quitSafely();
            try {
                backgroundThread.join();
                backgroundThread = null;
                backgroundHandler = null;
            } catch (InterruptedException e) {
                Log.e(TAG, "Error stopping background thread", e);
            }
        }
    }

    @Override
    protected void handleOnDestroy() {
        stopDualRecording(null);
    }
}
