import { registerPlugin } from '@capacitor/core';

export interface CameraRecorderPlugin {
  startDualRecording(): Promise<{
    success: boolean;
    frontVideoPath: string | null;
    backVideoPath: string | null;
  }>;

  stopDualRecording(): Promise<{
    success: boolean;
    frontVideoPath: string | null;
    backVideoPath: string | null;
  }>;
}

const CameraRecorder = registerPlugin<CameraRecorderPlugin>('CameraRecorder');

export default CameraRecorder;
