import { registerPlugin } from '@capacitor/core';

/**
 * TypeScript interface for Background Voice Detection plugin
 */
export interface BackgroundVoiceDetectionPlugin {
  /**
   * Start background voice detection service with motion-triggered listening
   * @param options Configuration options
   * @returns Promise with success status
   */
  startBackgroundDetection(options: {
    keywords: string[];
    shakeThreshold: number;
    audioTimeout: number;
  }): Promise<{ success: boolean; message: string }>;

  /**
   * Stop background voice detection service
   * @returns Promise with success status
   */
  stopBackgroundDetection(): Promise<{ success: boolean; message: string }>;

  /**
   * Update settings while service is running
   * @param options Updated configuration options
   * @returns Promise with success status
   */
  updateSettings(options: {
    keywords?: string[];
    shakeThreshold?: number;
    audioTimeout?: number;
  }): Promise<{ success: boolean; message: string }>;

  /**
   * Get current service status
   * @returns Promise with service status
   */
  getStatus(): Promise<{
    isRunning: boolean;
    hasPermissions: boolean;
  }>;

  /**
   * Check if there's a pending SOS trigger from when app was closed
   * @returns Promise with pending trigger info
   */
  checkPendingTrigger(): Promise<{
    hasPending: boolean;
    keyword?: string;
  }>;

  /**
   * Add listener for keyword detection events
   * @param eventName Event name (currently 'keywordDetected')
   * @param listenerFunc Callback function
   * @returns Promise with listener handle
   */
  addListener(
    eventName: 'keywordDetected',
    listenerFunc: (data: { keyword: string }) => void
  ): Promise<{ remove: () => void }>;
}

/**
 * Register and export the plugin
 */
const BackgroundVoiceDetection = registerPlugin<BackgroundVoiceDetectionPlugin>(
  'BackgroundVoiceDetection',
  {
    web: () => import('./background-voice-detection-web').then(m => new m.BackgroundVoiceDetectionWeb()),
  }
);

export default BackgroundVoiceDetection;
