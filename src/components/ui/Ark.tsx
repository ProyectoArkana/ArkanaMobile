// Kit de interfaz de Arkana (ArkUI de Godot): textos, botones, paneles, divisores y barras.
import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  ImageStyle,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { buttons, ButtonKind, colors, fonts, images, textOutline, withAlpha } from '../../theme';
import { sfx } from '../../audio/sound';
import { buzz } from '../../audio/haptics';
import { NineSlice } from './NineSlice';

/* -------------------------------- Texto -------------------------------- */

type ArkTextProps = TextProps & {
  size?: number;
  color?: string;
  bold?: boolean;
  outline?: number;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
};

/** ArkUI.label: serif con contorno oscuro */
export const ArkText = ({ size = 16, color = colors.text, bold = true, outline = 0, align, style, ...rest }: ArkTextProps) => (
  <Text
    {...rest}
    style={[
      { fontSize: size, color, fontFamily: bold ? fonts.serifBold : fonts.serif, textAlign: align },
      outline > 0 && textOutline(outline),
      style,
    ]}
  />
);

/** Título dorado grande con brillo */
export const ArkTitle = ({ children, size = 26, style }: { children: React.ReactNode; size?: number; style?: StyleProp<TextStyle> }) => (
  <ArkText size={size} color={colors.gold} outline={5} align="center" style={[{ letterSpacing: 1.5 }, style]}>
    {children}
  </ArkText>
);

/** ArkUI.divider */
export const Divider = ({ width = 260, style }: { width?: number; style?: StyleProp<ImageStyle> }) => (
  <Image source={images.divider} fadeDuration={0} style={[{ width, height: (width * 28) / 520, alignSelf: 'center' }, style]} />
);

/* -------------------------------- Panel -------------------------------- */

/** ArkUI.panel_box("gold" | "violet") */
export const ArkPanel = ({
  kind = 'violet',
  style,
  padding = 16,
  children,
}: {
  kind?: 'gold' | 'violet';
  style?: StyleProp<ViewStyle>;
  padding?: number;
  children?: React.ReactNode;
}) => (
  <NineSlice
    source={kind === 'gold' ? images.panelGold : images.panelViolet}
    texW={256}
    texH={256}
    cap={30}
    capDp={16}
    style={[{ padding }, style]}
  >
    {children}
  </NineSlice>
);

/* -------------------------------- Botón -------------------------------- */

interface ArkButtonProps {
  title: string;
  subtitle?: string;
  kind?: ButtonKind;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  /** Entrada deslizándose desde la derecha (como el menú principal de Godot) */
  enterDelay?: number;
  /** Brillo pulsante para la acción principal */
  pulse?: boolean;
  silent?: boolean;
}

const SIZES = {
  sm: { h: 36, font: 12, cap: 12 },
  md: { h: 50, font: 15, cap: 16 },
  lg: { h: 62, font: 18, cap: 18 },
};

