// Perfil (profile.gd + options.gd): récord, efectividad, historial y ajustes de audio.
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient } from '../api/client';
import { errorMessage } from '../api/errors';
import { useAuthStore } from '../store/useAuthStore';
import { ArkBar, ArkButton, ArkPanel, ArkText, Divider } from '../components/ui/Ark';
import { SpinRing, TopBar } from '../components/ui/Decor';
import { useScreenBackground } from '../components/ui/CosmicBackground';
import { useSettings } from '../audio/settings';
import { playMusic } from '../audio/sound';
import { colors, images, withAlpha } from '../theme';

interface UserProfile {
  username: string;
  email: string;
  wins: number;
  losses: number;
}

interface MatchHistoryItem {
  id: string;
  opponent_username: string;
  result: 'WIN' | 'LOSS';
  played_at: string;
}

const rankFor = (wins: number) =>
  wins >= 50 ? 'ARCHIMAGO' : wins >= 25 ? 'MAESTRO ARCANO' : wins >= 10 ? 'DUELISTA' : wins >= 3 ? 'APRENDIZ' : 'NOVATO';

const Stat = ({ value, label, color }: { value: string | number; label: string; color: string }) => (
  <View style={styles.stat}>
    <ArkText size={24} color={color} outline={4}>
      {value}
    </ArkText>
    <ArkText size={10} color={colors.muted} style={styles.statLabel}>
      {label}
    </ArkText>
  </View>
);

export const ProfileScreen = () => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [matches, setMatches] = useState<MatchHistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const logout = useAuthStore((state) => state.logout);
  const settings = useSettings();
  useScreenBackground('menu');

  const fetchProfile = async (isRefresh: boolean = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      // user-service (vía gateway): perfil con victorias/derrotas e historial de resultados
      const [profileRes, historyRes] = await Promise.all([
        apiClient.get('/users/me'),
        apiClient.get('/users/me/history', { params: { limit: 20 } }),
      ]);
      setProfile(profileRes.data);
      setMatches(historyRes.data);
    } catch (error: any) {
      Alert.alert('Error', errorMessage(error, 'No se pudo obtener tu perfil.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      playMusic('menu');
      fetchProfile();
    }, []),
  );

  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Seguro que quieres salir de tu cuenta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const renderMatch = ({ item }: { item: MatchHistoryItem }) => {
    const won = item.result === 'WIN';
    const c = won ? colors.good : colors.danger;
    return (
      <View style={[styles.matchRow, { borderColor: withAlpha(c, 0.6) }]}>
        <View style={[styles.matchBadge, { backgroundColor: withAlpha(c, 0.2), borderColor: c }]}>
          <ArkText size={14} color={c} outline={2}>
            {won ? 'V' : 'D'}
          </ArkText>
        </View>
        <View style={styles.flex}>
          <ArkText size={14} color={colors.text}>
            vs {item.opponent_username}
          </ArkText>
          <ArkText size={11} color={colors.muted} bold={false}>
            {new Date(item.played_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}
          </ArkText>
        </View>
        <ArkText size={13} color={c} outline={2}>
          {won ? 'VICTORIA' : 'DERROTA'}
        </ArkText>
      </View>
    );
  };

  const header = () => {
    if (!profile) return null;
    const total = profile.wins + profile.losses;
    const rate = total > 0 ? Math.round((profile.wins / total) * 100) : 0;
    return (
      <View>
        <View style={styles.avatarWrap}>
          <View style={styles.avatarRing}>
            <SpinRing size={124} />
          </View>
          <Image source={images.emblem} fadeDuration={0} style={styles.avatar} />
          <View style={styles.initial}>
            <ArkText size={34} color={colors.gold} outline={6}>
              {profile.username?.charAt(0).toUpperCase() || '?'}
            </ArkText>
          </View>
        </View>
        <ArkText size={24} color={colors.gold} outline={5} align="center">
          {profile.username}
        </ArkText>
        <ArkText size={12} color={colors.violet} outline={3} align="center" style={styles.rank}>
          ✦ {rankFor(profile.wins)} ✦
        </ArkText>
        <ArkText size={11} color={colors.muted} bold={false} align="center">
          {profile.email}
        </ArkText>

        <ArkPanel kind="gold" padding={14} style={styles.block}>
          <View style={styles.stats}>
            <Stat value={profile.wins || 0} label="VICTORIAS" color={colors.good} />
            <Stat value={profile.losses || 0} label="DERROTAS" color={colors.danger} />
            <Stat value={`${rate}%`} label="EFECTIVIDAD" color={colors.gold} />
          </View>
          <ArkBar value={rate} max={100} color={colors.gold} height={12} style={styles.rateBar} />
        </ArkPanel>

        <ArkPanel kind="violet" padding={14} style={styles.block}>
          <ArkText size={14} color={colors.gold} outline={3} align="center">
            OPCIONES
          </ArkText>
          <Divider width={160} style={styles.divider} />
          <View style={styles.toggles}>
            <ArkButton size="sm" kind={settings.music ? 'gold' : 'violet'} title={`MÚSICA ${settings.music ? 'ON' : 'OFF'}`} onPress={() => settings.toggle('music')} style={styles.toggle} />
            <ArkButton size="sm" kind={settings.sfx ? 'gold' : 'violet'} title={`EFECTOS ${settings.sfx ? 'ON' : 'OFF'}`} onPress={() => settings.toggle('sfx')} style={styles.toggle} />
            <ArkButton size="sm" kind={settings.vibration ? 'gold' : 'violet'} title={`VIBRAR ${settings.vibration ? 'ON' : 'OFF'}`} onPress={() => settings.toggle('vibration')} style={styles.toggle} />
          </View>
        </ArkPanel>

        <ArkText size={15} color={colors.gold} outline={4} style={styles.section}>
          ÚLTIMOS DUELOS
        </ArkText>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      <TopBar title="PERFIL" />
      {loading ? (
        <View style={[styles.flex, styles.center]}>
          <ActivityIndicator size="large" color={colors.gold} />
        </View>
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(item) => item.id}
          renderItem={renderMatch}
          ListHeaderComponent={header}
          refreshing={refreshing}
          onRefresh={() => fetchProfile(true)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <ArkText size={13} color={colors.muted} bold={false} align="center" style={styles.empty}>
              Aún no has jugado ningún duelo.
            </ArkText>
          }
          ListFooterComponent={<ArkButton title="CERRAR SESIÓN" kind="crimson" onPress={handleLogout} style={styles.logout} />}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16, paddingBottom: 110 },
  avatarWrap: { width: 124, height: 124, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  avatarRing: { position: 'absolute' },
  avatar: { width: 100, height: 100, opacity: 0.55 },
  initial: { position: 'absolute' },
  rank: { marginTop: 2, marginBottom: 2, letterSpacing: 2 },
  block: { marginTop: 14 },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center' },
  statLabel: { marginTop: 2, letterSpacing: 1 },
  rateBar: { marginTop: 12 },
  divider: { marginVertical: 8 },
  toggles: { flexDirection: 'row', gap: 8 },
  toggle: { flex: 1 },
  section: { marginTop: 18, marginBottom: 8, letterSpacing: 2 },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(13,8,31,0.85)',
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  matchBadge: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  empty: { marginVertical: 20 },
  logout: { marginTop: 22, marginHorizontal: 40 },
});
