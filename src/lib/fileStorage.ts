/**
 * File Storage Utility
 * Handles saving and loading media files to device filesystem
 */

import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';

export interface SavedRecording {
  id: string;
  type: 'video' | 'audio';
  filename: string;
  uri: string;
  duration: number;
  timestamp: number;
}

/**
 * Save a blob to the device filesystem in SafeHer app media folder
 */
export async function saveRecordingToFile(
  blob: Blob,
  alertId: string,
  type: 'video' | 'audio',
  camera?: 'front' | 'back' // Optional camera label
): Promise<SavedRecording> {
  const isNative = Capacitor.isNativePlatform();

  if (!isNative) {
    // Web fallback - use blob URLs
    const url = URL.createObjectURL(blob);
    const cameraLabel = camera ? `_${camera}` : '';
    return {
      id: crypto.randomUUID(),
      type,
      filename: `${alertId}_${type}${cameraLabel}_${Date.now()}`,
      uri: url,
      duration: 0,
      timestamp: Date.now(),
    };
  }

  try {
    // Convert blob to base64
    const base64Data = await blobToBase64(blob);

    // Create filename with correct extension based on MIME type
    const timestamp = Date.now();
    let extension = 'mp4'; // Default to MP4

    // Determine extension from MIME type
    if (blob.type.includes('webm')) {
      extension = 'webm';
    } else if (blob.type.includes('mp4')) {
      extension = 'mp4';
    } else if (blob.type.includes('mpeg')) {
      extension = 'mpeg';
    }

    const cameraLabel = camera ? `_${camera}` : '';
    const filename = `${alertId}_${type}${cameraLabel}_${timestamp}.${extension}`;

    // Save to Documents directory in SafeHer folder
    const result = await Filesystem.writeFile({
      path: `SafeHer/media/${filename}`,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true, // Create folder if doesn't exist
    });

    console.log('✅ File saved to:', result.uri);

    return {
      id: crypto.randomUUID(),
      type,
      filename,
      uri: result.uri,
      duration: 0,
      timestamp,
    };
  } catch (error) {
    console.error('❌ Error saving file:', error);
    throw error;
  }
}

/**
 * Read a recording file from filesystem
 */
export async function readRecordingFile(filename: string): Promise<string> {
  const isNative = Capacitor.isNativePlatform();

  if (!isNative) {
    return filename; // Already a blob URL on web
  }

  try {
    const result = await Filesystem.readFile({
      path: `SafeHer/media/${filename}`,
      directory: Directory.Documents,
    });

    // Determine MIME type from filename extension
    let mimeType = 'video/mp4';
    if (filename.endsWith('.webm')) {
      mimeType = filename.includes('audio') ? 'audio/webm' : 'video/webm';
    } else if (filename.endsWith('.mp4')) {
      mimeType = filename.includes('audio') ? 'audio/mp4' : 'video/mp4';
    }

    // Convert base64 back to blob URL for playback
    const blob = base64ToBlob(result.data as string, mimeType);
    return URL.createObjectURL(blob);
  } catch (error) {
    console.error('❌ Error reading file:', error);
    throw error;
  }
}

/**
 * Get file URI for native playback
 */
export async function getRecordingUri(filename: string): Promise<string> {
  const isNative = Capacitor.isNativePlatform();

  if (!isNative) {
    return filename; // Already a blob URL on web
  }

  try {
    const result = await Filesystem.getUri({
      path: `SafeHer/media/${filename}`,
      directory: Directory.Documents,
    });

    return Capacitor.convertFileSrc(result.uri);
  } catch (error) {
    console.error('❌ Error getting URI:', error);
    throw error;
  }
}

/**
 * Delete a recording file
 */
export async function deleteRecordingFile(filename: string): Promise<void> {
  const isNative = Capacitor.isNativePlatform();

  if (!isNative) {
    return; // Can't delete blob URLs
  }

  try {
    await Filesystem.deleteFile({
      path: `SafeHer/media/${filename}`,
      directory: Directory.Documents,
    });
    console.log('✅ File deleted:', filename);
  } catch (error) {
    console.error('❌ Error deleting file:', error);
    throw error;
  }
}

/**
 * List all recordings in the SafeHer media folder
 */
export async function listRecordings(): Promise<string[]> {
  const isNative = Capacitor.isNativePlatform();

  if (!isNative) {
    return []; // Can't list files on web
  }

  try {
    const result = await Filesystem.readdir({
      path: 'SafeHer/media',
      directory: Directory.Documents,
    });

    return result.files.map(f => typeof f === 'string' ? f : f.name);
  } catch (error) {
    console.error('❌ Error listing files:', error);
    return [];
  }
}

/**
 * Convert blob to base64 string
 */
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      // Remove data URL prefix (e.g., "data:video/webm;base64,")
      const base64Data = base64.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Convert base64 string to blob
 */
function base64ToBlob(base64: string, mimeType: string): Blob {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);

  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }

  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}
