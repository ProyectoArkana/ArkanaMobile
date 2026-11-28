// Piezas decorativas compartidas: abanico de cartas del menú, barra superior, logo animado,
// cintillo de anuncio y anillos pulsantes. Solo presentación.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
import { CARD_ART } from '../../assets/cards';
import META from '../../assets/cards/meta.json';
import { clampRarity, colors, elementColor, images, rarityColor, withAlpha } from '../../theme';
import { sfx } from '../../audio/sound';
import { ArkText } from './Ark';

type Meta = { name: string; element: string; rarity: number };
const CARD_META = META as Record<string, Meta>;
export const ALL_ART = Object.keys(CARD_ART);

/* ------------------------------ Logo ------------------------------ */

/** logo.png con entrada elástica y "respiración" de brillo (main_menu.gd) */
export const ArkLogo = ({ width = 300, style }: { width?: number; style?: StyleProp<ViewStyle> }) => {
  const v = useRef(new Animated.Value(0)).current;
  const breath = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1100, delay: 150, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, breath]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });
  const glow = breath.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.7] });
  return (
    <Animated.View style={[{ width, height: width / 2, alignSelf: 'center', opacity: v, transform: [{ scale }] }, style]}>
      <Animated.Image source={images.glow} fadeDuration={0} style={[styles.logoGlow, { opacity: glow }]} />
      <Image source={images.logo} fadeDuration={0} style={{ width, height: width / 2 }} />
    </Animated.View>
  );
};

/* ------------------------------ Abanico ------------------------------ */

const ArtCard = ({ art, w, delay }: { art: string; w: number; delay: number }) => {
  const meta = CARD_META[art];
  const rc = rarityColor(clampRarity(meta?.rarity ?? 0));
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 520, delay, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
  }, [v, delay]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  // Medidas fijas en dp (sin porcentajes ni aspectRatio) para que la imagen no tome su tamaño original
  const border = Math.max(2, Math.round(w * 0.03));
  const pad = Math.round(w * 0.04);
  const img = w - border * 2 - pad * 2;
  const plateH = Math.round(w * 0.16);
  const h = border * 2 + pad * 2 + img + 4 + plateH;

  return (
    <Animated.View
      style={{
        width: w,
        height: h,
        opacity: v,
        transform: [{ scale }],
        borderRadius: w * 0.07,
        borderWidth: border,
        borderColor: rc,
        backgroundColor: colors.cardBg,
        padding: pad,
        overflow: 'hidden',
        boxShadow: `0 0 ${Math.round(w * 0.12)}px ${withAlpha(rc, 0.55)}`,
      }}
    >
      <Image source={CARD_ART[art]} fadeDuration={0} resizeMode="cover" style={{ width: img, height: img, borderRadius: 3 }} />
      <View style={[styles.fanPlate, { width: img, height: plateH, borderColor: rc, justifyContent: 'center' }]}>
        <ArkText size={Math.round(w * 0.085)} color={colors.gold} outline={3} numberOfLines={1} align="center">
          {meta?.name ?? ''}
        </ArkText>
      </View>
      <View style={[styles.fanEl, { backgroundColor: elementColor(meta?.element ?? '') }]} />
    </Animated.View>
  );
};

const pickThree = (pool: string[]) => {
  const src = pool.length >= 3 ? pool : ALL_ART;
  const copy = [...src].sort(() => Math.random() - 0.5).slice(0, 3);
  return copy.sort((a, b) => (CARD_META[a]?.rarity ?? 0) - (CARD_META[b]?.rarity ?? 0));
};

