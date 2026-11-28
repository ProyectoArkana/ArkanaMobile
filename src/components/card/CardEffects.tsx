// Efectos visuales de la carta, réplica en React Native de card_view.gd (Godot):
//  - FrameGlow:   shader frame_glow.gdshader (luz que recorre el borde; arcoíris en legendarias)
//  - ArtShine:    ArkFX.shine_material (barrido holográfico sobre la ilustración, rareza >= 1)
//  - ArtSparkles: CPUParticles2D con spark.png (épicas y legendarias)
//  - useLoop / useBreath: Tween en bucle de la ilustración (respiración 4 s)
// Solo presentación; usan la API Animated de React Native y react-native-svg (ya instalados).
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { images, lighten, RARITY_SHINE, withAlpha, type Rarity } from '../../theme';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** Valor 0→1 en bucle lineal. Se detiene al desmontar o si `active` es false. */
export function useLoop(duration: number, active: boolean, useNativeDriver = true) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return;
    v.setValue(0);
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver }),
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration, active, useNativeDriver]);
  return v;
}

/** Respiración de la ilustración: escala 1 → 1.035 → 1 en 8 s (sine in-out), como el Tween de Godot */
export function useBreath(active: boolean, amount = 0.035) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return;
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 4000, easing: ease, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 4000, easing: ease, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, active]);
  return v.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + amount] });
}

const RAINBOW = ['#FF5E5E', '#FFC85E', '#9BFF5E', '#5EFFE1', '#5E8BFF', '#D65EFF', '#FF5E9B'];

interface FrameGlowProps {
  width: number;
  height: number;
  radius: number;
  color: string;
  rarity: Rarity;
  active: boolean;
}

export const FrameGlow = ({ width, height, radius, color, rarity, active }: FrameGlowProps) => {
  // Mismos parámetros que card_view.gd: strength 0.45+0.2r, speed 0.18+0.05r vueltas/s
  const strength = Math.min(1, 0.45 + 0.2 * rarity);
  const period = 1000 / (0.18 + 0.05 * rarity);
  const stroke = Math.max(2, width * 0.012);
  const inset = stroke / 2;
  const w = width - stroke;
  const h = height - stroke;
  const r = Math.max(0, radius - inset);
  const perimeter = 2 * (w + h) - 8 * r + 2 * Math.PI * r;
  const dash = perimeter * 0.22;

  const t = useLoop(period, active, false);
  const offset = t.interpolate({ inputRange: [0, 1], outputRange: [0, -perimeter] });
  const glowColor = lighten(color, 0.25);
  const legendary = rarity >= 3;
  const paint = legendary ? 'url(#arkRainbow)' : glowColor;

  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      {legendary && (
        <Defs>
          <LinearGradient id="arkRainbow" x1="0" y1="0" x2="1" y2="1">
            {RAINBOW.map((c, i) => (
              <Stop key={c} offset={i / (RAINBOW.length - 1)} stopColor={c} />
            ))}
          </LinearGradient>
        </Defs>
      )}
      {/* Base tenue de todo el borde (0.25 del shader) */}
      <Rect x={inset} y={inset} width={w} height={h} rx={r} ry={r} fill="none" stroke={paint}
        strokeWidth={stroke} strokeOpacity={0.25 * strength} />
      {/* Destello que recorre el borde */}
      <AnimatedRect x={inset} y={inset} width={w} height={h} rx={r} ry={r} fill="none" stroke={paint}
        strokeWidth={stroke * 1.4} strokeOpacity={strength} strokeLinecap="round"
        strokeDasharray={[dash, perimeter - dash]} strokeDashoffset={offset} />
    </Svg>
  );
};

interface ShineProps {
  size: number;
  rarity: Rarity;
  active: boolean;
}

export const ArtShine = ({ size, rarity, active }: ShineProps) => {
  const t = useLoop(5200 - rarity * 600, active);
  const bandW = size * 0.55;
  const translateX = t.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [-bandW * 1.6, size + bandW * 0.6, size + bandW * 0.6], // barrido y pausa
  });
  const tint = RARITY_SHINE[rarity];
  const alpha = 0.16 + 0.06 * rarity;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.shine,
        { width: bandW, height: size * 1.6, top: -size * 0.3, transform: [{ translateX }, { rotate: '18deg' }] },
      ]}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="arkShine" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={tint} stopOpacity={0} />
            <Stop offset="0.5" stopColor={tint} stopOpacity={alpha * 2.2} />
            <Stop offset="1" stopColor={tint} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#arkShine)" />
      </Svg>
    </Animated.View>
  );
};

/** PRNG determinista para que cada carta tenga sus chispas siempre en el mismo sitio */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const Sparkle = ({ x, y, sz, delay, color, rise }: { x: number; y: number; sz: number; delay: number; color: string; rise: number }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 2400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  const opacity = v.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [0, 0.95, 0.95, 0] });
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [0, -rise] });
  return (
    <Animated.Image
      source={images.spark}
      fadeDuration={0}
      style={{ position: 'absolute', left: x, top: y, width: sz, height: sz, tintColor: color, opacity, transform: [{ translateY }] }}
    />
  );
};

interface SparklesProps {
  size: number;
  rarity: Rarity;
  color: string;
  seed: number;
}

export const ArtSparkles = ({ size, rarity, color, seed }: SparklesProps) => {
  const count = 6 + rarity * 3; // Godot: 10+5r partículas; se reduce para móvil
  const tint = lighten(color, 0.4);
  const items = useMemo(() => {
    const rnd = seeded(seed || 1);
    return Array.from({ length: count }, (_, i) => ({
      key: i,
      x: rnd() * size * 0.92,
      y: size * 0.1 + rnd() * size * 0.85,
      sz: size * (0.03 + rnd() * 0.04),
      delay: Math.round(rnd() * 2400),
      rise: size * (0.04 + rnd() * 0.08),
    }));
  }, [count, size, seed]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {items.map((p) => (
        <Sparkle key={p.key} x={p.x} y={p.y} sz={p.sz} delay={p.delay} color={tint} rise={p.rise} />
      ))}
    </View>
  );
};

/** Aura del elemento detrás de la ilustración cuando no hay arte (placeholder) */
export const ElementBackdrop = ({ color }: { color: string }) => (
  <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
    <Defs>
      <LinearGradient id="arkBackdrop" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={withAlpha(color, 0.45)} />
        <Stop offset="1" stopColor="#0D081F" />
      </LinearGradient>
    </Defs>
    <Rect width="100%" height="100%" fill="url(#arkBackdrop)" />
  </Svg>
);

const styles = StyleSheet.create({
  shine: { position: 'absolute', left: 0 },
});
