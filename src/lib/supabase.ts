import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Mock mode for testing (set to true to bypass real authentication)
const MOCK_AUTH_MODE = import.meta.env.VITE_MOCK_AUTH === 'true' || !supabaseUrl || !supabaseAnonKey;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase credentials not found. Using MOCK authentication mode.');
}

if (MOCK_AUTH_MODE) {
  console.log('🧪 MOCK AUTH MODE ENABLED - Any phone number and 6-digit OTP will work');
}

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false
      }
    })
  : null;

// Authentication functions
export async function signInWithPhone(phoneNumber: string) {
  // Mock mode: simulate successful OTP send
  if (MOCK_AUTH_MODE) {
    console.log('[Mock Auth] Simulating OTP send to:', phoneNumber);
    await new Promise(resolve => setTimeout(resolve, 500)); // Simulate network delay
    return { user: null, session: null };
  }

  if (!supabase) {
    throw new Error('Supabase client not initialized');
  }

  try {
    const { data, error } = await supabase.auth.signInWithOtp({
      phone: phoneNumber,
    });

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('[Supabase Auth] Error sending OTP:', error);
    throw error;
  }
}

export async function verifyOTP(phoneNumber: string, token: string) {
  // Mock mode: accept any 6-digit OTP
  if (MOCK_AUTH_MODE) {
    console.log('[Mock Auth] Verifying OTP:', token, 'for phone:', phoneNumber);
    await new Promise(resolve => setTimeout(resolve, 500)); // Simulate network delay

    // Generate a mock user ID based on phone number
    const mockUserId = `mock-user-${phoneNumber.replace(/\D/g, '')}`;
    const mockSession = {
      access_token: `mock-token-${Date.now()}`,
      refresh_token: `mock-refresh-${Date.now()}`,
      expires_in: 604800, // 7 days
      expires_at: Date.now() + (7 * 24 * 60 * 60 * 1000),
      token_type: 'bearer',
      user: {
        id: mockUserId,
        phone: phoneNumber,
        email: '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
    };

    return {
      user: mockSession.user,
      session: mockSession
    };
  }

  if (!supabase) {
    throw new Error('Supabase client not initialized');
  }

  try {
    const { data, error } = await supabase.auth.verifyOtp({
      phone: phoneNumber,
      token,
      type: 'sms'
    });

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('[Supabase Auth] Error verifying OTP:', error);
    throw error;
  }
}

export async function signOut() {
  // Mock mode: just log the signout
  if (MOCK_AUTH_MODE) {
    console.log('[Mock Auth] Signing out');
    return;
  }

  if (!supabase) {
    return;
  }

  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  } catch (error) {
    console.error('[Supabase Auth] Error signing out:', error);
    throw error;
  }
}

export async function getCurrentSession() {
  // Mock mode: return null (session is handled by IndexedDB cache)
  if (MOCK_AUTH_MODE) {
    return null;
  }

  if (!supabase) {
    return null;
  }

  try {
    const { data: { session } } = await supabase.auth.getSession();
    return session;
  } catch (error) {
    console.error('[Supabase Auth] Error getting session:', error);
    return null;
  }
}

// Database types
export interface SupabaseUserProfile {
  id: string;
  clerk_user_id?: string;
  name: string;
  father_name: string;
  mother_name: string;
  age: number;
  gender?: 'male' | 'female' | 'other';
  blood_group?: string;
  phone: string;
  email: string;
  aadhar_number: string;
  profile_photo?: string;
  address: string;
  language_preference: string;
  created_at: string;
  updated_at: string;
}

// Convert local profile to Supabase format
export function toSupabaseProfile(profile: any): SupabaseUserProfile {
  return {
    id: profile.id,
    clerk_user_id: profile.clerkUserId,
    name: profile.name || '',
    father_name: profile.fatherName || '',
    mother_name: profile.motherName || '',
    age: profile.age || 0,
    gender: profile.gender,
    blood_group: profile.bloodGroup,
    phone: profile.phone || '',
    email: profile.email || '',
    aadhar_number: profile.aadharNumber || '',
    profile_photo: profile.profilePhoto,
    address: profile.address || '',
    language_preference: profile.languagePreference || 'English',
    created_at: new Date(profile.createdAt || Date.now()).toISOString(),
    updated_at: new Date(profile.updatedAt || Date.now()).toISOString(),
  };
}

// Convert Supabase profile to local format
export function fromSupabaseProfile(profile: SupabaseUserProfile): any {
  return {
    id: profile.id,
    clerkUserId: profile.clerk_user_id,
    name: profile.name,
    fatherName: profile.father_name,
    motherName: profile.mother_name,
    age: profile.age,
    gender: profile.gender,
    bloodGroup: profile.blood_group,
    phone: profile.phone,
    email: profile.email,
    aadharNumber: profile.aadhar_number,
    profilePhoto: profile.profile_photo,
    address: profile.address,
    languagePreference: profile.language_preference,
    createdAt: new Date(profile.created_at).getTime(),
    updatedAt: new Date(profile.updated_at).getTime(),
  };
}

// Save profile to Supabase
export async function saveProfileToSupabase(profile: any): Promise<boolean> {
  if (!supabase) {
    console.warn('[Supabase] Client not initialized, skipping sync');
    return false;
  }

  try {
    console.log('[Supabase] Saving profile:', profile.id);
    const supabaseProfile = toSupabaseProfile(profile);

    const { error } = await supabase
      .from('user_profiles')
      .upsert(supabaseProfile, { onConflict: 'id' });

    if (error) {
      console.error('[Supabase] Error saving profile:', error);
      return false;
    }

    console.log('[Supabase] Profile saved successfully');
    return true;
  } catch (error) {
    console.error('[Supabase] Failed to save profile:', error);
    return false;
  }
}

