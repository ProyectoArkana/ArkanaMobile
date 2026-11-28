// Vibraciones cortas para golpes y botones (requiere el permiso VIBRATE en AndroidManifest.xml)
import { Vibration } from 'react-native';
import { useSettings } from './settings';

export function buzz(ms = 18) {
  if (!useSettings.getState().vibration) return;
  try {
    Vibration.vibrate(ms);
  } catch {
    // sin permiso o sin motor de vibración: se ignora
  }
}

export function buzzPattern(pattern: number[]) {
  if (!useSettings.getState().vibration) return;
  try {
    Vibration.vibrate(pattern);
  } catch {
    // ignorar
  }
}
