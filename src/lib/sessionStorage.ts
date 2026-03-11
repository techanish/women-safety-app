import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

/**
 * Cross-platform session storage
 * - Uses Capacitor Preferences on mobile (native storage)
 * - Uses localStorage on web
 */

const SESSION_KEY = 'safeher_session';
const PROFILE_KEY = 'safeher_profile';

export interface StoredSession {
  userId: string;
  sessionToken: string;
  expiresAt: number;
  phoneNumber: string;
  cachedAt: number;
}

export interface StoredProfile {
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

/**
 * Save session to native storage (Capacitor Preferences) or localStorage
 */
export async function saveSession(session: StoredSession): Promise<void> {
  try {
    const sessionData = JSON.stringify(session);

    if (Capacitor.isNativePlatform()) {
      // Use Capacitor Preferences on mobile (native storage)
      await Preferences.set({
        key: SESSION_KEY,
        value: sessionData,
      });
      console.log('[SessionStorage] Session saved to native preferences');
    } else {
      // Use localStorage on web
      localStorage.setItem(SESSION_KEY, sessionData);
      console.log('[SessionStorage] Session saved to localStorage');
    }
  } catch (error) {
    console.error('[SessionStorage] Failed to save session:', error);
    throw error;
  }
}

/**
 * Get session from native storage or localStorage
 */
export async function getSession(): Promise<StoredSession | null> {
  try {
    let sessionData: string | null = null;

    if (Capacitor.isNativePlatform()) {
      // Use Capacitor Preferences on mobile
      const result = await Preferences.get({ key: SESSION_KEY });
      sessionData = result.value;
      console.log('[SessionStorage] Retrieved session from native preferences');
    } else {
      // Use localStorage on web
      sessionData = localStorage.getItem(SESSION_KEY);
      console.log('[SessionStorage] Retrieved session from localStorage');
    }

    if (!sessionData) {
      console.log('[SessionStorage] No session found');
      return null;
    }

    const session = JSON.parse(sessionData) as StoredSession;

    // Check if session is expired
    if (session.expiresAt < Date.now()) {
      console.log('[SessionStorage] Session expired, clearing');
      await clearSession();
      return null;
    }

    return session;
  } catch (error) {
    console.error('[SessionStorage] Failed to get session:', error);
    return null;
  }
}

/**
 * Clear session from storage
 */
export async function clearSession(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Preferences.remove({ key: SESSION_KEY });
      console.log('[SessionStorage] Session cleared from native preferences');
    } else {
      localStorage.removeItem(SESSION_KEY);
      console.log('[SessionStorage] Session cleared from localStorage');
    }
  } catch (error) {
    console.error('[SessionStorage] Failed to clear session:', error);
  }
}

/**
 * Save user profile to native storage or localStorage
 */
export async function saveProfile(profile: StoredProfile): Promise<void> {
  try {
    const profileData = JSON.stringify(profile);

    if (Capacitor.isNativePlatform()) {
      await Preferences.set({
        key: PROFILE_KEY,
        value: profileData,
      });
      console.log('[SessionStorage] Profile saved to native preferences');
    } else {
      localStorage.setItem(PROFILE_KEY, profileData);
      console.log('[SessionStorage] Profile saved to localStorage');
    }
  } catch (error) {
    console.error('[SessionStorage] Failed to save profile:', error);
    throw error;
  }
}

/**
 * Get user profile from native storage or localStorage
 */
export async function getProfile(): Promise<StoredProfile | null> {
  try {
    let profileData: string | null = null;

    if (Capacitor.isNativePlatform()) {
      const result = await Preferences.get({ key: PROFILE_KEY });
      profileData = result.value;
      console.log('[SessionStorage] Retrieved profile from native preferences');
    } else {
      profileData = localStorage.getItem(PROFILE_KEY);
      console.log('[SessionStorage] Retrieved profile from localStorage');
    }

    if (!profileData) {
      console.log('[SessionStorage] No profile found');
      return null;
    }

    return JSON.parse(profileData) as StoredProfile;
  } catch (error) {
    console.error('[SessionStorage] Failed to get profile:', error);
    return null;
  }
}

/**
 * Clear user profile from storage
 */
export async function clearProfile(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Preferences.remove({ key: PROFILE_KEY });
      console.log('[SessionStorage] Profile cleared from native preferences');
    } else {
      localStorage.removeItem(PROFILE_KEY);
      console.log('[SessionStorage] Profile cleared from localStorage');
    }
  } catch (error) {
    console.error('[SessionStorage] Failed to clear profile:', error);
  }
}

/**
 * Clear all auth data (session + profile)
 */
export async function clearAll(): Promise<void> {
  await Promise.all([clearSession(), clearProfile()]);
  console.log('[SessionStorage] All auth data cleared');
}
