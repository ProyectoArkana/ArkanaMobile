// Cintillo de anuncio (_announce de battle_scene.gd), confirmación con estilo de juego y
// pantalla de resultado (_show_result).
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, StyleSheet, View } from 'react-native';
import { colors } from '../../theme';
import { ArkButton, ArkPanel, ArkText, Divider } from '../ui/Ark';
import { PulseRings } from '../ui/Decor';

/* ------------------------------ Anuncio ------------------------------ */

export interface AnnounceState {
  key: number;
  text: string;
  color: string;
  size: number;
  hold: number;
}

export const Announce = ({ a }: { a: AnnounceState | null }) => {
  const strip = useRef(new Animated.Value(0)).current;
  const txt = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!a) return;
    strip.setValue(0);
    txt.setValue(0);
    Animated.sequence([
      Animated.parallel([
        Animated.timing(strip, { toValue: 1, duration: 160, useNativeDriver: true }),
        Animated.timing(txt, { toValue: 1, duration: 220, easing: Easing.out(Easing.back(2)), useNativeDriver: true }),
      ]),
      Animated.delay(a.hold),
      Animated.parallel([
        Animated.timing(strip, { toValue: 2, duration: 220, useNativeDriver: true }),
        Animated.timing(txt, { toValue: 2, duration: 220, useNativeDriver: true }),
      ]),
    ]).start();
  }, [a, strip, txt]);
  if (!a) return null;
  const scaleY = strip.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 1, 1] });
  const opacity = strip.interpolate({ inputRange: [0, 1, 2], outputRange: [1, 1, 0] });
  const scale = txt.interpolate({ inputRange: [0, 1, 2], outputRange: [1.5, 1, 1.08] });
  return (
    <Animated.View pointerEvents="none" style={[styles.strip, { opacity, transform: [{ scaleY }] }]}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <ArkText size={a.size} color={a.color} outline={9} align="center" style={styles.stripText}>
          {a.text}
        </ArkText>
      </Animated.View>
    </Animated.View>
  );
};

/* ------------------------------ Confirmación ------------------------------ */

export const ConfirmModal = ({
  visible,
  title,
  message,
  confirmText,
  danger,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmText: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) => (
  <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
    <View style={styles.backdrop}>
      <ArkPanel kind={danger ? 'violet' : 'gold'} padding={20} style={styles.modal}>
        <ArkText size={20} color={danger ? colors.danger : colors.gold} outline={5} align="center">
          {title}
        </ArkText>
        <Divider width={180} style={styles.divider} />
        <ArkText size={14} color={colors.text} bold={false} align="center" style={styles.msg}>
          {message}
        </ArkText>
        <View style={styles.row}>
          <ArkButton title="CANCELAR" kind="violet" onPress={onCancel} style={styles.flex} />
          <ArkButton title={confirmText} kind={danger ? 'crimson' : 'gold'} onPress={onConfirm} style={styles.flex} />
        </View>
      </ArkPanel>
    </View>
  </Modal>
);

/* ------------------------------ Resultado ------------------------------ */

export const ResultOverlay = ({
  visible,
  cancelled,
  won,
  message,
  stats,
  onMenu,
  onRematch,
}: {
  visible: boolean;
  cancelled: boolean;
  won: boolean;
  message: string;
  stats: string;
  onMenu: () => void;
  onRematch: () => void;
}) => {
  const v = useRef(new Animated.Value(0)).current;
  const title = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) return;
    v.setValue(0);
    title.setValue(0);
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 350, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
      Animated.spring(title, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }),
    ]).start();
  }, [visible, v, title]);
  const t = cancelled ? 'CANCELADA' : won ? '¡VICTORIA!' : 'DERROTA';
  const c = cancelled ? colors.muted : won ? colors.gold : colors.danger;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onMenu}>
      <View style={styles.backdrop}>
        {won && !cancelled && (
          <View style={styles.rings} pointerEvents="none">
            <PulseRings size={420} color={colors.gold} count={4} />
          </View>
        )}
        <Animated.View style={[styles.result, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }]}>
          <ArkPanel kind={won && !cancelled ? 'gold' : 'violet'} padding={22}>
            <Animated.View style={{ transform: [{ scale: title.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}>
              <ArkText size={44} color={c} outline={10} align="center">
                {t}
              </ArkText>
            </Animated.View>
            <ArkText size={15} color={colors.text} bold={false} align="center" style={styles.msg}>
              {message}
            </ArkText>
            <Divider width={220} style={styles.divider} />
            <ArkText size={12} color={colors.muted} align="center">
              {stats}
            </ArkText>
            <ArkButton title="BUSCAR OTRA PARTIDA" kind="gold" size="lg" pulse onPress={onRematch} style={styles.btn} />
            <ArkButton title="MENÚ PRINCIPAL" kind="violet" onPress={onMenu} style={styles.btnSm} />
          </ArkPanel>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  strip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '42%',
    height: 92,
    backgroundColor: 'rgba(5,0,20,0.72)',
    justifyContent: 'center',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(242,204,107,0.5)',
  },
  stripText: { letterSpacing: 3 },
  backdrop: { flex: 1, backgroundColor: 'rgba(3,0,12,0.82)', justifyContent: 'center', padding: 24 },
  modal: { width: '100%' },
  divider: { marginVertical: 10 },
  msg: { marginTop: 6, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 10, marginTop: 18 },
  flex: { flex: 1 },
  rings: { position: 'absolute', alignSelf: 'center' },
  result: { width: '100%' },
  btn: { marginTop: 18 },
  btnSm: { marginTop: 10 },
});
