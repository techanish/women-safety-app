import React, { useState, useEffect, useCallback } from 'react';
import { Bell, UserCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SOSButton } from '@/components/SOSButton';
import { QuickActions } from '@/components/QuickActions';
import { AdvancedOpenStreetMap } from '@/components/AdvancedOpenStreetMap';
import { OfflineMapDialog } from '@/components/OfflineMapDialog';
import { RouteTrackingDialog } from '@/components/RouteTrackingDialog';
import { NearbyPlacesDialog } from '@/components/NearbyPlacesDialog';
import { MapSearchDialog } from '@/components/MapSearchDialog';
import { AddPinDialog } from '@/components/AddPinDialog';
import { NotificationPanel } from '@/components/NotificationPanel';
import { useCustomPins } from '@/hooks/useCustomPins';
import { SafeModeToggle } from '@/components/SafeModeToggle';
import { BottomNav } from '@/components/BottomNav';
import { FakeCallScreen } from '@/components/FakeCallScreen';
import { CheckInTimer } from '@/components/CheckInTimer';
import { EmergencyContacts } from '@/components/EmergencyContacts';
import { SettingsPanel } from '@/components/SettingsPanel';
import { AlertHistory } from '@/components/AlertHistory';
import { LocationPanel } from '@/components/LocationPanel';
import { SOSActiveOverlay } from '@/components/SOSActiveOverlay';
import { FakeCallSetup } from '@/components/FakeCallSetup';
import { SafeRoutePanel } from '@/components/SafeRoutePanel';
import { SafetyProvider, useSafety } from '@/contexts/SafetyContext';
import { useNotifications } from '@/contexts/NotificationContext';
import { useAppAuth } from '@/contexts/AuthContext';
import { AuthFlow } from '@/components/auth/AuthFlow';
import { useVoiceDetection } from '@/hooks/useVoiceDetection';
import { useShakeDetection } from '@/hooks/useShakeDetection';
import { useBackgroundVoiceDetection } from '@/hooks/useBackgroundVoiceDetection';
import { toast } from '@/lib/toast';
import SafeHerLogo from '@/assets/SafeHer.png';

