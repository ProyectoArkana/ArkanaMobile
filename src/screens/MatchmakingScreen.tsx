// Búsqueda de rival (matchmaking.gd): radar mágico mientras busca y pantalla "VS" al encontrar partida.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../store/useAuthStore';
import { RootStackParamList } from '../navigation/types';
import { QUEUE_SOCKET_PATH, SOCKET_ORIGIN } from '../api/config';
import { ArkButton, ArkPanel, ArkText } from '../components/ui/Ark';
import { PulseRings, SpinRing } from '../components/ui/Decor';
import { useScreenBackground } from '../components/ui/CosmicBackground';
import { playMusic, sfx } from '../audio/sound';
import { buzzPattern } from '../audio/haptics';
import { colors, images } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Matchmaking'>;

interface MatchFoundPayload {
  matchId: string;
  opponent: { userId: string; username: string };
}

type Phase = 'connecting' | 'searching' | 'found' | 'error';

/* ------------------------------ Pantalla VS ------------------------------ */

const VersusSplash = ({ me, rival }: { me: string; rival: string }) => {
  const v = useRef(new Animated.Value(0)).current;
  const vs = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 450, easing: Easing.out(Easing.back(1.3)), useNativeDriver: true }),
      Animated.spring(vs, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true }),
    ]).start();
  }, [v, vs]);
  const left = v.interpolate({ inputRange: [0, 1], outputRange: [-400, 0] });
  const right = v.interpolate({ inputRange: [0, 1], outputRange: [400, 0] });
  const vsScale = vs.interpolate({ inputRange: [0, 1], outputRange: [3, 1] });
  return (
    <View style={styles.vsWrap}>
      <Animated.View style={{ transform: [{ translateX: left }] }}>
        <ArkPanel kind="violet" padding={16} style={styles.vsPanel}>
          <ArkText size={11} color={colors.muted}>
            TÚ
          </ArkText>
          <ArkText size={22} color={colors.text} outline={5} numberOfLines={1}>
            {me}
          </ArkText>
        </ArkPanel>
      </Animated.View>
      <View style={styles.vsCenter}>
        <View style={styles.vsRings}>
          <PulseRings size={240} color={colors.gold} count={3} />
        </View>
        <Animated.View style={{ opacity: vs, transform: [{ scale: vsScale }] }}>
          <ArkText size={64} color={colors.gold} outline={10}>
            VS
          </ArkText>
        </Animated.View>
      </View>
      <Animated.View style={{ transform: [{ translateX: right }] }}>
        <ArkPanel kind="gold" padding={16} style={[styles.vsPanel, styles.vsRight]}>
          <ArkText size={11} color={colors.muted} align="right">
            RIVAL
          </ArkText>
          <ArkText size={22} color={colors.danger} outline={5} numberOfLines={1} align="right">
            {rival}
          </ArkText>
        </ArkPanel>
      </Animated.View>
    </View>
  );
};

/* ------------------------------ Pantalla ------------------------------ */

