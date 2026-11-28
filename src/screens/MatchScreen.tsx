import React, { useCallback, useEffect } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackParamList } from '../navigation/types';
import { useMatchSocket } from '../hooks/useMatchSocket';
import { PicksPhase } from './match/PickPhase';
import { BattlePhase } from './match/BattlePhase';
import { ArkButton, ArkText } from '../components/ui/Ark';
import { PulseRings, SpinRing } from '../components/ui/Decor';
import { useScreenBackground } from '../components/ui/CosmicBackground';
import { colors } from '../theme';

export const MatchScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'MatchScreen'>>();
  const { matchId, opponent } = route.params;
  useScreenBackground('battle');

  const { view, connected, fatalError, error, clearError, submitPicks, sendAction, forfeit } = useMatchSocket(matchId);

  const opponentName = view?.opponent?.username ?? opponent.username;

  // Vuelve al menú y limpia el historial para no poder regresar a la partida
  const exitToMenu = useCallback(() => {
    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  }, [navigation]);

  // Revancha: menú de fondo y directo a buscar otra partida
  const rematch = useCallback(() => {
    navigation.reset({ index: 1, routes: [{ name: 'Main' }, { name: 'Matchmaking' }] });
  }, [navigation]);

  // El botón "atrás" de Android no saca al jugador de la partida
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  // Los avisos de error desaparecen solos
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(clearError, 3500);
    return () => clearTimeout(timer);
  }, [error, clearError]);

  let content: React.ReactNode;
  if (!view) {
    content = (
      <SafeAreaView style={[styles.root, styles.center]}>
        {!fatalError && (
          <View style={styles.radar}>
            <View style={styles.layer}>
              <PulseRings size={200} />
            </View>
            <SpinRing size={120} duration={4000} />
          </View>
        )}
        <ArkText size={16} color={fatalError ? colors.danger : colors.gold} outline={4} align="center">
          {fatalError ?? 'ENTRANDO A LA ARENA…'}
        </ArkText>
        <ArkButton title="VOLVER AL MENÚ" kind="violet" onPress={exitToMenu} style={styles.menuBtn} />
      </SafeAreaView>
    );
  } else if (view.status === 'PICKING') {
    content = <PicksPhase view={view} opponentName={opponentName} errorKey={error?.key ?? 0} onSubmit={submitPicks} onLeave={forfeit} />;
  } else {
    content = (
      <BattlePhase view={view} opponentName={opponentName} onAction={sendAction} onForfeit={forfeit} onExit={exitToMenu} onRematch={rematch} />
    );
  }

  return (
    <View style={styles.root}>
      {content}
      {view && !connected && (
        <View style={[styles.toast, styles.toastWarn]} pointerEvents="none">
          <ArkText size={13} color="#2A1A00" align="center">
            Reconectando con el servidor…
          </ArkText>
        </View>
      )}
      {error && (
        <View style={[styles.toast, styles.toastError]} pointerEvents="none">
          <ArkText size={13} color="#fff" outline={2} align="center">
            {error.message}
          </ArkText>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  radar: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  layer: { position: 'absolute' },
  menuBtn: { marginTop: 28, width: 230 },
  toast: { position: 'absolute', left: 16, right: 16, top: 50, borderRadius: 10, padding: 12, borderWidth: 2 },
  toastError: { backgroundColor: 'rgba(163,33,58,0.95)', borderColor: '#FFB3B3' },
  toastWarn: { backgroundColor: 'rgba(242,204,107,0.95)', borderColor: '#FFF2CC' },
});