function Dashboard() {
  const {
    isSafeMode,
    emergencyContacts,
    shareLocation,
    isSendingSMS,
    voiceDetectionEnabled,
    settings,
    triggerSOS,
    isInSafeZone,
    currentSafeZone,
    currentLocation
  } = useSafety();

  const { unreadCount } = useNotifications();
  const { isAuthenticated } = useAppAuth();

  const customPins = useCustomPins();
  const [activeTab, setActiveTab] = useState('home');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAuthFlow, setShowAuthFlow] = useState(false);
  const [showFakeCallSetup, setShowFakeCallSetup] = useState(false);
  const [showFakeCall, setShowFakeCall] = useState(false);
  const [fakeCallAnswered, setFakeCallAnswered] = useState(false);
  const [fakeCallConfig, setFakeCallConfig] = useState<{
    name: string;
    number: string;
    persona: 'father' | 'mother' | 'friend' | 'brother';
  }>({
    name: 'Papa',
    number: '+91 98765 43210',
    persona: 'father'
  });
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [showContacts, setShowContacts] = useState(false);
  const [showSafeRoute, setShowSafeRoute] = useState(false);
  const [isOfflineMapOpen, setIsOfflineMapOpen] = useState(false);
  const [isRouteTrackingOpen, setIsRouteTrackingOpen] = useState(false);
  const [isNearbyPlacesOpen, setIsNearbyPlacesOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAddPinOpen, setIsAddPinOpen] = useState(false);
  const [isAddingPin, setIsAddingPin] = useState(false);
  const [pendingPinLocation, setPendingPinLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [searchLocation, setSearchLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationAddress, setLocationAddress] = useState<string>('');

  // Reverse geocode current location to get address
  useEffect(() => {
    const getAddress = async () => {
      if (!currentLocation) {
        setLocationAddress('');
        return;
      }

      // Only fetch address if we have reasonable GPS accuracy (less than 100 meters)
      // This prevents showing wrong location while GPS is still getting an accurate fix
      if (currentLocation.accuracy && currentLocation.accuracy > 100) {
        setLocationAddress('Getting accurate location...');
        return;
      }

      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?lat=${currentLocation.latitude}&lon=${currentLocation.longitude}&format=json&addressdetails=1`
        );
        const data = await response.json();

        if (data.address) {
          // Build a readable address from the components
          const parts = [];
          if (data.address.road) parts.push(data.address.road);
          if (data.address.suburb) parts.push(data.address.suburb);
          if (data.address.city || data.address.town || data.address.village) {
            parts.push(data.address.city || data.address.town || data.address.village);
          }
          if (data.address.state) parts.push(data.address.state);

          setLocationAddress(parts.join(', ') || data.display_name);
        } else {
          setLocationAddress(data.display_name || 'Unknown location');
        }
      } catch (error) {
        console.error('Error fetching address:', error);
        setLocationAddress('');
      }
    };

    getAddress();
  }, [currentLocation]);

  // Voice detection for SOS trigger words
  const handleKeywordDetected = useCallback((keyword: string) => {
    toast.error(`SOS keyword detected: "${keyword}"`);
    triggerSOS('voice');
  }, [triggerSOS]);

  useVoiceDetection({
    keywords: settings.voiceKeywords,
    onKeywordDetected: handleKeywordDetected,
    enabled: voiceDetectionEnabled && !isSafeMode,
  });

  // Shake detection for SOS trigger
  const handleShakeDetected = useCallback(() => {
    toast.error('Shake detected - triggering SOS!');
    triggerSOS('shake');
  }, [triggerSOS]);

  useShakeDetection({
    threshold: 25, // Increased from 15 to 25 for medium intensity (higher = less sensitive)
    timeout: 2000, // 2 seconds between shake detections
    onShake: handleShakeDetected,
    enabled: settings.shakeDetectionEnabled && !isSafeMode && !showFakeCall, // Disable during fake call
  });

  // Background voice detection (motion-triggered)
  const { isServiceRunning } = useBackgroundVoiceDetection();

  // Check for pending SOS triggers from background service on app startup
  useEffect(() => {
    const checkPendingTrigger = async () => {
      try {
        const BackgroundVoiceDetection = (await import('@/lib/background-voice-detection')).default;
        const result = await BackgroundVoiceDetection.checkPendingTrigger();

        if (result.hasPending && result.keyword) {
          console.log('Pending SOS trigger detected:', result.keyword);
          toast.error(`Emergency detected while app was closed: "${result.keyword}"`);
          // Trigger SOS immediately
          triggerSOS('voice');
        }
      } catch (error) {
        console.error('Error checking pending trigger:', error);
      }
    };

    checkPendingTrigger();
  }, [triggerSOS]);

  const handleFakeCallSetup = () => {
    setShowFakeCallSetup(true);
  };

  const handleStartFakeCall = (config: { name: string; number: string; persona: 'father' | 'mother' | 'friend' | 'brother' }) => {
    setFakeCallConfig(config);
    setShowFakeCallSetup(false);
    setFakeCallAnswered(false);
    setShowFakeCall(true);
  };

  const handleShareLocation = async () => {
    await shareLocation();
  };

  const handleSafeRoute = () => {
    setShowSafeRoute(true);
  };

  const handleOpenAddPin = () => {
    setIsAddingPin(true);
    setIsAddPinOpen(true);
  };

  const handlePinLocationSelected = (lat: number, lng: number) => {
    setPendingPinLocation({ lat, lng });
  };

  const handleAddPin = (title: string, category: any) => {
    if (pendingPinLocation) {
      customPins.addPin(pendingPinLocation.lat, pendingPinLocation.lng, title, undefined, category);
      toast.success('Pin added');
      setPendingPinLocation(null);
      setIsAddingPin(false);
    }
  };

  const handleSearchLocationSelected = (lat: number, lng: number, label: string) => {
    setSearchLocation({ lat, lng });
    toast.success(`Location found: ${label}`);
  };

  const handleNearby = () => {
    // Open Google Maps search for nearby police stations, hospitals
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((position) => {
        const { latitude, longitude } = position.coords;
        window.open(`https://www.google.com/maps/search/police+station+OR+hospital/@${latitude},${longitude},14z`, '_blank');
      });
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'location':
        return <LocationPanel />;
      case 'history':
        return <AlertHistory />;
      case 'settings':
        return <SettingsPanel />;
      default:
        return (
          <div className="min-h-screen bg-background px-8 py-6 pb-28 space-y-8">
            {/* Header */}
            <header className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-4">
                <img
                  src={SafeHerLogo}
                  alt="SafeHer Logo"
                  className="h-12 w-12 sm:h-14 sm:w-14 object-contain"
                />
                <div>
                  <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground leading-tight">
                    SafeHer
                  </h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    {isSafeMode
                      ? 'Protected mode active'
                      : isInSafeZone
                      ? `In safe zone: ${currentSafeZone?.name}`
                      : locationAddress || 'Your safety companion'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {voiceDetectionEnabled && !isSafeMode && (
                  <span className="text-xs px-3 py-2 rounded-full bg-accent/20 text-accent border-2 border-accent/40 font-bold shadow-lg">
                    🎤 Listening
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="hover:bg-card/80 border-2 border-primary/40 shadow-md"
                  onClick={() => isAuthenticated ? setActiveTab('settings') : setShowAuthFlow(true)}
                  title={isAuthenticated ? "View Profile" : "Sign In"}
                >
                  <UserCircle className={isAuthenticated ? "w-5 h-5 text-safe" : "w-5 h-5 text-primary"} />
                </Button>
                <Button variant="ghost" size="icon" className="relative hover:bg-card/80 border-2 border-border/40 shadow-md" onClick={() => setShowNotifications(true)}>
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] text-destructive-foreground font-bold border-2 border-background shadow-lg">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Button>
              </div>
            </header>

            {/* Safe Mode Toggle */}
            <SafeModeToggle />

            {/* SOS Button Section */}
            <div className="flex flex-col items-center justify-center py-10">
              <SOSButton size="large" />
              <p className="mt-6 text-base text-muted-foreground text-center font-medium">
                Tap to instantly trigger emergency alert
              </p>
            </div>

            {/* Location Map */}
            <div>
              <h3 className="text-base font-bold text-foreground mb-4 uppercase tracking-wide">
                Live Location
              </h3>
              <AdvancedOpenStreetMap 
                onOpenDownloadUI={() => setIsOfflineMapOpen(true)}
                onOpenRoutes={() => setIsRouteTrackingOpen(true)}
                onOpenNearbyPlaces={() => setIsNearbyPlacesOpen(true)}
                onOpenSearch={() => setIsSearchOpen(true)}
                onOpenAddPin={handleOpenAddPin}
                showNearbyPlaces={isNearbyPlacesOpen}
                isAddingPin={isAddingPin}
                onPinLocationSelected={handlePinLocationSelected}
                searchLocation={searchLocation}
              />
            </div>

            {/* Quick Actions */}
            <div>
              <h3 className="text-base font-bold text-foreground mb-4 uppercase tracking-wide">
                Quick Actions
              </h3>
              <QuickActions
                onFakeCall={handleFakeCallSetup}
                onShareLocation={handleShareLocation}
                onSafeRoute={handleSafeRoute}
                onCheckIn={() => setShowCheckIn(true)}
                onContacts={() => setShowContacts(true)}
                onNearby={handleNearby}
              />
            </div>

            {/* Emergency contacts reminder */}
            {emergencyContacts.length === 0 && (
              <div className="p-6 rounded-3xl bg-gradient-to-br from-primary/15 to-primary/5 border-2 border-primary/40 shadow-2xl">
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-primary/20 border-2 border-primary/30 shadow-md">
                    <span className="text-3xl">⚠️</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-base text-primary font-bold mb-2">
                      Add emergency contacts for SOS alerts
                    </p>
                    <p className="text-sm text-primary/90 mb-4 leading-relaxed">
                      Your contacts will be notified instantly when you trigger an emergency
                    </p>
                    <Button
                      variant="ghost"
                      size="default"
                      className="text-primary hover:bg-primary/20 border-2 border-primary/40 font-bold shadow-md hover:shadow-lg transition-all"
                      onClick={() => setShowContacts(true)}
                    >
                      Add contacts →
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
    }
  };

  return (
    <>
      {renderContent()}

      {/* Bottom Navigation */}
      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Overlays */}
      <SOSActiveOverlay />

      {/* Fake Call Setup */}
      {showFakeCallSetup && (
        <FakeCallSetup
          onClose={() => setShowFakeCallSetup(false)}
          onStartCall={handleStartFakeCall}
        />
      )}

      {/* Fake Call Screen */}
      {showFakeCall && (
        <FakeCallScreen
          callerName={fakeCallConfig.name}
          callerNumber={fakeCallConfig.number}
          persona={fakeCallConfig.persona}
          isAnswered={fakeCallAnswered}
          onAnswer={() => setFakeCallAnswered(true)}
          onDecline={() => setShowFakeCall(false)}
          onClose={() => setShowFakeCall(false)}
        />
      )}

      {/* Check-In Timer */}
      {showCheckIn && (
        <CheckInTimer onClose={() => setShowCheckIn(false)} />
      )}

      {/* Emergency Contacts */}
      {showContacts && (
        <EmergencyContacts onClose={() => setShowContacts(false)} />
      )}

      {/* Safe Route Panel */}
      {showSafeRoute && (
        <SafeRoutePanel onClose={() => setShowSafeRoute(false)} />
      )}

      {/* Map Dialogs */}
      <OfflineMapDialog open={isOfflineMapOpen} onOpenChange={setIsOfflineMapOpen} />
      <RouteTrackingDialog open={isRouteTrackingOpen} onOpenChange={setIsRouteTrackingOpen} />
      <NearbyPlacesDialog open={isNearbyPlacesOpen} onOpenChange={setIsNearbyPlacesOpen} />
      <MapSearchDialog 
        open={isSearchOpen} 
        onOpenChange={setIsSearchOpen}
        onLocationSelected={handleSearchLocationSelected}
      />
      <AddPinDialog
        open={isAddPinOpen}
        onOpenChange={(open) => {
          setIsAddPinOpen(open);
          if (!open) {
            setIsAddingPin(false);
            setPendingPinLocation(null);
          }
        }}
        pendingLocation={pendingPinLocation}
        onAddPin={handleAddPin}
      />

      {/* Notification Panel */}
      <NotificationPanel open={showNotifications} onOpenChange={setShowNotifications} />

      {/* Auth Flow Dialog */}
      <AuthFlow
        open={showAuthFlow}
        onOpenChange={setShowAuthFlow}
        onSuccess={() => {
          setShowAuthFlow(false);
          toast.success('Successfully signed in!');
        }}
      />
    </>
  );
}

const Index = () => {
  return (
    <SafetyProvider>
      <Dashboard />
    </SafetyProvider>
  );
};

export default Index;
