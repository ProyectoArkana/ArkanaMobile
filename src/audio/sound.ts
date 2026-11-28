// Audio de Arkana: música y efectos migrados de Proyecto_ARKANA_V3 (scripts/managers/audio_manager.gd).
// Usa react-native-sound (npm install react-native-sound). Volúmenes = los dB de Godot pasados a lineal.
import { AppState, Image } from 'react-native';
import Sound from 'react-native-sound';
import { useSettings } from './settings';

Sound.setCategory('Ambient', true); // se mezcla con otras apps y respeta el modo silencio de iOS

const SFX_FILES = {
  attack: require('../assets/audio/sfx_attack.mp3'),
  buff: require('../assets/audio/sfx_buff.mp3'),
  card_appear: require('../assets/audio/sfx_card_appear.mp3'),
  card_select: require('../assets/audio/sfx_card_select.mp3'),
  click: require('../assets/audio/sfx_click.mp3'),
  defeat: require('../assets/audio/sfx_defeat.mp3'),
  defend: require('../assets/audio/sfx_defend.mp3'),
  heal: require('../assets/audio/sfx_heal.mp3'),
  hit: require('../assets/audio/sfx_hit.mp3'),
  hover: require('../assets/audio/sfx_hover.mp3'),
  special: require('../assets/audio/sfx_special.mp3'),
  turn: require('../assets/audio/sfx_turn.mp3'),
  victory: require('../assets/audio/sfx_victory.mp3'),
};
export type SfxName = keyof typeof SFX_FILES;

const MUSIC_FILES = {
  menu: require('../assets/audio/music_menu.mp3'),
  battle: require('../assets/audio/music_battle.mp3'),
};
export type MusicName = keyof typeof MUSIC_FILES;

const MUSIC_VOLUME = 0.45;
const db = (v: number) => Math.min(1, Math.pow(10, v / 20));

// Dos voces por efecto para que los golpes seguidos se puedan solapar
const VOICES = 2;
const sfxPool = new Map<SfxName, { voices: Sound[]; next: number }>();

/**
 * react-native-sound solo acepta rutas de texto (no require()). Image.resolveAssetSource da:
 *  - en desarrollo: la URL de Metro (http://localhost:8081/assets/...), que se reproduce tal cual;
 *  - en release Android: el nombre del recurso en res/raw (src_assets_audio_sfx_click).
 */
const uriOf = (asset: number): string => Image.resolveAssetSource(asset)?.uri ?? '';

function load(src: number, onReady?: (s: Sound) => void): Sound {
  const sound: Sound = new Sound(uriOf(src), '', (error: unknown) => {
    if (error) {
      console.warn('[audio] no se pudo cargar un sonido', error);
      return;
    }
    onReady?.(sound);
  });
  return sound;
}

/** Precarga todo al arrancar la app para que no haya retraso en el primer clic */
export function preloadAudio() {
  try {
    (Object.keys(SFX_FILES) as SfxName[]).forEach((name) => {
      if (!sfxPool.has(name)) {
        sfxPool.set(name, { voices: Array.from({ length: VOICES }, () => load(SFX_FILES[name])), next: 0 });
      }
    });
  } catch (e) {
    console.warn('[audio] no disponible', e); // el juego sigue sin sonido
  }
}

/** Efecto de sonido. volumeDb igual que en Godot (0 = volumen completo, -6 = la mitad). */
export function sfx(name: SfxName, volumeDb = 0) {
  if (!useSettings.getState().sfx) return;
  try {
    let entry = sfxPool.get(name);
    if (!entry) {
      preloadAudio();
      entry = sfxPool.get(name);
      if (!entry) return;
    }
    const voice = entry.voices[entry.next];
    entry.next = (entry.next + 1) % entry.voices.length;
    voice.stop(() => {
      voice.setVolume(db(volumeDb));
      voice.play();
    });
  } catch {
    // sin sonido, el juego continúa
  }
}

/* ------------------------------- Música ------------------------------- */

let current: { name: MusicName; sound: Sound } | null = null;
let wanted: MusicName | null = null;
let fadeTimer: ReturnType<typeof setInterval> | null = null;

function fade(sound: Sound, from: number, to: number, ms: number, done?: () => void) {
  const steps = 10;
  let i = 0;
  sound.setVolume(from);
  const t = setInterval(() => {
    i++;
    sound.setVolume(from + ((to - from) * i) / steps);
    if (i >= steps) {
      clearInterval(t);
      done?.();
    }
  }, ms / steps);
  return t;
}

/** Cambia la pista de fondo con fundido (igual que AudioManager.play_music en Godot) */
export function playMusic(name: MusicName) {
  wanted = name;
  if (!useSettings.getState().music) return;
  if (current?.name === name) {
    current.sound.play();
    return;
  }
  if (fadeTimer) clearInterval(fadeTimer);
  const old = current;
  if (old) fadeTimer = fade(old.sound, MUSIC_VOLUME, 0, 400, () => old.sound.stop(() => old.sound.release()));

  let sound: Sound;
  try {
    sound = load(MUSIC_FILES[name], (s) => {
      if (wanted !== name || current?.sound !== s) return;
      s.setNumberOfLoops(-1);
      s.setVolume(0);
      s.play();
      fade(s, 0, MUSIC_VOLUME, 600);
    });
  } catch {
    return; // sin música, el juego continúa
  }
  current = { name, sound };
}

export function stopMusic() {
  if (!current) return;
  const s = current.sound;
  current = null;
  fade(s, MUSIC_VOLUME, 0, 300, () => s.stop(() => s.release()));
}

// Pausa la música al salir de la app y la retoma al volver
AppState.addEventListener('change', (state) => {
  if (!current) return;
  if (state === 'active') {
    if (useSettings.getState().music) current.sound.play();
  } else {
    current.sound.pause();
  }
});

// Al cambiar el ajuste de música desde Perfil
useSettings.subscribe((s, prev) => {
  if (s.music === prev.music) return;
  if (!s.music) stopMusic();
  else if (wanted) playMusic(wanted);
});