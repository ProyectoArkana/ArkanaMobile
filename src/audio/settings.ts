// Ajustes de audio y vibración (como scenes/options de Godot). Se guardan en el Keychain.
import { create } from 'zustand';
import * as Keychain from 'react-native-keychain';

interface Settings {
  music: boolean;
  sfx: boolean;
  vibration: boolean;
  toggle: (key: 'music' | 'sfx' | 'vibration') => void;
  load: () => Promise<void>;
}

const SERVICE = 'arkana_settings';

export const useSettings = create<Settings>((set, get) => ({
  music: true,
  sfx: true,
  vibration: true,
  toggle: (key) => {
    set({ [key]: !get()[key] } as Partial<Settings>);
    const { music, sfx, vibration } = get();
    Keychain.setGenericPassword('settings', JSON.stringify({ music, sfx, vibration }), { service: SERVICE }).catch(() => {});
  },
  load: async () => {
    try {
      const saved = await Keychain.getGenericPassword({ service: SERVICE });
      if (saved) set(JSON.parse(saved.password));
    } catch {
      // valores por defecto
    }
  },
}));
