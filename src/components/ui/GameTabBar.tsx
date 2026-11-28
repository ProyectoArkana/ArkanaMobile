// Barra inferior con estilo de juego: placa violeta, iconos dorados y emblema central de la Arena.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { colors, images, withAlpha } from '../../theme';
import { sfx } from '../../audio/sound';
import { ArkText } from './Ark';
import { NineSlice } from './NineSlice';

const Icon = ({ name, color }: { name: string; color: string }) => {
  if (name === 'Gallery') {
    return (
      <Svg width={26} height={26} viewBox="0 0 26 26">
        <Rect x={3} y={5} width={13} height={17} rx={2} stroke={color} strokeWidth={2} fill="none" transform="rotate(-10 9 13)" />
        <Rect x={10} y={4} width={13} height={17} rx={2} stroke={color} strokeWidth={2} fill={withAlpha(color, 0.2)} transform="rotate(8 16 12)" />
      </Svg>
    );
  }
  return (
    <Svg width={26} height={26} viewBox="0 0 26 26">
      <Circle cx={13} cy={9} r={5} stroke={color} strokeWidth={2} fill={withAlpha(color, 0.2)} />
      <Path d="M4 23c1.5-5 5-7 9-7s7.5 2 9 7" stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
    </Svg>
  );
};

const LABELS: Record<string, string> = { Gallery: 'COLECCIÓN', Arena: 'ARENA', Profile: 'PERFIL' };

const Emblem = ({ focused }: { focused: boolean }) => {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 12000, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View style={[styles.emblem, focused && styles.emblemOn]}>
      <Animated.Image source={images.ring} fadeDuration={0} style={[styles.emblemRing, { transform: [{ rotate }] }]} />
      <Image source={images.emblem} fadeDuration={0} style={styles.emblemIcon} />
    </View>
  );
};

export const GameTabBar = ({ state, navigation }: BottomTabBarProps) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      <NineSlice source={images.panelViolet} texW={256} texH={256} cap={30} capDp={14} style={styles.bar}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const color = focused ? colors.gold : colors.muted;
          const onPress = () => {
            const ev = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !ev.defaultPrevented) {
              sfx('card_select', -8);
              navigation.navigate(route.name as never);
            }
          };
          const center = route.name === 'Arena';
          return (
            <Pressable key={route.key} onPress={onPress} style={styles.item} hitSlop={6}>
              {center ? <Emblem focused={focused} /> : <Icon name={route.name} color={color} />}
              <ArkText size={10} color={color} outline={2} style={[styles.label, center && styles.centerLabel]}>
                {LABELS[route.name] ?? route.name}
              </ArkText>
            </Pressable>
          );
        })}
      </NineSlice>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10 },
  bar: { flexDirection: 'row', height: 64, alignItems: 'center', paddingHorizontal: 8 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 3, letterSpacing: 1 },
  centerLabel: { marginTop: 0 },
  emblem: {
    width: 64,
    height: 64,
    marginTop: -30,
    borderRadius: 32,
    backgroundColor: colors.cardBg,
    borderWidth: 2,
    borderColor: withAlpha(colors.gold, 0.6),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  emblemOn: { borderColor: colors.gold, boxShadow: `0 0 16px ${withAlpha(colors.gold, 0.7)}` },
  emblemRing: { position: 'absolute', width: 64, height: 64, tintColor: colors.gold, opacity: 0.55 },
  emblemIcon: { width: 54, height: 54, borderRadius: 27 },
});
