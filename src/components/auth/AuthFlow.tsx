import React, { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PhoneNumberStep } from './PhoneNumberStep';
import { OTPVerificationStep } from './OTPVerificationStep';
import { ProfileSetupStep } from './ProfileSetupStep';
import { useAppAuth } from '@/contexts/AuthContext';
import { toast } from '@/lib/toast';

type AuthStep = 'phone' | 'otp' | 'profile';

interface ProfileFormData {
  name: string;
  fatherName: string;
  motherName: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  bloodGroup?: string;
  address: string;
  aadharNumber?: string;
  profilePhoto?: string;
}

interface AuthFlowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function AuthFlow({ open, onOpenChange, onSuccess }: AuthFlowProps) {
  const [currentStep, setCurrentStep] = useState<AuthStep>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [clerkUserId, setClerkUserId] = useState('');
  const [sessionToken, setSessionToken] = useState('');
  const [existingProfile, setExistingProfile] = useState<Partial<ProfileFormData> | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const isProcessingRef = useRef(false);

  const { loginWithSupabase, updateProfile, userProfile } = useAppAuth();

  // Reset state when dialog closes
  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      // Reset all state
      setCurrentStep('phone');
      setPhoneNumber('');
      setSessionId('');
      setClerkUserId('');
      setSessionToken('');
      setIsProcessing(false);
      isProcessingRef.current = false;
    }
    onOpenChange(newOpen);
  };

  // Step 1: Phone number submitted, OTP sent
  const handlePhoneSuccess = (phone: string, sid: string) => {
    setPhoneNumber(phone);
    setSessionId(sid);
    setCurrentStep('otp');
  };

  // Step 2: OTP verified successfully
  const handleOTPSuccess = async (userId: string, token: string) => {
    // Prevent multiple executions
    if (isProcessingRef.current) {
      console.log('Already processing, skipping duplicate call');
      return;
    }

    isProcessingRef.current = true;
    setIsProcessing(true);

    try {
      console.log('Step 1: Setting user credentials');
      setClerkUserId(userId);
      setSessionToken(token);

      console.log('Step 2: Logging in with Supabase - START');
      // Add timeout wrapper to prevent hanging
      const loginPromise = loginWithSupabase(phoneNumber, userId, token);
      const loginTimeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Login timeout')), 10000)
      );
      await Promise.race([loginPromise, loginTimeout]);
      console.log('Step 2: Logging in with Supabase - COMPLETE');

      // Wait a brief moment for userProfile state to update
      await new Promise(resolve => setTimeout(resolve, 100));

      console.log('Step 3: Checking profile status');
      // Check if profile exists (userProfile is loaded from Supabase during login)
      if (!userProfile?.name || userProfile.name === '') {
        // First-time user -> show profile setup
        console.log('First-time user detected, showing profile setup');
        setExistingProfile(null);
      } else {
        // Returning user -> show profile editor with existing data
        console.log('Returning user detected, pre-filling profile');
        setExistingProfile({
          name: userProfile.name,
          fatherName: userProfile.fatherName,
          motherName: userProfile.motherName,
          age: userProfile.age,
          gender: userProfile.gender,
          bloodGroup: userProfile.bloodGroup,
          address: userProfile.address,
          aadharNumber: userProfile.aadharNumber,
          profilePhoto: userProfile.profilePhoto,
        });
      }

      console.log('Step 4: Moving to profile step');
      setCurrentStep('profile');
      setIsProcessing(false);
      isProcessingRef.current = false;
    } catch (error: any) {
      console.error('Error during OTP success handler:', error);
      if (error.message === 'Login timeout') {
        toast.error('Login process timed out. Please try again.');
      } else {
        toast.error('Login failed. Please try again.');
      }
      setIsProcessing(false);
      isProcessingRef.current = false;
      // Reset to phone step on error so user can retry
      setCurrentStep('phone');
      setPhoneNumber('');
      setSessionId('');
    }
  };

  // Step 3: Profile setup completed
  const handleProfileComplete = async (profile: ProfileFormData) => {
    try {
      // Update profile with all fields
      await updateProfile({
        name: profile.name,
        fatherName: profile.fatherName,
        motherName: profile.motherName,
        age: profile.age,
        gender: profile.gender,
        bloodGroup: profile.bloodGroup,
        address: profile.address,
        aadharNumber: profile.aadharNumber || '',
        profilePhoto: profile.profilePhoto,
        phone: phoneNumber,
      });

      toast.success(`Welcome, ${profile.name}!`);
      handleOpenChange(false);
      if (onSuccess) onSuccess();
    } catch (error) {
      console.error('Error saving profile:', error);
      toast.error('Failed to save profile. Please try again.');
    }
  };

  // Skip profile setup (optional)
  const handleProfileSkip = () => {
    toast.info('You can complete your profile later in Settings');
    handleOpenChange(false);
    if (onSuccess) onSuccess();
  };

  // Go back to phone number step
  const handleBackToPhone = () => {
    setCurrentStep('phone');
    setSessionId('');
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto p-6">
        <DialogHeader className="sr-only">
          <DialogTitle>
            {currentStep === 'phone' && 'Sign In with Phone Number'}
            {currentStep === 'otp' && 'Verify OTP Code'}
            {currentStep === 'profile' && 'Complete Your Profile'}
          </DialogTitle>
        </DialogHeader>

        {isProcessing && (
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-50 rounded-lg">
            <div className="text-center space-y-3">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto"></div>
              <p className="text-sm font-medium">Setting up your profile...</p>
            </div>
          </div>
        )}

        <div className="max-h-[80vh] overflow-y-auto pr-2">
          {currentStep === 'phone' && (
            <PhoneNumberStep
              onSuccess={handlePhoneSuccess}
            />
          )}

          {currentStep === 'otp' && (
            <OTPVerificationStep
              phoneNumber={phoneNumber}
              sessionId={sessionId}
              onSuccess={handleOTPSuccess}
              onBack={handleBackToPhone}
            />
          )}

          {currentStep === 'profile' && (
            <ProfileSetupStep
              phoneNumber={phoneNumber}
              onComplete={handleProfileComplete}
              onSkip={handleProfileSkip}
              initialData={existingProfile || undefined}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