export const ArkButton = ({
  title,
  subtitle,
  kind = 'violet',
  onPress,
  disabled,
  loading,
  size = 'md',
  style,
  enterDelay,
  pulse,
  silent,
}: ArkButtonProps) => {
  const scale = useRef(new Animated.Value(1)).current;
  const enter = useRef(new Animated.Value(enterDelay !== undefined ? 0 : 1)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const [pressed, setPressed] = React.useState(false);
  const s = SIZES[size];
  const off = disabled || loading;

  useEffect(() => {
    if (enterDelay === undefined) return;
    Animated.timing(enter, { toValue: 1, duration: 600, delay: enterDelay, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
  }, [enter, enterDelay]);

  useEffect(() => {
    if (!pulse || off) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, off, glow]);

  const to = (v: number, d: number) =>
    Animated.timing(scale, { toValue: v, duration: d, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();

  const tex = buttons[kind][off ? 'disabled' : pressed ? 'pressed' : 'normal'];
  const translateX = enter.interpolate({ inputRange: [0, 1], outputRange: [260, 0] });

  return (
    <Animated.View style={[{ opacity: enter, transform: [{ translateX }, { scale }] }, style]}>
      {pulse && !off && (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: 14, opacity: glow, boxShadow: `0 0 18px ${withAlpha(kind === 'gold' ? colors.gold : colors.violet, 0.9)}` },
          ]}
        />
      )}
      <Pressable
        disabled={off}
        onPressIn={() => {
          setPressed(true);
          to(0.95, 60);
        }}
        onPressOut={() => {
          setPressed(false);
          to(1, 120);
        }}
        onPress={() => {
          if (!silent) sfx('click', -3);
          buzz(10);
          onPress?.();
        }}
      >
        <NineSlice source={tex} texW={300} texH={100} cap={34} capDp={s.cap} style={[styles.btn, { minHeight: subtitle ? s.h + 12 : s.h }]}>
          {loading ? (
            <ActivityIndicator color={colors.gold} />
          ) : (
            <>
              <Text
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={[styles.btnText, textOutline(4), { fontSize: s.font, color: off ? '#8C8597' : '#FFF2D1' }]}
              >
                {title}
              </Text>
              {!!subtitle && (
                <Text numberOfLines={1} style={[styles.btnSub, textOutline(3), { color: off ? '#77708A' : '#FFE1A0' }]}>
                  {subtitle}
                </Text>
              )}
            </>
          )}
        </NineSlice>
      </Pressable>
    </Animated.View>
  );
};

/* -------------------------------- Input -------------------------------- */

export const ArkInput = (props: TextInputProps & { label?: string }) => {
  const [focus, setFocus] = React.useState(false);
  return (
    <View style={styles.inputWrap}>
      {!!props.label && (
        <ArkText size={12} color={colors.muted} style={styles.inputLabel}>
          {props.label.toUpperCase()}
        </ArkText>
      )}
      <TextInput
        placeholderTextColor={withAlpha(colors.muted, 0.6)}
        {...props}
        onFocus={(e) => {
          setFocus(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          props.onBlur?.(e);
        }}
        style={[
          styles.input,
          focus && { borderColor: colors.gold, boxShadow: `0 0 10px ${withAlpha(colors.gold, 0.35)}` },
          props.style,
        ]}
      />
    </View>
  );
};

/* -------------------------------- Barra -------------------------------- */

/** ArkUI.style_bar con barra "fantasma" que baja despacio tras un golpe */
export const ArkBar = ({
  value,
  max,
  color,
  height = 14,
  label,
  style,
}: {
  value: number;
  max: number;
  color?: string;
  height?: number;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) => {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const fill = useRef(new Animated.Value(ratio)).current;
  const ghost = useRef(new Animated.Value(ratio)).current;
  useEffect(() => {
    Animated.timing(fill, { toValue: ratio, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    Animated.timing(ghost, { toValue: ratio, duration: 700, delay: 280, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start();
  }, [ratio, fill, ghost]);
  const c = color ?? (ratio > 0.5 ? colors.good : ratio > 0.25 ? colors.gold : colors.danger);
  const w = (v: Animated.Value) => v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={[styles.barBg, { height, borderRadius: height / 2 }, style]}>
      <Animated.View style={[styles.barFill, { width: w(ghost), backgroundColor: 'rgba(255,240,200,0.55)', borderRadius: height / 2 }]} />
      <Animated.View style={[styles.barFill, { width: w(fill), backgroundColor: c, borderRadius: height / 2 }]}>
        <View style={[styles.barShine, { height: height * 0.4, borderRadius: height / 2 }]} />
      </Animated.View>
      {!!label && (
        <View style={[StyleSheet.absoluteFill, styles.barLabel]}>
          <ArkText size={Math.max(9, height * 0.72)} color="#fff" outline={3} align="center">
            {label}
          </ArkText>
        </View>
      )}
    </View>
  );
};

/* ------------------------------ Escudo ------------------------------ */

/** Escudo universal (2 por partida). Lleno = disponible. */
export const ShieldPips = ({ count, max, size = 18 }: { count: number; max: number; size?: number }) => (
  <View style={{ flexDirection: 'row', gap: 4 }}>
    {Array.from({ length: max }).map((_, i) => {
      const on = i < count;
      return (
        <View
          key={i}
          style={{
            width: size,
            height: size * 1.15,
            borderTopLeftRadius: size * 0.2,
            borderTopRightRadius: size * 0.2,
            borderBottomLeftRadius: size * 0.6,
            borderBottomRightRadius: size * 0.6,
            borderWidth: 2,
            borderColor: on ? '#9BD3FF' : 'rgba(155,211,255,0.3)',
            backgroundColor: on ? 'rgba(80,150,255,0.55)' : 'rgba(10,10,30,0.6)',
            boxShadow: on ? '0 0 8px rgba(110,180,255,0.9)' : undefined,
          }}
        />
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  btn: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 6 },
  btnText: { fontFamily: fonts.serifBold, textAlign: 'center', letterSpacing: 1 },
  btnSub: { fontFamily: fonts.serif, fontSize: 11, marginTop: 1 },
  inputWrap: { marginBottom: 12 },
  inputLabel: { marginBottom: 4, marginLeft: 4, letterSpacing: 1 },
  input: {
    backgroundColor: 'rgba(8,3,23,0.85)',
    borderWidth: 2,
    borderColor: withAlpha(colors.violet, 0.55),
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: colors.text,
    fontFamily: fonts.serif,
    fontSize: 15,
  },
  barBg: { backgroundColor: 'rgba(15,8,36,0.95)', borderWidth: 2, borderColor: 'rgba(140,107,46,0.9)', overflow: 'hidden', justifyContent: 'center' },
  barFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  barLabel: { justifyContent: 'center' },
  barShine: { marginTop: 1, marginHorizontal: 3, backgroundColor: 'rgba(255,255,255,0.28)' },
});
