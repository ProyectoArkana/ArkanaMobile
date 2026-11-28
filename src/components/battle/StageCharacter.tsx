// Personaje del escenario (stage_character.gd): capas halo + sujeto recortado de la ilustración,
// sombra, aro del elemento, flotación en reposo y reacciones (entrar, embestir, recibir golpe,
// escudo, cargar poder, caer). Solo anima lo que el servidor ya decidió.
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { CARD_LAYERS } from '../../assets/cards';
import ANIM from '../../assets/cards/anim.json';
import { cardArtSource } from '../CardView';
import { BattleCard } from '../../types/match';
import { elementColor, images, rarityColor } from '../../theme';

type AnimProfile = { aura: number[]; auraAlpha: number };
const PROFILES = ANIM as Record<string, AnimProfile>;

const toHex = (c: number[]) => '#' + c.slice(0, 3).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');

export interface StageCharacterApi {
  enter: (delay?: number) => Promise<void>;
  lunge: (dx: number, dy: number) => Promise<void>;
  returnHome: () => void;
  hurt: (fromDx: number, fromDy: number, power?: number) => void;
  defend: () => void;
  charge: () => Promise<void>;
  ko: () => Promise<void>;
  victory: () => void;
  exit: () => Promise<void>;
}

interface Props {
  card: BattleCard;
  isPlayer: boolean;
  x: number; // centro en el escenario
  y: number;
  size: number;
  dimmed?: boolean;
  /** Retraso de la entrada automática al montarse (ms) */
  enterDelay?: number;
  onLanded?: () => void;
}

const run = (a: Animated.CompositeAnimation) => new Promise<void>((res) => a.start(() => res()));

