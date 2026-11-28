// Efectos del escenario (ArkFX de Godot): flash, ring, slash, burst y float_text.
// Capa imperativa: el director de combate los dispara con ref.current.flash(...), etc.
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { images, fonts, textOutline } from '../../theme';

export interface FxApi {
  flash: (x: number, y: number, color: string, size?: number, dur?: number) => void;
  ring: (x: number, y: number, color: string, size?: number, dur?: number) => void;
  slash: (x: number, y: number, color: string, angle?: number, length?: number, dur?: number) => void;
  burst: (x: number, y: number, color: string, amount?: number, speed?: number) => void;
  text: (x: number, y: number, text: string, color: string, size?: number, rise?: number, dur?: number) => void;
}

type Item =
  | { id: number; kind: 'flash' | 'ring'; x: number; y: number; color: string; size: number; dur: number }
  | { id: number; kind: 'slash'; x: number; y: number; color: string; angle: number; length: number; dur: number }
  | { id: number; kind: 'burst'; x: number; y: number; color: string; amount: number; speed: number }
  | { id: number; kind: 'text'; x: number; y: number; text: string; color: string; size: number; rise: number; dur: number };

// Omit que respeta cada variante de la unión (Omit normal la aplana y pierde los campos propios)
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type NewItem = DistOmit<Item, 'id'>;

const useOnce = (dur: number, onDone: () => void, easing = Easing.out(Easing.quad)) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: dur, easing, useNativeDriver: true }).start(() => onDone());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
};

const Glow = ({ it, done }: { it: Extract<Item, { kind: 'flash' | 'ring' }>; done: () => void }) => {
  const v = useOnce(it.dur, done);
  const ring = it.kind === 'ring';
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: ring ? [0.2, 1] : [0.4, 1.1] });
  const opacity = v.interpolate({ inputRange: [0, 0.15, 1], outputRange: ring ? [0, 0.95, 0] : [0, 1, 0] });
  return (
    <Animated.Image
      source={ring ? images.ring : images.glow}
      fadeDuration={0}
      style={{
        position: 'absolute',
        left: it.x - it.size / 2,
        top: it.y - it.size / 2,
        width: it.size,
        height: it.size,
        tintColor: it.color,
        opacity,
        transform: [{ scale }],
      }}
    />
  );
};

const Slash = ({ it, done }: { it: Extract<Item, { kind: 'slash' }>; done: () => void }) => {
  const v = useOnce(it.dur, done);
  const scaleX = v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.1, 1, 1.15] });
  const opacity = v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] });
  const h = it.length / 4;
  return (
    <Animated.Image
      source={images.streak}
      fadeDuration={0}
      style={{
        position: 'absolute',
        left: it.x - it.length / 2,
        top: it.y - h / 2,
        width: it.length,
        height: h,
        tintColor: it.color,
        opacity,
        transform: [{ rotate: `${it.angle}deg` }, { scaleX }],
      }}
    />
  );
};

const Burst = ({ it, done }: { it: Extract<Item, { kind: 'burst' }>; done: () => void }) => {
  const v = useOnce(650, done, Easing.out(Easing.cubic));
  const parts = useMemo(
    () =>
      Array.from({ length: it.amount }, (_, i) => {
        const a = (i / it.amount) * Math.PI * 2 + Math.random() * 0.5;
        const d = it.speed * (0.45 + Math.random() * 0.55);
        return { dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: 8 + Math.random() * 14 };
      }),
    [it.amount, it.speed],
  );
  const opacity = v.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 0] });
  return (
    <>
      {parts.map((p, i) => (
        <Animated.Image
          key={i}
          source={images.spark}
          fadeDuration={0}
          style={{
            position: 'absolute',
            left: it.x - p.s / 2,
            top: it.y - p.s / 2,
            width: p.s,
            height: p.s,
            tintColor: it.color,
            opacity,
            transform: [
              { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] }) },
            ],
          }}
        />
      ))}
    </>
  );
};

const FloatText = ({ it, done }: { it: Extract<Item, { kind: 'text' }>; done: () => void }) => {
  const v = useOnce(it.dur, done, Easing.out(Easing.quad));
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [0, -it.rise] });
  const scale = v.interpolate({ inputRange: [0, 0.12, 0.25, 1], outputRange: [0.4, 1.25, 1, 1] });
  const opacity = v.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.Text
      style={[
        {
          position: 'absolute',
          left: it.x - 150,
          top: it.y - it.size / 2,
          width: 300,
          textAlign: 'center',
          fontFamily: fonts.serifBold,
          fontSize: it.size,
          color: it.color,
          opacity,
          transform: [{ translateY }, { scale }],
        },
        textOutline(6),
      ]}
    >
      {it.text}
    </Animated.Text>
  );
};

export const FxLayer = forwardRef<FxApi>((_props, ref) => {
  const [items, setItems] = useState<Item[]>([]);
  const seq = useRef(0);
  const add = useCallback((it: NewItem) => {
    const id = ++seq.current;
    setItems((prev) => [...prev, { ...it, id } as Item]);
  }, []);
  const remove = useCallback((id: number) => setItems((prev) => prev.filter((i) => i.id !== id)), []);

  useImperativeHandle(
    ref,
    () => ({
      flash: (x, y, color, size = 220, dur = 350) => add({ kind: 'flash', x, y, color, size, dur }),
      ring: (x, y, color, size = 240, dur = 550) => add({ kind: 'ring', x, y, color, size, dur }),
      slash: (x, y, color, angle = -35, length = 230, dur = 280) => add({ kind: 'slash', x, y, color, angle, length, dur }),
      burst: (x, y, color, amount = 18, speed = 120) => add({ kind: 'burst', x, y, color, amount, speed }),
      text: (x, y, text, color, size = 34, rise = 60, dur = 1100) => add({ kind: 'text', x, y, text, color, size, rise, dur }),
    }),
    [add],
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {items.map((it) => {
        const done = () => remove(it.id);
        switch (it.kind) {
          case 'flash':
          case 'ring':
            return <Glow key={it.id} it={it} done={done} />;
          case 'slash':
            return <Slash key={it.id} it={it} done={done} />;
          case 'burst':
            return <Burst key={it.id} it={it} done={done} />;
          case 'text':
            return <FloatText key={it.id} it={it} done={done} />;
        }
      })}
    </View>
  );
});