export const MatchmakingScreen = () => {
  const navigation = useNavigation<Nav>();
  const user = useAuthStore((state) => state.user);
  const [phase, setPhase] = useState<Phase>('connecting');
  const [message, setMessage] = useState<string>('Conectando al servidor...');
  const [inQueue, setInQueue] = useState<number | null>(null);
  const [rival, setRival] = useState<string>('');
  const [seconds, setSeconds] = useState(0);
  const socketRef = useRef<Socket | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useScreenBackground('menu');

  const username = user?.username;

  useEffect(() => {
    playMusic('menu');
  }, []);

  // Cronómetro de búsqueda
  useEffect(() => {
    if (phase !== 'searching') return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  useEffect(() => {
    // La identidad la valida el servidor con el JWT; la app no manda userId/username
    const token = useAuthStore.getState().token;
    if (!token) {
      setPhase('error');
      setMessage('No hay sesión de usuario.\nCierra sesión y vuelve a iniciar.');
      return;
    }

    const socket = io(SOCKET_ORIGIN, {
      path: QUEUE_SOCKET_PATH,
      auth: { token },
      transports: ['websocket'],
      timeout: 5000,
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;

    // Conexión exitosa (también se dispara tras una reconexión)
    socket.on('connect', () => {
      setPhase('searching');
      setMessage('Buscando un rival digno...');
      socket.emit('join_queue');
    });

    // El servidor confirma que estamos en la cola
    socket.on('queue_joined', (data: { playersInQueue: number }) => {
      setInQueue(data.playersInQueue);
    });

    // El servidor rechazó la búsqueda (por ejemplo, cuenta duplicada)
    socket.on('queue_error', (data: { message: string }) => {
      setPhase('error');
      setMessage(data.message);
      socket.disconnect();
    });

    // ¡Oponente encontrado!
    socket.on('match_found', (data: MatchFoundPayload) => {
      setPhase('found');
      setRival(data.opponent.username);
      sfx('special', -3);
      setTimeout(() => sfx('turn', -4), 450);
      buzzPattern([0, 40, 80, 60]);
      socket.disconnect();

      timeoutRef.current = setTimeout(() => {
        navigation.replace('MatchScreen', {
          matchId: data.matchId,
          opponent: data.opponent,
        });
      }, 2200);
    });

    socket.on('connect_error', (error) => {
      setPhase('error');
      setMessage(
        error.message === 'unauthorized'
          ? 'Sesión inválida.\nCierra sesión y vuelve a iniciar.'
          : `No se pudo conectar al servidor.\n${error.message}`,
      );
    });

    // Limpieza: al salir de la pantalla se cancela la búsqueda
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [username, navigation]);

  const handleCancel = () => {
    socketRef.current?.disconnect();
    navigation.goBack();
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  if (phase === 'found') {
    return (
      <SafeAreaView style={styles.flex}>
        <VersusSplash me={username ?? 'Tú'} rival={rival} />
        <ArkText size={16} color={colors.gold} outline={4} align="center" style={styles.found}>
          ¡RIVAL ENCONTRADO!
        </ArkText>
      </SafeAreaView>
    );
  }

  const searching = phase === 'searching';
  return (
    <SafeAreaView style={styles.flex}>
      <View style={styles.center}>
        <View style={styles.radar}>
          <View style={styles.layer}>
            <PulseRings size={320} color={phase === 'error' ? colors.danger : colors.violet} count={searching ? 4 : 2} active={phase !== 'error'} />
          </View>
          <View style={styles.layer}>
            <SpinRing size={230} duration={searching ? 4000 : 14000} />
          </View>
          <View style={styles.layer}>
            <SpinRing size={170} color={colors.violet} duration={searching ? 6500 : 16000} />
          </View>
          <Image source={images.emblem} fadeDuration={0} style={styles.emblem} />
        </View>

        <ArkText size={22} color={phase === 'error' ? colors.danger : colors.gold} outline={5} align="center" style={styles.title}>
          {phase === 'error' ? 'SIN CONEXIÓN' : searching ? 'BUSCANDO RIVAL' : 'CONECTANDO…'}
        </ArkText>
        {searching && (
          <ArkText size={34} color={colors.text} outline={5} align="center">
            {mm}:{ss}
          </ArkText>
        )}
        <ArkText size={13} color={colors.muted} bold={false} align="center" style={styles.message}>
          {message}
        </ArkText>
        {searching && inQueue !== null && (
          <ArkPanel kind="violet" padding={10} style={styles.queue}>
            <ArkText size={12} color={colors.text} align="center">
              Invocadores en cola: <ArkText size={12} color={colors.gold}>{inQueue}</ArkText>
            </ArkText>
          </ArkPanel>
        )}
      </View>

      <ArkButton title={phase === 'error' ? 'VOLVER' : 'CANCELAR BÚSQUEDA'} kind="crimson" onPress={handleCancel} style={styles.cancel} />
      <ArkText size={9} color={colors.muted} bold={false} align="center" style={styles.server}>
        Servidor: {SOCKET_ORIGIN}
      </ArkText>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  radar: { width: 320, height: 320, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  layer: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  emblem: { width: 130, height: 130 },
  title: { letterSpacing: 3, marginBottom: 4 },
  message: { marginTop: 6, lineHeight: 19 },
  queue: { marginTop: 14, minWidth: 220 },
  cancel: { marginHorizontal: 40, marginBottom: 6 },
  server: { marginBottom: 10, opacity: 0.6 },
  vsWrap: { flex: 1, justifyContent: 'center', padding: 20 },
  vsPanel: { width: 260 },
  vsRight: { alignSelf: 'flex-end' },
  vsCenter: { height: 180, alignItems: 'center', justifyContent: 'center' },
  vsRings: { position: 'absolute' },
  found: { marginBottom: 40, letterSpacing: 3 },
});
