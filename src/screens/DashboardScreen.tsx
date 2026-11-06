import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CompositeNavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { apiClient } from '../api/client';
import { parseApiError } from '../api/errors';
import { elementColor } from '../components/CardView';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { DashboardResponse } from '../types/dashboard';

type HomeNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const DECK_SLOTS = 5;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

// ARK-006: panel principal. Una sola petición (GET /dashboard) trae colección, mazo y últimos combates.
// Se recarga cada vez que la pestaña recibe el foco y con pull-to-refresh.
export const DashboardScreen = () => {
  const navigation = useNavigation<HomeNavigation>();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isPull = false) => {
    try {
      if (isPull) setRefreshing(true);
      const { data: res } = await apiClient.get<DashboardResponse>('/dashboard');
      setData(res);
      setError(null);
    } catch (e: any) {
      setError(parseApiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#e94560" />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error ?? 'No se pudo cargar tu panel.'}</Text>
        <TouchableOpacity style={styles.retry} onPress={() => load()}>
          <Text style={styles.retryText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const { user, collection, deck, recent_matches: matches } = data;
  const games = user.wins + user.losses;
  const winRate = games > 0 ? Math.round((user.wins / games) * 100) : 0;
  const ratio = collection.total > 0 ? collection.unlocked / collection.total : 0;
  const percent = Math.round(ratio * 100);
  const widthPct = `${percent}%` as `${number}%`;
  const slots = Array.from({ length: DECK_SLOTS }, (_, i) => deck?.cards[i]);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#e94560" />}
    >
      {error && <Text style={styles.banner}>No se pudo actualizar: {error}</Text>}

      {/* Bienvenida + estadísticas */}
      <View style={styles.card}>
        <Text style={styles.hello}>¡Hola, {user.username}!</Text>
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{user.wins}</Text>
            <Text style={styles.statLabel}>Victorias</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{user.losses}</Text>
            <Text style={styles.statLabel}>Derrotas</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{winRate}%</Text>
            <Text style={styles.statLabel}>Efectividad</Text>
          </View>
        </View>
      </View>

      {/* Colección */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Colección</Text>
        <Text style={styles.big}>
          {collection.unlocked} de {collection.total} cartas
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: widthPct }]} />
        </View>
        <Text style={styles.muted}>{percent}% completado</Text>
        <TouchableOpacity style={styles.linkButton} onPress={() => navigation.navigate('Gallery')}>
          <Text style={styles.linkText}>Ver colección</Text>
        </TouchableOpacity>
      </View>

      {/* Mazo activo */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Mazo</Text>
        {deck ? (
          <Text style={styles.big}>Mazo activo: {deck.size} cartas</Text>
        ) : (
          <Text style={styles.big}>Sin mazo</Text>
        )}
        <View style={styles.slots}>
          {slots.map((card, i) => (
            <View key={i} style={[styles.slot, card && { borderColor: elementColor(card.element) }]}>
              <Text style={styles.slotText} numberOfLines={2}>
                {card ? card.name : '—'}
              </Text>
            </View>
          ))}
        </View>
        {!deck && <Text style={styles.muted}>Arma tu mazo de 5 cartas para entrar a la Arena.</Text>}
        <TouchableOpacity style={styles.linkButton} onPress={() => navigation.navigate('Deck')}>
          <Text style={styles.linkText}>{deck ? 'Editar mazo' : 'Armar mazo'}</Text>
        </TouchableOpacity>
      </View>

      {/* Últimos combates */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Últimos combates</Text>
        {matches.length === 0 ? (
          <Text style={styles.muted}>Aún no has jugado ninguna partida.</Text>
        ) : (
          matches.map(m => {
            const won = m.result === 'WIN';
            return (
              <View key={m.id} style={[styles.matchRow, won ? styles.wonBorder : styles.lostBorder]}>
                <View style={styles.matchInfo}>
                  <Text style={styles.opponent}>vs {m.opponent.username}</Text>
                  <Text style={styles.date}>{formatDate(m.played_at)}</Text>
                </View>
                <Text style={[styles.result, won ? styles.wonText : styles.lostText]}>
                  {won ? 'Victoria' : 'Derrota'}
                </Text>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1a1a2e' },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, backgroundColor: '#1a1a2e', alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorText: { color: '#8d99ae', fontSize: 15, textAlign: 'center', marginBottom: 16 },
  retry: { backgroundColor: '#e94560', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 32 },
  retryText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  banner: {
    color: '#e63946',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
  },
  card: { backgroundColor: '#16213e', borderRadius: 12, padding: 16, marginBottom: 14 },
  cardTitle: { color: '#8d99ae', fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 8 },
  hello: { color: '#fff', fontSize: 22, fontWeight: 'bold', marginBottom: 12 },
  statsRow: { flexDirection: 'row' },
  statBox: { flex: 1, alignItems: 'center' },
  statValue: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  statLabel: { color: '#8d99ae', fontSize: 12, marginTop: 2 },
  big: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  track: { height: 8, backgroundColor: '#0f3460', borderRadius: 4, overflow: 'hidden', marginTop: 10 },
  fill: { height: 8, borderRadius: 4, backgroundColor: '#e94560' },
  muted: { color: '#8d99ae', fontSize: 13, marginTop: 8 },
  slots: { flexDirection: 'row', marginTop: 10 },
  slot: {
    flex: 1,
    minHeight: 48,
    backgroundColor: '#1a1a2e',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#0f3460',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
    marginRight: 6,
  },
  slotText: { color: '#fff', fontSize: 10, fontWeight: 'bold', textAlign: 'center' },
  linkButton: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#e94560',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  linkText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  matchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    borderRadius: 8,
    borderLeftWidth: 4,
    padding: 12,
    marginTop: 8,
  },
  matchInfo: { flexShrink: 1, marginRight: 8 },
  wonBorder: { borderLeftColor: '#2a9d8f' },
  lostBorder: { borderLeftColor: '#e63946' },
  opponent: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  date: { color: '#8d99ae', fontSize: 12, marginTop: 2 },
  result: { fontSize: 14, fontWeight: 'bold' },
  wonText: { color: '#2a9d8f' },
  lostText: { color: '#e63946' },
});
