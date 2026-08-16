import { create } from 'zustand';
import type { DiscordStatus } from './sdk';

interface DiscordStore {
  status: DiscordStatus;
  setStatus: (status: DiscordStatus) => void;
}

export const useDiscordStore = create<DiscordStore>((set) => ({
  status: { state: 'loading' },
  setStatus: (status) => set({ status }),
}));