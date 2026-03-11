import { WebPlugin } from '@capacitor/core';
import type { BackgroundVoiceDetectionPlugin } from './background-voice-detection';

/**
 * Web implementation of Background Voice Detection
 * (Not supported on web - native only)
 */
export class BackgroundVoiceDetectionWeb extends WebPlugin implements BackgroundVoiceDetectionPlugin {
  async startBackgroundDetection(): Promise<{ success: boolean; message: string }> {
    console.warn('Background voice detection is not supported on web platform');
    return {
      success: false,
      message: 'Background voice detection is only available on native Android',
    };
  }

  async stopBackgroundDetection(): Promise<{ success: boolean; message: string }> {
    return {
      success: false,
      message: 'Background voice detection is only available on native Android',
    };
  }

  async updateSettings(): Promise<{ success: boolean; message: string }> {
    return {
      success: false,
      message: 'Background voice detection is only available on native Android',
    };
  }

  async getStatus(): Promise<{ isRunning: boolean; hasPermissions: boolean }> {
    return {
      isRunning: false,
      hasPermissions: false,
    };
  }

  async checkPendingTrigger(): Promise<{ hasPending: boolean; keyword?: string }> {
    return {
      hasPending: false,
    };
  }
}
