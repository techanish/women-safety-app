package com.safeher.app;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.util.Log;

/**
 * Manages motion sensor (accelerometer) for shake detection
 * Battery-efficient implementation using SENSOR_DELAY_NORMAL
 */
public class MotionSensorManager implements SensorEventListener {
    private static final String TAG = "MotionSensorManager";

    private SensorManager sensorManager;
    private Sensor accelerometer;
    private ShakeListener shakeListener;

    // Shake detection parameters
    private float shakeThreshold = 25.0f;
    private long debounceMs = 2000; // 2 seconds between detections
    private long lastShakeTime = 0;

    // Acceleration tracking
    private float lastX = 0;
    private float lastY = 0;
    private float lastZ = 0;
    private boolean isFirstReading = true;

    /**
     * Interface for shake detection callbacks
     */
    public interface ShakeListener {
        void onShakeDetected(float magnitude);
    }

    /**
     * Constructor
     * @param context Application context
     */
    public MotionSensorManager(Context context) {
        sensorManager = (SensorManager) context.getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        }
    }

    /**
     * Start monitoring for shake events
     * @param listener Callback for shake detection
     */
    public void startMonitoring(ShakeListener listener) {
        this.shakeListener = listener;

        if (accelerometer == null) {
            Log.e(TAG, "Accelerometer sensor not available");
            return;
        }

        // Use SENSOR_DELAY_NORMAL for battery efficiency (200ms updates)
        boolean registered = sensorManager.registerListener(
            this,
            accelerometer,
            SensorManager.SENSOR_DELAY_NORMAL
        );

        if (registered) {
            Log.d(TAG, "Motion sensor monitoring started with threshold: " + shakeThreshold);
        } else {
            Log.e(TAG, "Failed to register sensor listener");
        }
    }

    /**
     * Stop monitoring for shake events
     */
    public void stopMonitoring() {
        if (sensorManager != null) {
            sensorManager.unregisterListener(this);
            Log.d(TAG, "Motion sensor monitoring stopped");
        }
        shakeListener = null;
    }

    /**
     * Set shake detection threshold
     * @param threshold Acceleration magnitude threshold (default: 25.0)
     */
    public void setThreshold(float threshold) {
        this.shakeThreshold = threshold;
        Log.d(TAG, "Shake threshold updated to: " + threshold);
    }

    /**
     * Set debounce time between shake detections
     * @param debounceMs Milliseconds between detections (default: 2000)
     */
    public void setDebounceTime(long debounceMs) {
        this.debounceMs = debounceMs;
        Log.d(TAG, "Debounce time updated to: " + debounceMs + "ms");
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event.sensor.getType() != Sensor.TYPE_ACCELEROMETER) {
            return;
        }

        long currentTime = System.currentTimeMillis();

        // Check debounce - prevent rapid successive triggers
        if (currentTime - lastShakeTime < debounceMs) {
            return;
        }

        float x = event.values[0];
        float y = event.values[1];
        float z = event.values[2];

        // Skip first reading to initialize baseline
        if (isFirstReading) {
            lastX = x;
            lastY = y;
            lastZ = z;
            isFirstReading = false;
            return;
        }

        // Calculate change in acceleration (delta from last reading)
        float deltaX = Math.abs(x - lastX);
        float deltaY = Math.abs(y - lastY);
        float deltaZ = Math.abs(z - lastZ);

        // Calculate total acceleration magnitude
        float magnitude = deltaX + deltaY + deltaZ;

        // Check if shake threshold exceeded
        if (magnitude > shakeThreshold) {
            lastShakeTime = currentTime;
            Log.d(TAG, String.format("Shake detected! Magnitude: %.2f (threshold: %.2f)",
                magnitude, shakeThreshold));

            if (shakeListener != null) {
                shakeListener.onShakeDetected(magnitude);
            }
        }

        // Update last values for next comparison
        lastX = x;
        lastY = y;
        lastZ = z;
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // Not needed for this implementation
        Log.d(TAG, "Sensor accuracy changed: " + accuracy);
    }

    /**
     * Check if accelerometer sensor is available
     * @return true if sensor is available
     */
    public boolean isSensorAvailable() {
        return accelerometer != null;
    }

    /**
     * Reset the sensor state (clears last shake time, resets baseline)
     */
    public void reset() {
        lastShakeTime = 0;
        isFirstReading = true;
        Log.d(TAG, "Motion sensor state reset");
    }
}
