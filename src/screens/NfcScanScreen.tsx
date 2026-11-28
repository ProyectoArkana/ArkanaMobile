// Escanear una carta física: el servidor valida el chip (¿es una carta real de Arkana?), devuelve sus
// atributos y la desbloquea en tu colección. No hay dueños: sirve cualquier carta.
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Image, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient } from '../api/client';
import { errorMessage } from '../api/errors';
import { CardView, fromCatalog } from '../components/CardView';
import { cancelScan, normalizeUid, readTagUid } from '../services/nfcReader';
import { CatalogCard } from '../types/cards';
import { RootStackParamList } from '../navigation/types';
import { ArkButton, ArkText } from '../components/ui/Ark';
import { PulseRings, SpinRing, TopBar } from '../components/ui/Decor';
import { useScreenBackground } from '../components/ui/CosmicBackground';
import { sfx } from '../audio/sound';
import { buzzPattern } from '../audio/haptics';
import { colors, images, rarityColor } from '../theme';

interface ScanResult {
  card: CatalogCard;
  newly_unlocked: boolean;
}

/** Portal NFC: emblema con aros que giran y ondas que salen mientras escanea */
const Portal = ({ active }: { active: boolean }) => {
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) {
      glow.setValue(0);
      return;
    }
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.3, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    l.start();
    return () => l.stop();
  }, [active, glow]);
  return (
    <View style={styles.portal}>
      <View style={styles.portalLayer}>
        <PulseRings size={280} color={active ? colors.gold : colors.violet} count={active ? 4 : 2} />
      </View>
      <View style={styles.portalLayer}>
        <SpinRing size={200} color={colors.gold} duration={active ? 3000 : 12000} />
      </View>
      <Animated.Image source={images.glow} fadeDuration={0} style={[styles.portalGlow, { opacity: glow }]} />
      <Image source={images.emblem} fadeDuration={0} style={styles.portalEmblem} />
    </View>
  );
};

export const NfcScanScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [scanId, setScanId] = useState(0);
  const cancelledRef = useRef(false);
  useScreenBackground('collection');

  useEffect(() => {
    return () => {
      cancelScan();
    };
  }, []);

  const handleScan = async () => {
    cancelledRef.current = false;
    setScanning(true);
    setResult(null);
    try {
      const nfcId = normalizeUid(await readTagUid());
      const { data } = await apiClient.post<ScanResult>('/cards/scan', { nfc_id: nfcId });
      setResult(data);
      setScanId((n) => n + 1);
      buzzPattern([0, 30, 60, 40]);
      if (data.newly_unlocked) {
        sfx('victory', -4);
        setTimeout(() => sfx('card_appear', -2), 150);
      } else {
        sfx('card_appear', -2);
      }
    } catch (error: any) {
      if (!cancelledRef.current) {
        sfx('defeat', -10);
        Alert.alert('No se pudo escanear', errorMessage(error, error?.message ?? 'Inténtalo de nuevo.'));
      }
    } finally {
      setScanning(false);
    }
  };

  const handleCancel = async () => {
    cancelledRef.current = true;
    await cancelScan();
  };

  return (
    <SafeAreaView style={styles.flex}>
      <TopBar title="ESCANEAR CARTA" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        {result ? (
          <>
            <ArkText
              size={result.newly_unlocked ? 24 : 16}
              color={result.newly_unlocked ? colors.gold : colors.muted}
              outline={5}
              align="center"
              style={styles.banner}
            >
              {result.newly_unlocked ? '✦ ¡CARTA NUEVA! ✦' : 'YA ESTABA EN TU COLECCIÓN'}
            </ArkText>
            <View style={styles.resultWrap}>
              {result.newly_unlocked && (
                <View style={styles.resultRings} pointerEvents="none">
                  <PulseRings size={360} color={rarityColor(result.card.rarity)} count={3} />
                </View>
              )}
              <CardView key={`${result.card.id}-${scanId}`} card={fromCatalog(result.card)} appear style={styles.resultCard} />
            </View>
            <ArkButton title="ESCANEAR OTRA" kind="azure" size="lg" pulse onPress={handleScan} style={styles.btn} />
            <ArkButton title="VER COLECCIÓN" kind="violet" onPress={() => navigation.navigate('Main', { screen: 'Gallery' } as never)} style={styles.btnSm} />
          </>
        ) : (
          <>
            <Portal active={scanning} />
            <ArkText size={20} color={scanning ? colors.gold : colors.text} outline={5} align="center">
              {scanning ? 'ACERCA TU CARTA…' : 'PORTAL DE INVOCACIÓN'}
            </ArkText>
            <ArkText size={13} color={colors.muted} bold={false} align="center" style={styles.hint}>
              {scanning
                ? 'Pon la carta física en el reverso del celular y no la muevas.'
                : 'Escanea una carta física para añadirla a tu colección. Sirve cualquier carta real de Arkana, también una prestada.'}
            </ArkText>
            {scanning ? (
              <ArkButton title="CANCELAR" kind="crimson" onPress={handleCancel} style={styles.btn} />
            ) : (
              <ArkButton title="ESCANEAR" subtitle="NFC" kind="gold" size="lg" pulse onPress={handleScan} style={styles.btn} />
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 22 },
  portal: { width: 280, height: 280, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  portalLayer: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  portalGlow: { position: 'absolute', width: 260, height: 260, tintColor: colors.gold },
  portalEmblem: { width: 150, height: 150 },
  hint: { marginTop: 8, lineHeight: 19, paddingHorizontal: 10 },
  banner: { marginBottom: 12, letterSpacing: 1.5 },
  resultWrap: { alignItems: 'center', justifyContent: 'center' },
  resultRings: { position: 'absolute' },
  resultCard: { width: '88%', maxWidth: 340, alignSelf: 'center' },
  btn: { marginTop: 22, marginHorizontal: 20 },
  btnSm: { marginTop: 10, marginHorizontal: 50 },
});
