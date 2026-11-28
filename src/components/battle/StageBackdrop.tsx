// Arena de combate (stage_backdrop.gd): suelo en perspectiva con aro de runas que gira, brillo que
// respira y haces de luz. Puramente decorativo.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse } from 'react-native-svg';
import { images } from '../../theme';

const RUNES = 16;

export const StageBackdrop = ({ width, height, cy }: { width: number; height: number; cy: number }) => {
  const spin = useRef(new Animated.Value(0)).current;
  const breath = useRef(new Animated.Value(0)).current;
  const beams = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const s = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 78000, easing: Easing.linear, useNativeDriver: true }));
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const bl = beams.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 1300),
          Animated.timing(v, { toValue: 1, duration: 4400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 4400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]),
      ),
    );
    s.start();
    b.start();
    bl.forEach((l) => l.start());
    return () => {
      s.stop();
      b.stop();
      bl.forEach((l) => l.stop());
    };
  }, [spin, breath, beams]);

  const rx = width * 0.56;
  const ry = rx * 0.47;
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const R = rx * 0.89; // radio del aro de runas antes de aplastarlo

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Haces de luz */}
      {beams.map((v, i) => (
        <Animated.Image
          key={i}
          source={images.streak}
          fadeDuration={0}
          style={{
            position: 'absolute',
            left: width * (0.21 + i * 0.29) - height * 0.45,
            top: height * 0.1,
            width: height * 0.9,
            height: width * 0.22,
            tintColor: '#B3BFFF',
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.03, 0.14] }),
            transform: [{ rotate: `${76 + i * 14}deg` }],
          }}
        />
      ))}

      {/* Suelo */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Ellipse cx={width / 2} cy={cy} rx={rx} ry={ry} fill="rgba(8,5,26,0.55)" />
        <Ellipse cx={width / 2} cy={cy} rx={rx} ry={ry} fill="none" stroke="rgba(89,64,178,0.45)" strokeWidth={2.5} />
        <Ellipse cx={width / 2} cy={cy} rx={rx * 0.55} ry={ry * 0.55} fill="none" stroke="rgba(89,64,178,0.25)" strokeWidth={1.5} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: breath }]}>
        <Svg width={width} height={height}>
          <Ellipse cx={width / 2} cy={cy} rx={rx * 0.77} ry={ry * 0.77} fill="none" stroke="rgba(255,217,128,0.35)" strokeWidth={2} />
          <Ellipse cx={width / 2} cy={cy} rx={rx} ry={ry} fill="none" stroke="rgba(140,110,255,0.4)" strokeWidth={3} />
        </Svg>
      </Animated.View>

      {/* Aro de runas que gira (círculo aplastado para la perspectiva) */}
      <View style={{ position: 'absolute', left: width / 2 - R, top: cy - R, width: R * 2, height: R * 2, transform: [{ scaleY: ry / rx }] }}>
        <Animated.View style={{ width: R * 2, height: R * 2, transform: [{ rotate }] }}>
          <Svg width={R * 2} height={R * 2}>
            {Array.from({ length: RUNES }).map((_, i) => {
              const a = (Math.PI * 2 * i) / RUNES;
              return <Circle key={i} cx={R + Math.cos(a) * R} cy={R + Math.sin(a) * R} r={i % 2 ? 2.5 : 3.5} fill="rgba(255,217,128,0.55)" />;
            })}
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
};
