package com.safeher.app;

import android.Manifest;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.telephony.SmsManager;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONException;

@CapacitorPlugin(
    name = "SMSSender",
    permissions = {
        @Permission(strings = { Manifest.permission.SEND_SMS }, alias = "sms")
    }
)
public class SMSPlugin extends Plugin {

    @PluginMethod
    public void send(PluginCall call) {
        String phoneNumber = call.getString("phone");
        String message = call.getString("message");

        if (phoneNumber == null || message == null) {
            call.reject("Phone number and message are required");
            return;
        }

        // Check if we have permission
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            // Request permission
            requestPermissionForAlias("sms", call, "sendPermissionCallback");
            return;
        }

        // Send SMS
        sendSMSNow(call, phoneNumber, message);
    }

    @PluginMethod
    public void sendToMultiple(PluginCall call) {
        JSArray phoneNumbers = call.getArray("phones");
        String message = call.getString("message");

        if (phoneNumbers == null || message == null) {
            call.reject("Phone numbers and message are required");
            return;
        }

        // Check if we have permission
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED){
            // Request permission
            requestPermissionForAlias("sms", call, "sendMultiplePermissionCallback");
            return;
        }

        // Send SMS
        sendMultipleSMSNow(call, phoneNumbers, message);
    }

    @PermissionCallback
    private void sendPermissionCallback(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            call.reject("SMS permission denied");
            return;
        }

        String phoneNumber = call.getString("phone");
        String message = call.getString("message");
        sendSMSNow(call, phoneNumber, message);
    }

    @PermissionCallback
    private void sendMultiplePermissionCallback(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            call.reject("SMS permission denied");
            return;
        }

        JSArray phoneNumbers = call.getArray("phones");
        String message = call.getString("message");
        sendMultipleSMSNow(call, phoneNumbers, message);
    }

    private void sendSMSNow(PluginCall call, String phoneNumber, String message) {
        try {
            SmsManager smsManager = SmsManager.getDefault();

            // If message is too long, divide it into multiple parts
            if (message.length() > 160) {
                java.util.ArrayList<String> parts = smsManager.divideMessage(message);
                smsManager.sendMultipartTextMessage(phoneNumber, null, parts, null, null);
            } else {
                smsManager.sendTextMessage(phoneNumber, null, message, null, null);
            }

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "SMS sent successfully");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to send SMS: " + e.getMessage());
        }
    }

    private void sendMultipleSMSNow(PluginCall call, JSArray phoneNumbers, String message) {
        try {
            SmsManager smsManager = SmsManager.getDefault();
            int successCount = 0;
            int failCount = 0;

            for (int i = 0; i < phoneNumbers.length(); i++) {
                try {
                    String phoneNumber = phoneNumbers.getString(i);

                    // If message is too long, divide it into multiple parts
                    if (message.length() > 160) {
                        java.util.ArrayList<String> parts = smsManager.divideMessage(message);
                        smsManager.sendMultipartTextMessage(phoneNumber, null, parts, null, null);
                    } else {
                        smsManager.sendTextMessage(phoneNumber, null, message, null, null);
                    }

                    successCount++;
                } catch (Exception e) {
                    failCount++;
                }
            }

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("sent", successCount);
            ret.put("failed", failCount);
            ret.put("message", "SMS sent to " + successCount + " contacts");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to send SMS: " + e.getMessage());
        }
    }
}