// Load profile from Supabase by ID
export async function loadProfileFromSupabase(profileId: string): Promise<any | null> {
  if (!supabase) {
    console.warn('[Supabase] Client not initialized, skipping load');
    return null;
  }

  try {
    console.log('[Supabase] Loading profile:', profileId);
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', profileId)
      .single();

    if (error) {
      console.error('[Supabase] Error loading profile:', error);
      return null;
    }

    if (data) {
      console.log('[Supabase] Profile loaded successfully');
      return fromSupabaseProfile(data);
    }

    return null;
  } catch (error) {
    console.error('[Supabase] Failed to load profile:', error);
    return null;
  }
}

// Load profile from Supabase by phone number
export async function loadProfileByPhone(phoneNumber: string): Promise<any | null> {
  if (!supabase) {
    console.warn('[Supabase] Client not initialized, skipping load');
    return null;
  }

  try {
    console.log('[Supabase] Loading profile by phone:', phoneNumber);
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('phone', phoneNumber)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No rows found - this is expected for new users
        console.log('[Supabase] No profile found for phone number');
        return null;
      }
      console.error('[Supabase] Error loading profile by phone:', error);
      return null;
    }

    if (data) {
      console.log('[Supabase] Profile loaded successfully');
      return fromSupabaseProfile(data);
    }

    return null;
  } catch (error) {
    console.error('[Supabase] Failed to load profile by phone:', error);
    return null;
  }
}

// Notification types for Supabase
export interface SupabaseNotification {
  id: string;
  user_phone: string;
  type: 'success' | 'error' | 'warning' | 'info' | 'loading';
  category: string;
  title: string;
  message: string;
  is_safety_alert: boolean;
  read: boolean;
  timestamp: string;
  created_at: string;
}

// Convert local notification to Supabase format
function toSupabaseNotification(notification: any, userPhone: string): Omit<SupabaseNotification, 'created_at'> {
  return {
    id: notification.id,
    user_phone: userPhone,
    type: notification.type,
    category: notification.category,
    title: notification.title,
    message: notification.message,
    is_safety_alert: notification.isSafetyAlert,
    read: notification.read,
    timestamp: new Date(notification.timestamp).toISOString(),
  };
}

// Convert Supabase notification to local format
function fromSupabaseNotification(notification: SupabaseNotification): any {
  return {
    id: notification.id,
    type: notification.type,
    category: notification.category,
    title: notification.title,
    message: notification.message,
    isSafetyAlert: notification.is_safety_alert,
    read: notification.read,
    timestamp: new Date(notification.timestamp).getTime(),
  };
}

// Save notification to Supabase
export async function saveNotificationToSupabase(notification: any, userPhone: string): Promise<boolean> {
  if (!supabase || !userPhone) {
    console.warn('[Supabase] Client not initialized or no user phone, skipping notification save');
    return false;
  }

  try {
    console.log('[Supabase] Saving notification:', notification.title);
    const supabaseNotification = toSupabaseNotification(notification, userPhone);

    const { error } = await supabase
      .from('notifications')
      .upsert(supabaseNotification, { onConflict: 'id' });

    if (error) {
      console.error('[Supabase] Error saving notification:', error);
      return false;
    }

    console.log('[Supabase] Notification saved successfully');
    return true;
  } catch (error) {
    console.error('[Supabase] Failed to save notification:', error);
    return false;
  }
}

// Load all notifications for a user from Supabase
export async function loadNotificationsFromSupabase(userPhone: string): Promise<any[]> {
  if (!supabase || !userPhone) {
    console.warn('[Supabase] Client not initialized or no user phone, skipping notification load');
    return [];
  }

  try {
    console.log('[Supabase] Loading notifications for user:', userPhone);
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_phone', userPhone)
      .order('timestamp', { ascending: false });

    if (error) {
      console.error('[Supabase] Error loading notifications:', error);
      return [];
    }

    if (data) {
      console.log('[Supabase] Loaded notifications:', data.length);
      return data.map(fromSupabaseNotification);
    }

    return [];
  } catch (error) {
    console.error('[Supabase] Failed to load notifications:', error);
    return [];
  }
}

// Mark notification as read in Supabase
export async function markNotificationAsReadInSupabase(notificationId: string, userPhone: string): Promise<boolean> {
  if (!supabase || !userPhone) {
    return false;
  }

  try {
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('id', notificationId)
      .eq('user_phone', userPhone);

    if (error) {
      console.error('[Supabase] Error marking notification as read:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[Supabase] Failed to mark notification as read:', error);
    return false;
  }
}

// Mark all notifications as read in Supabase
export async function markAllNotificationsAsReadInSupabase(userPhone: string): Promise<boolean> {
  if (!supabase || !userPhone) {
    return false;
  }

  try {
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_phone', userPhone)
      .eq('read', false);

    if (error) {
      console.error('[Supabase] Error marking all notifications as read:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[Supabase] Failed to mark all notifications as read:', error);
    return false;
  }
}

// Delete notification from Supabase
export async function deleteNotificationFromSupabase(notificationId: string, userPhone: string): Promise<boolean> {
  if (!supabase || !userPhone) {
    return false;
  }

  try {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId)
      .eq('user_phone', userPhone);

    if (error) {
      console.error('[Supabase] Error deleting notification:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[Supabase] Failed to delete notification:', error);
    return false;
  }
}

// Clear all notifications for a user from Supabase
export async function clearAllNotificationsInSupabase(userPhone: string): Promise<boolean> {
  if (!supabase || !userPhone) {
    return false;
  }

  try {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('user_phone', userPhone);

    if (error) {
      console.error('[Supabase] Error clearing all notifications:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[Supabase] Failed to clear all notifications:', error);
    return false;
  }
}
