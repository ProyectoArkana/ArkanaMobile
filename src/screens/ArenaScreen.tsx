// Menú principal (main_menu.gd): logo, abanico de cartas de tu colección y botones que entran deslizándose.
import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackParamList } from '../navigation/types';
import { apiClient } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { GalleryCard } from '../types/cards';
import { ArkButton, ArkPanel, ArkText } from '../components/ui/Ark';
import { ALL_ART, ArkLogo, CardFan } from '../components/ui/Decor';
import { useScreenBackground } from '../components/ui/CosmicBackground';
import { playMusic } from '../audio/sound';
import { colors } from '../theme';

export const ArenaScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const user = useAuthStore((s) => s.user);
  const [pool, setPool] = useState<string[]>(ALL_ART);
  const [record, setRecord] = useState<{ wins: number; losses: number } | null>(null);
  useScreenBackground('menu');

  useFocusEffect(
    useCallback(() => {
      playMusic('menu');
      let alive = true;
      // Solo decoración: tus cartas en el abanico y tu récord en el pie
      apiClient
        .get<{ cards: GalleryCard[] }>('/cards/gallery')
        .then(({ data }) => {
          const arts = data.cards.map((c) => c.art ?? c.slug).filter((a): a is string => !!a);
          if (alive && arts.length >= 3) setPool(arts);
        })
        .catch(() => {});
      apiClient
        .get('/users/me')
        .then(({ data }) => alive && setRecord({ wins: data.wins ?? 0, losses: data.losses ?? 0 }))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, []),
  );

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ArkLogo width={290} />
        <CardFan pool={pool} width={300} style={styles.fan} />

        <View style={styles.buttons}>
          <ArkButton title="BUSCAR DUELO" subtitle="1 vs 1 · 5 cartas" kind="gold" size="lg" pulse enterDelay={500}
            onPress={() => navigation.navigate('Matchmaking')} />
          <ArkButton title="ESCANEAR CARTA" kind="azure" enterDelay={590} style={styles.gap}
            onPress={() => navigation.navigate('NfcScan')} />
          <View style={[styles.row, styles.gap]}>
            <ArkButton title="COLECCIÓN" kind="violet" enterDelay={680} style={styles.half}
              onPress={() => navigation.navigate('Main', { screen: 'Gallery' } as never)} />
            <ArkButton title="PERFIL" kind="violet" enterDelay={770} style={styles.half}
              onPress={() => navigation.navigate('Main', { screen: 'Profile' } as never)} />
          </View>
        </View>

        <ArkPanel kind="violet" padding={12} style={styles.footer}>
          <ArkText size={13} color={colors.gold} outline={3} align="center">
            {user?.username ? `Invocador: ${user.username}` : 'Bienvenido a la Arena'}
          </ArkText>
          <ArkText size={12} color={colors.muted} align="center" style={styles.record}>
            {record
              ? record.wins + record.losses === 0
                ? 'Elige a tus campeones y entra al duelo'
                : `${record.wins} victorias  ·  ${record.losses} derrotas`
              : 'Escanea 5 cartas físicas para combatir'}
          </ArkText>
        </ArkPanel>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 18, paddingBottom: 110 },
  fan: { marginTop: -10 },
  buttons: { marginTop: 10, paddingHorizontal: 12 },
  gap: { marginTop: 12 },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  footer: { marginTop: 20, marginHorizontal: 8 },
  record: { marginTop: 3 },
});
