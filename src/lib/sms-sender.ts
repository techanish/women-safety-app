import { registerPlugin } from '@capacitor/core';

export interface SMSSenderPlugin {
  send(options: { phone: string; message: string }): Promise<{ success: boolean; message: string }>;
  sendToMultiple(options: { phones: string[]; message: string }): Promise<{ success: boolean; sent: number; failed: number; message: string }>;
}

const SMSSender = registerPlugin<SMSSenderPlugin>('SMSSender');

export default SMSSender;