/** Tres cartas en abanico que cambian cada 5.5 s (main_menu.gd: _fill_fan / _rotate_fan) */
export const CardFan = ({ pool = ALL_ART, width = 300, style }: { pool?: string[]; width?: number; style?: StyleProp<ViewStyle> }) => {
  const screen = useWindowDimensions();
  const W = Math.min(width, screen.width - 40); // nunca más ancho que la pantalla
  const [round, setRound] = useState(0);
  const picks = useMemo(() => pickThree(pool.filter((a) => CARD_ART[a])), [pool, round]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setInterval(() => {
      sfx('card_appear', -12);
      setRound((r) => r + 1);
    }, 5500);
    return () => clearInterval(t);
  }, []);

  const side = Math.round(W * 0.28);
  const mid = Math.round(W * 0.33);
  const height = Math.round(mid * 1.45);
  const spec = [
    { art: picks[0], w: side, rot: '-9deg', x: -W * 0.27, y: 12, z: 1 },
    { art: picks[1], w: side, rot: '9deg', x: W * 0.27, y: 12, z: 1 },
    { art: picks[2], w: mid, rot: '0deg', x: 0, y: 0, z: 2 },
  ];

  return (
    <View style={[{ width: W, height, alignSelf: 'center', overflow: 'visible' }, style]} pointerEvents="none">
      {spec.map((s, i) =>
        s.art ? (
          <View
            key={`${round}-${i}`}
            style={{ position: 'absolute', left: W / 2 - s.w / 2 + s.x, top: s.y, width: s.w, zIndex: s.z, transform: [{ rotate: s.rot }] }}
          >
            <ArtCard art={s.art} w={s.w} delay={150 * i} />
          </View>
        ) : null,
      )}
    </View>
  );
};

/* ------------------------------ Barra superior ------------------------------ */

export const TopBar = ({ title, onBack, right }: { title: string; onBack?: () => void; right?: React.ReactNode }) => (
  <View style={styles.topBar}>
    <View style={styles.topSide}>
      {onBack && (
        <Pressable
          hitSlop={12}
          onPress={() => {
            sfx('click', -3);
            onBack();
          }}
          style={styles.backBtn}
        >
          <ArkText size={20} color={colors.gold} outline={3}>
            ‹
          </ArkText>
        </Pressable>
      )}
    </View>
    <ArkText size={20} color={colors.gold} outline={5} align="center" style={styles.topTitle} numberOfLines={1}>
      {title}
    </ArkText>
    <View style={[styles.topSide, styles.topRight]}>{right}</View>
  </View>
);

/* ------------------------------ Anillos ------------------------------ */

/** Anillos que se expanden en bucle (radar de NFC / búsqueda de rival) */
export const PulseRings = ({ size = 220, color = colors.gold, count = 3, active = true }: { size?: number; color?: string; count?: number; active?: boolean }) => {
  const vals = useRef(Array.from({ length: count }, () => new Animated.Value(0))).current;
  useEffect(() => {
    if (!active) return;
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay((i * 2200) / count),
          Animated.timing(v, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals, active, count]);
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      {vals.map((v, i) => (
        <Animated.Image
          key={i}
          source={images.ring}
          fadeDuration={0}
          style={[
            StyleSheet.absoluteFill,
            {
              tintColor: color,
              opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.8, 0] }),
              transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1.1] }) }],
            },
          ]}
        />
      ))}
    </View>
  );
};

/** Aro dorado que gira (círculo mágico del logo) */
export const SpinRing = ({ size = 160, color = colors.gold, duration = 9000 }: { size?: number; color?: string; duration?: number }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [v, duration]);
  const rotate = v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ rotate }] }} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, borderWidth: 2, borderColor: withAlpha(color, 0.7), borderStyle: 'dashed' }]} />
      <View style={[StyleSheet.absoluteFill, { margin: size * 0.12, borderRadius: size / 2, borderWidth: 1, borderColor: withAlpha(color, 0.45) }]} />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  logoGlow: { position: 'absolute', left: '15%', top: '-15%', width: '70%', height: '120%', tintColor: '#FFD98A' },
  fanPlate: { marginTop: 4, borderWidth: 1, borderRadius: 4, backgroundColor: colors.plate, paddingHorizontal: 3 },
  fanEl: { position: 'absolute', right: 6, top: 6, width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: colors.outline },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10 },
  topSide: { width: 56 },
  topRight: { alignItems: 'flex-end' },
  topTitle: { flex: 1, letterSpacing: 2 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: withAlpha(colors.gold, 0.8),
    backgroundColor: 'rgba(20,10,46,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 3,
  },
});