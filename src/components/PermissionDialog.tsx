import React, { useEffect, useState } from 'react';
import { ShieldCheck, MapPin, Camera, Mic, MessageSquare, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/usePermissions';
import { Capacitor } from '@capacitor/core';

export function PermissionDialog() {
  const { permissionStatus, isRequesting, requestAllPermissions } = usePermissions();
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Only show on native platforms
    if (Capacitor.isNativePlatform()) {
      // Show dialog after a short delay
      setTimeout(() => {
        setShow(true);
      }, 1000);
    }
  }, []);

  useEffect(() => {
    // Auto-hide when all permissions granted
    if (permissionStatus.allGranted) {
      setTimeout(() => {
        setShow(false);
      }, 2000);
    }
  }, [permissionStatus.allGranted]);

  if (!show || !Capacitor.isNativePlatform()) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="glass max-w-md w-full p-6 rounded-3xl space-y-6">
        {/* Header */}
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/20 flex items-center justify-center">
            <ShieldCheck className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-2xl font-display font-bold text-foreground mb-2">
            Permissions Required
          </h2>
          <p className="text-sm text-muted-foreground">
            For your safety, this app needs access to the following features
          </p>
        </div>

        {/* Permission List */}
        <div className="space-y-3">
          <PermissionItem
            icon={<MapPin className="w-5 h-5" />}
            title="Location"
            description="Share your location with emergency contacts"
            granted={permissionStatus.location}
          />
          <PermissionItem
            icon={<Camera className="w-5 h-5" />}
            title="Camera"
            description="Record evidence during emergencies"
            granted={permissionStatus.camera}
          />
          <PermissionItem
            icon={<Mic className="w-5 h-5" />}
            title="Microphone"
            description="Voice commands and audio recording"
            granted={permissionStatus.microphone}
          />
          <PermissionItem
            icon={<MessageSquare className="w-5 h-5" />}
            title="SMS"
            description="Send automatic emergency alerts"
            granted={permissionStatus.sms}
          />
        </div>

        {/* Warning */}
        {!permissionStatus.allGranted && (
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-warning/10 border border-warning/20">
            <AlertCircle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
            <p className="text-sm text-warning">
              All permissions are required for the app to function properly in emergencies.
            </p>
          </div>
        )}

        {/* Action Button */}
        <Button
          onClick={requestAllPermissions}
          disabled={isRequesting || permissionStatus.allGranted}
          className="w-full"
          size="lg"
        >
          {isRequesting
            ? 'Requesting Permissions...'
            : permissionStatus.allGranted
            ? '✓ All Permissions Granted'
            : 'Grant Permissions'}
        </Button>

        {permissionStatus.allGranted && (
          <p className="text-center text-sm text-safe">
            You're all set! The app is ready to protect you.
          </p>
        )}
      </div>
    </div>
  );
}

interface PermissionItemProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  granted: boolean;
}

function PermissionItem({ icon, title, description, granted }: PermissionItemProps) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
      <div className={`p-2 rounded-lg ${granted ? 'bg-safe/20' : 'bg-muted'}`}>
        <div className={granted ? 'text-safe' : 'text-muted-foreground'}>
          {icon}
        </div>
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <p className="font-medium text-foreground">{title}</p>
          {granted && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-safe/20 text-safe">
              ✓
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
