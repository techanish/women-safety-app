import { useState } from 'react';
import { toast } from '@/lib/toast';
import { Location, EmergencyContact } from '@/types/safety';
import { sms, isNative } from '@/lib/capacitor';

export function useSMS() {
  const [isSending, setIsSending] = useState(false);

  const sendEmergencySMS = async (
    contacts: EmergencyContact[],
    currentLocation: Location | null,
    liveLocationUrl?: string
  ) => {
    if (contacts.length === 0) {
      toast.error('No emergency contacts configured');
      return false;
    }

    setIsSending(true);

    try {
      const phoneNumbers = contacts.map(c => c.phone);
      const mapsUrl = currentLocation
        ? `https://maps.google.com/?q=${currentLocation.latitude},${currentLocation.longitude}`
        : 'Location unavailable';

      const message = `🆘 EMERGENCY ALERT!\n\nI need help immediately. This is an automated SOS alert from SafeHer app.\n\n📍 Location: ${mapsUrl}`;

      // Use native SMS on Android/iOS
      try {
        await sms.sendToMultiple(phoneNumbers, message);

        if (isNative()) {
          toast.success('SMS app opened with emergency message');
        } else {
          toast.success('SMS composer opened');
        }
        return true;
      } catch (error) {
        console.error('SMS error:', error);
        toast.error('Failed to open SMS app. Please check permissions.');
        return false;
      }
    } catch (error) {
      console.error('SMS error:', error);
      toast.error('Failed to send emergency SMS');
      return false;
    } finally {
      setIsSending(false);
    }
  };

  const sendLocationUpdate = async (
    contacts: EmergencyContact[],
    currentLocation: Location | null,
    liveLocationUrl?: string
  ) => {
    if (contacts.length === 0 || !currentLocation) {
      return false;
    }

    try {
      const phoneNumbers = contacts.map(c => c.phone);
      const mapsUrl = `https://maps.google.com/?q=${currentLocation.latitude},${currentLocation.longitude}`;
      const message = `📍 Location Update from SafeHer:\n\nI'm sharing my current location with you for safety.\n\nView location: ${mapsUrl}`;

      // Use native SMS
      try {
        await sms.sendToMultiple(phoneNumbers, message);

        if (isNative()) {
          toast.success('SMS app opened with location');
        } else {
          toast.success('SMS composer opened');
        }
        return true;
      } catch (error) {
        console.error('SMS error:', error);
        toast.error('Failed to share location via SMS');
        return false;
      }
    } catch (error) {
      console.error('Location SMS error:', error);
      toast.error('Failed to share location');
      return false;
    }
  };

  return {
    sendEmergencySMS,
    sendLocationUpdate,
    isSending,
  };
}

