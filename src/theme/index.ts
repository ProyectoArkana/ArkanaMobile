// Identidad visual de Arkana, migrada de Proyecto_ARKANA_V3 (Godot):
//  - scripts/ui/ark_ui.gd   -> paleta base y tipografía
//  - scripts/cards/card_data.gd -> colores por rareza y por elemento
// Solo presentación: ninguna regla de juego vive aquí.

/** Convierte un color de Godot (0..1) a hex. Se deja para documentar el origen de cada valor. */
const g = (r: number, gr: number, b: number) =>
  '#' + [r, gr, b].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');

export const colors = {
  gold: g(0.95, 0.8, 0.42), // #F2CC6B  ArkUI.GOLD
  violet: g(0.72, 0.58, 1.0), // #B894FF  ArkUI.VIOLET
  text: g(0.95, 0.92, 1.0), // #F2EBFF  ArkUI.TEXT
  muted: g(0.7, 0.66, 0.85), // #B3A8D9  ArkUI.MUTED
  danger: g(1.0, 0.38, 0.38), // #FF6161  ArkUI.DANGER
  good: g(0.45, 0.95, 0.6), // #73F299  ArkUI.GOOD
  ability: g(0.86, 0.74, 1.0), // #DBBDFF  texto de habilidad en la carta
  outline: 'rgba(10,0,31,0.95)', // contorno oscuro de los textos de Godot
  cardBg: g(0.05, 0.03, 0.12), // #0D081F  fondo del marco
  plate: g(0.14, 0.07, 0.3), // #24124D  placa del nombre
  chipBg: 'rgba(8,3,23,0.78)',
  screenBg: '#0B0618',
  panel: 'rgba(20,10,46,0.92)',
  statHp: g(0.45, 0.95, 0.6),
  statAtk: g(1.0, 0.55, 0.4),
  statDef: g(0.5, 0.76, 1.0),
};

export type Rarity = 0 | 1 | 2 | 3;

export const RARITY_NAMES = ['COMÚN', 'RARA', 'ÉPICA', 'LEGENDARIA'] as const;

export const RARITY_COLORS = [
  g(0.66, 0.72, 0.8), // #A8B8CC común
  g(0.3, 0.65, 1.0), // #4DA6FF rara
  g(0.74, 0.42, 1.0), // #BD6BFF épica
  g(1.0, 0.8, 0.3), // #FFCC4D legendaria
] as const;

/** Tinte del brillo holográfico por rareza (ArkFX.shine_material en card_view.gd) */
export const RARITY_SHINE = ['#FFFFFF', g(0.65, 0.88, 1.0), g(0.88, 0.65, 1.0), g(1.0, 0.9, 0.55)] as const;

export const clampRarity = (r: number | null | undefined): Rarity =>
  Math.max(0, Math.min(3, Math.round(r ?? 0))) as Rarity;

export const rarityColor = (r: number | null | undefined) => RARITY_COLORS[clampRarity(r)];
export const rarityName = (r: number | null | undefined) => RARITY_NAMES[clampRarity(r)];
export const rarityGems = (r: number | null | undefined) => '◆'.repeat(clampRarity(r) + 1);

/** Los 5 elementos del MVP (enum element_type) con el color de su equivalente en Godot */
export const ELEMENT_COLORS: Record<string, string> = {
  FUEGO: g(1.0, 0.45, 0.2), // #FF7333  Fuego
  AGUA: g(0.35, 0.7, 1.0), // #59B3FF  Agua
  TIERRA: g(0.8, 0.6, 0.3), // #CC994D  Tierra
  AIRE: g(0.45, 1.0, 0.75), // #73FFBF  Viento
  PLANTA: g(0.5, 0.9, 0.35), // #80E659  Naturaleza
};

export const elementColor = (element: string): string => ELEMENT_COLORS[element?.toUpperCase()] ?? colors.violet;

/** Mezcla un color hex con blanco (Color.lerp(Color.WHITE, t) en Godot) */
export const lighten = (hex: string, t: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (255 - c) * t));
  return '#' + ch.map((c) => c.toString(16).padStart(2, '0')).join('');
};

/** hex + alpha -> rgba() */
export const withAlpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// Tipografías de Godot (assets/fonts). Se enlazan con `npx react-native-asset` (ver react-native.config.js).
// En Android el nombre es el del archivo y en iOS el PostScript; para DejaVu coinciden.
export const fonts = {
  serifBold: 'DejaVuSerif-Bold',
  serif: 'DejaVuSerif',
  sansBold: 'DejaVuSans-Bold',
};

/** Sustituto del contorno (outline_size) de las etiquetas de Godot */
export const textOutline = (size = 2) => ({
  textShadowColor: colors.outline,
  textShadowOffset: { width: 0, height: 0 },
  textShadowRadius: size,
});

export const images = {
  logo: require('../assets/ui/logo.png'),
  icon: require('../assets/ui/icon.png'),
  emblem: require('../assets/ui/emblem.png'),
  divider: require('../assets/ui/divider.png'),
  panelGold: require('../assets/ui/panel_gold.png'),
  panelViolet: require('../assets/ui/panel_violet.png'),
  spark: require('../assets/effects/spark.png'),
  glow: require('../assets/effects/glow.png'),
  ring: require('../assets/effects/ring.png'),
  soft: require('../assets/effects/soft.png'),
  streak: require('../assets/effects/streak.png'),
  bgMenu: require('../assets/backgrounds/menu_bg.jpg'),
  bgBattle: require('../assets/backgrounds/battle_bg.jpg'),
  bgCollection: require('../assets/backgrounds/collection_bg.jpg'),
};

export const buttons = {
  azure: {
    normal: require('../assets/ui/btn_azure_normal.png'),
    pressed: require('../assets/ui/btn_azure_pressed.png'),
    disabled: require('../assets/ui/btn_azure_disabled.png'),
  },
  crimson: {
    normal: require('../assets/ui/btn_crimson_normal.png'),
    pressed: require('../assets/ui/btn_crimson_pressed.png'),
    disabled: require('../assets/ui/btn_crimson_disabled.png'),
  },
  gold: {
    normal: require('../assets/ui/btn_gold_normal.png'),
    pressed: require('../assets/ui/btn_gold_pressed.png'),
    disabled: require('../assets/ui/btn_gold_disabled.png'),
  },
  violet: {
    normal: require('../assets/ui/btn_violet_normal.png'),
    pressed: require('../assets/ui/btn_violet_pressed.png'),
    disabled: require('../assets/ui/btn_violet_disabled.png'),
  },
};
export type ButtonKind = keyof typeof buttons;
