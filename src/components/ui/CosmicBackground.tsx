// Fondo persistente de toda la app (CosmicBackground.gd de Godot): deriva y zoom lentos, motas de luz
// que suben, estrellas que titilan y viñeta. Se monta UNA vez detrás del navegador con los tres
// fondos ya decodificados, así cambiar de pantalla no vuelve a cargar ninguna imagen.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { images } from '../../theme';

export type BgKind = 'menu' | 'collection' | 'battle';

const SOURCES: Record<BgKind, number> = {
  menu: images.bgMenu,
  collection: images.bgCollection,
  battle: images.bgBattle,
};

const Ctx = createContext<(k: BgKind) => void>(() => {});

/** Elige el fondo de la pantalla actual (con fundido). */
export function useScreenBackground(kind: BgKind) {
  const set = useContext(Ctx);
  useFocusEffect(
    useCallback(() => {
      set(kind);
    }, [kind, set]),
  );
}

const rand = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

const Mote = ({ x, size, color, duration, delay, h }: { x: number; size: number; color: string; duration: number; delay: number; h: number }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [h + 20, -40] });
  const opacity = v.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, 0.9, 0.9, 0] });
  return (
    <Animated.Image
      source={images.glow}
      fadeDuration={0}
      style={{ position: 'absolute', left: x, top: 0, width: size, height: size, tintColor: color, opacity, transform: [{ translateY }] }}
    />
  );
};

const Twinkle = ({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  return (
    <Animated.Image
      source={images.spark}
      fadeDuration={0}
      style={{ position: 'absolute', left: x, top: y, width: size, height: size, tintColor: '#E6E6FF', opacity: v, transform: [{ scale }] }}
    />
  );
};

export const BackgroundProvider = ({ children }: { children: React.ReactNode }) => {
  const [kind, setKind] = useState<BgKind>('menu');
  const { width: W, height: H } = Dimensions.get('window');
  const fades = useRef<Record<BgKind, Animated.Value>>({
    menu: new Animated.Value(1),
    collection: new Animated.Value(0),
    battle: new Animated.Value(0),
  }).current;
  const drift = useRef(new Animated.Value(0)).current;
  const zoom = useRef(new Animated.Value(0)).current;

  const set = useCallback((k: BgKind) => setKind(k), []);

  useEffect(() => {
    (Object.keys(fades) as BgKind[]).forEach((bg) =>
      Animated.timing(fades[bg], { toValue: bg === kind ? 1 : 0, duration: 450, useNativeDriver: true }).start(),
    );
  }, [kind, fades]);

  useEffect(() => {
    const ease = Easing.inOut(Easing.sin);
    const d = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 15000, easing: ease, useNativeDriver: true }),
        Animated.timing(drift, { toValue: 2, duration: 15000, easing: ease, useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: 11000, easing: ease, useNativeDriver: true }),
      ]),
    );
    const z = Animated.loop(
      Animated.sequence([
        Animated.timing(zoom, { toValue: 1, duration: 20000, easing: ease, useNativeDriver: true }),
        Animated.timing(zoom, { toValue: 0, duration: 20000, easing: ease, useNativeDriver: true }),
      ]),
    );
    d.start();
    z.start();
    return () => {
      d.stop();
      z.stop();
    };
  }, [drift, zoom]);

  // Mismo recorrido que _start_drift() escalado a la pantalla
  const k = W / 720;
  const translateX = drift.interpolate({ inputRange: [0, 1, 2], outputRange: [0, -43 * k, 42 * k] });
  const translateY = drift.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 53 * k, -57 * k] });
  const scale = zoom.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1.2] });

  const particles = useMemo(() => {
    const r = rand(7);
    const motes = Array.from({ length: 16 }, (_, i) => ({
      key: `m${i}`,
      x: r() * W,
      size: 8 + r() * 18,
      color: i % 4 === 0 ? 'rgba(255,209,115,0.8)' : 'rgba(217,166,255,0.8)',
      duration: 14000 + r() * 12000,
      delay: Math.round(r() * 14000),
    }));
    const twinkles = Array.from({ length: 14 }, (_, i) => ({
      key: `t${i}`,
      x: r() * W,
      y: r() * H,
      size: 6 + r() * 14,
      delay: Math.round(r() * 3000),
    }));
    return { motes, twinkles };
  }, [W, H]);

  return (
    <Ctx.Provider value={set}>
      <View style={styles.root}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {(Object.keys(SOURCES) as BgKind[]).map((bg) => (
            <Animated.Image
              key={bg}
              source={SOURCES[bg]}
              fadeDuration={0}
              resizeMode="cover"
              style={[StyleSheet.absoluteFill, { opacity: fades[bg], transform: [{ translateX }, { translateY }, { scale }] }]}
            />
          ))}
          {particles.twinkles.map((t) => (
            <Twinkle key={t.key} x={t.x} y={t.y} size={t.size} delay={t.delay} />
          ))}
          {particles.motes.map((m) => (
            <Mote key={m.key} x={m.x} size={m.size} color={m.color} duration={m.duration} delay={m.delay} h={H} />
          ))}
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id="vig" cx="50%" cy="50%" rx="75%" ry="60%">
                <Stop offset="0.5" stopColor="#000" stopOpacity={0} />
                <Stop offset="1" stopColor="#03000D" stopOpacity={0.8} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#vig)" />
          </Svg>
        </View>
        {children}
      </View>
    </Ctx.Provider>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0618', overflow: 'hidden' },
});