export const StageCharacter = forwardRef<StageCharacterApi, Props>(({ card, isPlayer, x, y, size, dimmed, enterDelay = 0, onLanded }, ref) => {
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const bob = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const squashX = useRef(new Animated.Value(1)).current;
  const rot = useRef(new Animated.Value(0)).current;
  const alpha = useRef(new Animated.Value(card.fainted ? 0.45 : 0)).current;
  const hit = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const shield = useRef(new Animated.Value(0)).current;
  const aura = useRef(new Animated.Value(0)).current;
  const idle = useRef<Animated.CompositeAnimation | null>(null);

  const key = card.art ?? card.slug ?? '';
  const layers = CARD_LAYERS[key];
  const profile = PROFILES[key];
  const auraColor = profile ? toHex(profile.aura) : elementColor(card.element);
  const ec = elementColor(card.element);
  const rc = rarityColor(card.rarity);

  const startIdle = () => {
    idle.current?.stop();
    const amp = 1;
    const d = 1500 + Math.random() * 400;
    idle.current = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: -amp, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: amp * 0.3, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    idle.current.start();
  };

  const enter = async (delay = 0) => {
    pos.setValue({ x: 0, y: isPlayer ? size * 1.4 : -size * 1.4 });
    alpha.setValue(0);
    await run(
      Animated.parallel([
        Animated.timing(pos.y, { toValue: 0, duration: 750, delay, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
        Animated.timing(alpha, { toValue: 1, duration: 350, delay, useNativeDriver: true }),
      ]),
    );
  };

  useEffect(() => {
    if (!card.fainted) {
      startIdle();
      enter(enterDelay).then(() => onLanded?.());
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(aura, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(aura, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => {
      idle.current?.stop();
      pulse.stop();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    enter,
    lunge: async (dx, dy) => {
      idle.current?.stop();
      const n = Math.hypot(dx, dy) || 1;
      await run(
        Animated.parallel([
          Animated.timing(pos, { toValue: { x: (-dx / n) * 14, y: (-dy / n) * 14 }, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(scale, { toValue: 1.07, duration: 140, useNativeDriver: true }),
        ]),
      );
      await run(
        Animated.parallel([
          Animated.timing(pos, { toValue: { x: dx * 0.55, y: dy * 0.55 }, duration: 170, easing: Easing.in(Easing.poly(4)), useNativeDriver: true }),
          Animated.timing(scale, { toValue: 1.14, duration: 170, useNativeDriver: true }),
        ]),
      );
    },
    returnHome: () => {
      Animated.parallel([
        Animated.timing(pos, { toValue: { x: 0, y: 0 }, duration: 320, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 300, useNativeDriver: true }),
      ]).start(() => startIdle());
    },
    hurt: (fromDx, fromDy, power = 1) => {
      const n = Math.hypot(fromDx, fromDy) || 1;
      const d = Math.max(0.4, Math.min(2, power)) * 16;
      Animated.sequence([
        Animated.timing(pos, { toValue: { x: (-fromDx / n) * d, y: (-fromDy / n) * d }, duration: 60, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pos, { toValue: { x: 0, y: 0 }, duration: 340, easing: Easing.elastic(1.2), useNativeDriver: true }),
      ]).start();
      Animated.sequence([
        Animated.timing(hit, { toValue: 1, duration: 50, useNativeDriver: true }),
        Animated.timing(hit, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start();
      Animated.sequence([
        Animated.timing(squashX, { toValue: 1 + 0.1 * power, duration: 60, useNativeDriver: true }),
        Animated.timing(squashX, { toValue: 1, duration: 300, easing: Easing.out(Easing.back(2)), useNativeDriver: true }),
      ]).start();
    },
    defend: () => {
      shield.setValue(0);
      Animated.sequence([
        Animated.timing(shield, { toValue: 1, duration: 250, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }),
        Animated.delay(450),
        Animated.timing(shield, { toValue: 0, duration: 450, useNativeDriver: true }),
      ]).start();
      Animated.sequence([
        Animated.timing(squashX, { toValue: 1.06, duration: 150, useNativeDriver: true }),
        Animated.timing(squashX, { toValue: 1, duration: 400, useNativeDriver: true }),
      ]).start();
    },
    charge: async () => {
      idle.current?.stop();
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]).start();
      await run(Animated.timing(lift, { toValue: -size * 0.14, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: true }));
      await run(Animated.delay(120));
      Animated.timing(lift, { toValue: 0, duration: 260, easing: Easing.bounce, useNativeDriver: true }).start(() => startIdle());
    },
    ko: async () => {
      idle.current?.stop();
      await run(
        Animated.parallel([
          Animated.timing(rot, { toValue: isPlayer ? 1 : -1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(lift, { toValue: size * 0.12, duration: 700, easing: Easing.bounce, useNativeDriver: true }),
          Animated.timing(alpha, { toValue: 0.4, duration: 900, useNativeDriver: true }),
          Animated.timing(scale, { toValue: 0.92, duration: 900, useNativeDriver: true }),
        ]),
      );
    },
    victory: () => {
      idle.current?.stop();
      Animated.timing(scale, { toValue: 1.12, duration: 600, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();
      idle.current = Animated.loop(
        Animated.sequence([
          Animated.timing(lift, { toValue: -size * 0.1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(lift, { toValue: 0, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          Animated.delay(350),
        ]),
      );
      idle.current.start();
    },
    exit: async () => {
      idle.current?.stop();
      await run(
        Animated.parallel([
          Animated.timing(pos.x, { toValue: isPlayer ? -size : size, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          Animated.timing(alpha, { toValue: 0, duration: 260, useNativeDriver: true }),
        ]),
      );
    },
  }));

  const bobY = bob.interpolate({ inputRange: [-1, 1], outputRange: [-size * 0.03, size * 0.03] });
  const rotate = rot.interpolate({ inputRange: [-1, 1], outputRange: ['-24deg', '24deg'] });
  const squashY = squashX.interpolate({ inputRange: [0.5, 1.5], outputRange: [1.5, 0.5] });
  const auraOpacity = aura.interpolate({ inputRange: [0, 1], outputRange: [(profile?.auraAlpha ?? 0.4) * 0.8, (profile?.auraAlpha ?? 0.4) * 1.6] });
  const shieldScale = shield.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.05] });
  const art = cardArtSource(card);
  // Medidas fijas en dp: en Android una imagen sin ancho/alto propios se dibuja a su tamaño original
  const box = { position: 'absolute' as const, left: 0, top: 0, width: size, height: size };
  const medal = Math.round(size * 0.76);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.root,
        { left: x - size / 2, top: y - size / 2, width: size, height: size, opacity: alpha, transform: [{ translateX: pos.x }, { translateY: pos.y }, { scale }] },
      ]}
    >
      {/* Sombra y aro del elemento en el suelo */}
      <Image source={images.glow} fadeDuration={0} style={[styles.shadow, { width: size * 1.1, height: size * 0.3, left: -size * 0.05, top: size * 0.8 }]} />
      <Image source={images.ring} fadeDuration={0} style={[styles.floorRing, { width: size * 0.95, height: size * 0.27, left: size * 0.025, top: size * 0.815, tintColor: ec }]} />

      <Animated.View style={[styles.body, { opacity: dimmed ? 0.7 : 1, transform: [{ translateY: bobY }, { translateY: lift }, { rotate }, { scaleX: squashX }, { scaleY: squashY }] }]}>
        {layers ? (
          <>
            <Animated.Image source={layers.halo} fadeDuration={0} style={[box, { tintColor: auraColor, opacity: auraOpacity }]} />
            <Image source={layers.subject} fadeDuration={0} style={box} />
            <Animated.Image source={layers.subject} fadeDuration={0} style={[box, { tintColor: '#FF5A4A', opacity: hit }]} />
            <Animated.Image source={layers.subject} fadeDuration={0} style={[box, { tintColor: '#FFF4D0', opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0, 0.6] }) }]} />
          </>
        ) : (
          <View style={[styles.medallion, { borderColor: rc, width: medal, height: medal, borderRadius: medal / 2, left: (size - medal) / 2, top: (size - medal) / 2 }]}>
            {art && <Image source={art} fadeDuration={0} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width: medal - 6, height: medal - 6 }} />}
            <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#FF5A4A', opacity: hit.interpolate({ inputRange: [0, 1], outputRange: [0, 0.6] }) }]} />
          </View>
        )}
      </Animated.View>

      {/* Burbuja de escudo */}
      <Animated.Image
        source={images.glow}
        fadeDuration={0}
        style={[styles.shield, { width: size * 1.3, height: size * 1.3, left: -size * 0.15, top: -size * 0.15, opacity: shield.interpolate({ inputRange: [0, 1], outputRange: [0, 0.85] }), transform: [{ scale: shieldScale }] }]}
      />
      <Animated.Image
        source={images.ring}
        fadeDuration={0}
        style={[styles.shieldRing, { width: size * 1.05, height: size * 1.05, left: -size * 0.025, top: -size * 0.025, opacity: shield, transform: [{ scale: shieldScale }] }]}
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  root: { position: 'absolute' },
  shadow: { position: 'absolute', tintColor: '#000008', opacity: 0.62 },
  floorRing: { position: 'absolute', opacity: 0.55 },
  body: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  medallion: { position: 'absolute', borderWidth: 3, overflow: 'hidden', backgroundColor: '#0D081F' },
  shield: { position: 'absolute', tintColor: '#73BFFF' },
  shieldRing: { position: 'absolute', tintColor: '#BFE3FF' },
});
