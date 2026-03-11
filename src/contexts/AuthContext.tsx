import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { saveUserProfile, getUserProfile } from '@/lib/offlineDB';
import { saveProfileToSupabase, loadProfileByPhone, getCurrentSession, signOut as supabaseSignOut } from '@/lib/supabase';
import { saveSession, getSession, clearSession, saveProfile, getProfile, clearAll } from '@/lib/sessionStorage';
import { toast } from '@/lib/toast';

export interface UserProfile {
  id: string;
  supabaseUserId?: string;
  name: string;
  fatherName: string;
  motherName: string;
  age: number;
  gender?: 'male' | 'female' | 'other';
  bloodGroup?: string;
  phone: string;
  email: string;
  aadharNumber: string;
  profilePhoto?: string;
  address: string;
  languagePreference: string;
  createdAt: number;
  updatedAt: number;
}

export interface CachedSession {
  userId: string;
  sessionToken: string;
  expiresAt: number;
  phoneNumber: string;
  cachedAt: number;
}

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  isOnline: boolean;
  userProfile: UserProfile | null;
  cachedSession: CachedSession | null;
  updateProfile: (profile: Partial<UserProfile>) => Promise<void>;
  refreshProfile: () => Promise<void>;
  loginWithSupabase: (phoneNumber: string, userId: string, sessionToken: string) => Promise<void>;
  loginOffline: (phoneNumber: string) => Promise<void>;
  logout: () => Promise<void>;
  isSessionValid: () => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [cachedSession, setCachedSession] = useState<CachedSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Load session from native storage or Supabase Auth on mount
  useEffect(() => {
    const loadAuthData = async () => {
      try {
        console.log('[AuthContext] Loading auth data...');

        // First, try to get session from native storage (Capacitor Preferences/localStorage)
        const storedSession = await getSession();

        if (storedSession) {
          console.log('[AuthContext] Found stored session in native storage');
          setCachedSession(storedSession);

          // Try to load profile from native storage
          const storedProfile = await getProfile();
          if (storedProfile) {
            setUserProfile(storedProfile);
            console.log('[AuthContext] Profile loaded from native storage');
          }

          // Optionally sync with Supabase in background if online
          if (navigator.onLine && storedSession.phoneNumber) {
            try {
              const supabaseSession = await getCurrentSession();
              if (supabaseSession && supabaseSession.user) {
                // Update stored session with fresh Supabase data
                const updatedSession = {
                  ...storedSession,
                  sessionToken: supabaseSession.access_token,
                  expiresAt: new Date(supabaseSession.expires_at || 0).getTime(),
                };
                await saveSession(updatedSession);
                setCachedSession(updatedSession);
                console.log('[AuthContext] Session refreshed from Supabase');
              }

              // Try to load profile from Supabase
              const profile = await loadProfileByPhone(storedSession.phoneNumber);
              if (profile) {
                setUserProfile(profile);
                await saveProfile(profile);
                console.log('[AuthContext] Profile synced from Supabase');
              }
            } catch (e) {
              console.warn('[AuthContext] Failed to sync with Supabase:', e);
            }
          }
        } else {
          // No stored session, try to get Supabase session
          const supabaseSession = await getCurrentSession();
          if (supabaseSession && supabaseSession.user) {
            console.log('[AuthContext] Found active Supabase session');
            const phoneNumber = supabaseSession.user.phone || '';

            // Create and save session
            const newSession = {
              userId: supabaseSession.user.id,
              sessionToken: supabaseSession.access_token,
              expiresAt: new Date(supabaseSession.expires_at || 0).getTime(),
              phoneNumber,
              cachedAt: Date.now(),
            };
            await saveSession(newSession);
            setCachedSession(newSession);

            // Try to load profile from Supabase
            if (phoneNumber) {
              try {
                const profile = await loadProfileByPhone(phoneNumber);
                if (profile) {
                  setUserProfile(profile);
                  await saveProfile(profile);
                  console.log('[AuthContext] Profile loaded and saved from Supabase');
                }
              } catch (e) {
                console.warn('[AuthContext] Failed to load profile:', e);
              }
            }
          } else {
            console.log('[AuthContext] No session found');
          }
        }
      } catch (e) {
        console.error('[AuthContext] Failed to load auth data:', e);
      } finally {
        setIsLoading(false);
      }
    };
    loadAuthData();
  }, []);

  const updateProfile = useCallback(async (updates: Partial<UserProfile>) => {
    console.log('[updateProfile] Starting profile update');
    const current = userProfile || {
      id: crypto.randomUUID(),
      name: '', fatherName: '', motherName: '', age: 0,
      phone: '', email: '', aadharNumber: '', address: '',
      languagePreference: 'English', createdAt: Date.now(), updatedAt: Date.now(),
    };
    const updated: UserProfile = { ...current, ...updates, updatedAt: Date.now() };

    // Set in memory immediately
    setUserProfile(updated);
    console.log('[updateProfile] Profile updated in memory');

    // Save to native storage (Capacitor Preferences/localStorage) - blocking for reliability
    try {
      await saveProfile(updated);
      console.log('[updateProfile] Profile saved to native storage');
    } catch (error) {
      console.error('[updateProfile] Failed to save to native storage:', error);
    }

    // Save to Supabase (non-blocking)
    Promise.race([
      saveProfileToSupabase(updated),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Supabase update timeout')), 5000))
    ]).then((success) => {
      if (success) {
        console.log('[updateProfile] Profile saved to Supabase successfully');
      } else {
        console.warn('[updateProfile] Failed to save profile to Supabase');
      }
    }).catch((error) => {
      console.warn('[updateProfile] Failed to save profile to Supabase:', error);
    });

    // Save to IndexedDB (non-blocking, for backward compatibility)
    Promise.race([
      saveUserProfile(updated),
      new Promise((_, reject) => setTimeout(() => reject(new Error('IndexedDB update timeout')), 10000))
    ]).then(() => {
      console.log('[updateProfile] Profile saved to IndexedDB successfully');
    }).catch((error) => {
      console.warn('[updateProfile] Failed to save profile to IndexedDB:', error);
    });

    toast.success('Profile updated');
  }, [userProfile]);

  const refreshProfile = useCallback(async () => {
    const profile = await getUserProfile();
    if (profile) setUserProfile(profile);
  }, []);

  const loginWithSupabase = useCallback(async (
    phoneNumber: string,
    userId: string,
    sessionToken: string
  ) => {
    try {
      console.log('[loginWithSupabase] Starting login process');

      // Calculate session expiration (7 days for Supabase)
      const expiresAt = Date.now() + (7 * 24 * 60 * 60 * 1000);

      // Cache session
      const session: CachedSession = {
        userId,
        sessionToken,
        expiresAt,
        phoneNumber,
        cachedAt: Date.now(),
      };

      // Set session in memory immediately
      setCachedSession(session);
      console.log('[loginWithSupabase] Session set in memory');

      // Save session to native storage (Capacitor Preferences/localStorage) - blocking for reliability
      try {
        await saveSession(session);
        console.log('[loginWithSupabase] Session saved to native storage');
      } catch (error) {
        console.error('[loginWithSupabase] Failed to save session:', error);
      }

      // Try to load existing profile from Supabase
      console.log('[loginWithSupabase] Loading profile from Supabase...');
      let existingProfile = null;

      try {
        existingProfile = await Promise.race([
          loadProfileByPhone(phoneNumber),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Supabase load timeout')), 5000))
        ]) as any;

        if (existingProfile) {
          console.log('[loginWithSupabase] Existing profile loaded');
        } else {
          console.log('[loginWithSupabase] No existing profile, will create new');
        }
      } catch (error: any) {
        console.warn('[loginWithSupabase] Failed to load profile:', error.message);
      }

      const profile = existingProfile || {
        id: crypto.randomUUID(),
        name: '', fatherName: '', motherName: '', age: 0,
        phone: phoneNumber, email: '', aadharNumber: '', address: '',
        languagePreference: 'English', createdAt: Date.now(), updatedAt: Date.now(),
      };

      const updated: UserProfile = {
        ...profile,
        supabaseUserId: userId,
        phone: phoneNumber,
        updatedAt: Date.now(),
      };

      // Set profile in memory immediately
      setUserProfile(updated);
      console.log('[loginWithSupabase] Profile set in memory');

      // Save to native storage (Capacitor Preferences/localStorage) - blocking for reliability
      try {
        await saveProfile(updated);
        console.log('[loginWithSupabase] Profile saved to native storage');
      } catch (error) {
        console.error('[loginWithSupabase] Failed to save profile to native storage:', error);
      }

      // Save to Supabase and IndexedDB (non-blocking, for backward compatibility)
      Promise.race([
        saveProfileToSupabase(updated),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Supabase save timeout')), 5000))
      ]).then((success) => {
        if (success) {
          console.log('[loginWithSupabase] Profile saved to Supabase');
        }
      }).catch((error) => {
        console.warn('[loginWithSupabase] Failed to save to Supabase:', error);
      });

      Promise.race([
        saveUserProfile(updated),
        new Promise((_, reject) => setTimeout(() => reject(new Error('IndexedDB save timeout')), 10000))
      ]).then(() => {
        console.log('[loginWithSupabase] Profile saved to IndexedDB');
      }).catch((error) => {
        console.warn('[loginWithSupabase] Failed to save to IndexedDB:', error);
      });

      console.log('[loginWithSupabase] Login complete');
    } catch (error) {
      console.error('Supabase login error:', error);
      toast.error('Failed to login');
      throw error;
    }
  }, []);

  const loginOffline = useCallback(async (phoneNumber: string) => {
    try {
      const profile = userProfile || {
        id: crypto.randomUUID(),
        name: '', fatherName: '', motherName: '', age: 0,
        phone: phoneNumber, email: '', aadharNumber: '', address: '',
        languagePreference: 'English', createdAt: Date.now(), updatedAt: Date.now(),
      };

      const updated: UserProfile = {
        ...profile,
        phone: phoneNumber,
        updatedAt: Date.now(),
      };

      await saveUserProfile(updated);
      setUserProfile(updated);
      toast.success('Logged in with cached session');
    } catch (error) {
      console.error('Offline login error:', error);
      toast.error('Failed to login offline');
      throw error;
    }
  }, [userProfile]);

  const logout = useCallback(async () => {
    try {
      console.log('[logout] Starting logout');

      // Clear in-memory state immediately
      setCachedSession(null);
      setUserProfile(null);
      console.log('[logout] Cleared in-memory state');

      // Clear native storage (Capacitor Preferences/localStorage) - blocking for reliability
      try {
        await clearAll();
        console.log('[logout] Cleared native storage');
      } catch (error) {
        console.error('[logout] Failed to clear native storage:', error);
      }

      // Sign out from Supabase (non-blocking)
      Promise.race([
        supabaseSignOut(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Signout timeout')), 3000))
      ]).then(() => {
        console.log('[logout] Signed out from Supabase');
      }).catch((error) => {
        console.warn('[logout] Failed to sign out from Supabase:', error);
      });

      toast.success('Logged out');
    } catch (error) {
      console.error('Logout error:', error);
      toast.error('Failed to logout');
    }
  }, []);

  const isSessionValid = useCallback(() => {
    if (!cachedSession) return false;
    return cachedSession.expiresAt > Date.now();
  }, [cachedSession]);

  return (
    <AuthContext.Provider value={{
      isAuthenticated: !!userProfile?.phone,
      isLoading,
      isOnline,
      userProfile,
      cachedSession,
      updateProfile,
      refreshProfile,
      loginWithSupabase,
      loginOffline,
      logout,
      isSessionValid,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAppAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAppAuth must be used within AuthProvider');
  return context;
}
