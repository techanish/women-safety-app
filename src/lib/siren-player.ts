import { registerPlugin } from '@capacitor/core';

export interface SirenPlayerPlugin {
  startSiren(): Promise<{ success: boolean; message: string }>;
  stopSiren(): Promise<{ success: boolean; message: string }>;
}

const SirenPlayer = registerPlugin<SirenPlayerPlugin>('SirenPlayer');

export default SirenPlayer;
