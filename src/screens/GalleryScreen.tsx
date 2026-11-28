// Colección (collection.gd): TODO el catálogo con las cartas descubiertas a color y las que faltan como
// silueta. Filtros por elemento, progreso y ficha de detalle con la carta completa.
// Informativa: no hay "propiedad", solo las cartas que han pasado por tus manos.
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, FlatList, Image, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient } from '../api/client';
import { errorMessage } from '../api/errors';
import { CardView, cardArtSource, fromCatalog } from '../components/CardView';
import { CARD_LAYERS } from '../assets/cards';
import { RootStackParamList } from '../navigation/types';
import { CatalogCard, GalleryCard } from '../types/cards';
import { ArkBar, ArkButton, ArkPanel, ArkText, Divider } from '../components/ui/Ark';
import { TopBar } from '../components/ui/Decor';
import { useScreenBackground } from '../components/ui/CosmicBackground';
import { playMusic, sfx } from '../audio/sound';
import { clampRarity, colors, ELEMENT_COLORS, elementColor, rarityColor, rarityGems, rarityName, withAlpha } from '../theme';

type Filter = 'TODOS' | keyof typeof ELEMENT_COLORS;
const FILTERS: Filter[] = ['TODOS', 'FUEGO', 'AGUA', 'TIERRA', 'AIRE', 'PLANTA'];

interface Entry {
  card: CatalogCard;
  unlocked: boolean;
}

const Tile = ({ entry, onPress, index, size }: { entry: Entry; onPress: () => void; index: number; size: number }) => {
  const { card, unlocked } = entry;
  const rc = unlocked ? rarityColor(card.rarity) : '#3B3552';
  const key = card.art ?? card.slug ?? '';
  const art = cardArtSource({ art: card.art, slug: card.slug, imageUrl: card.image_url });
  const v = useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 380, delay: Math.min(index, 12) * 35, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
  }, [v, index]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });

  return (
    <Animated.View style={[styles.tileWrap, { opacity: v, transform: [{ scale }] }]}>
      <Pressable onPress={onPress} style={[styles.tile, { borderColor: rc }, unlocked && { boxShadow: `0 0 10px ${withAlpha(rc, 0.45)}` }]}>
        <View style={[styles.tileArt, { width: size, height: size }]}>
          {unlocked && art ? (
            <Image source={art} fadeDuration={0} resizeMode="cover" style={[styles.pin, { width: size, height: size }]} />
          ) : CARD_LAYERS[key] ? (
            <>
              <View style={[styles.fill, styles.locked]} />
              <Image source={CARD_LAYERS[key].subject} fadeDuration={0} style={[styles.pin, styles.silhouette, { width: size, height: size }]} />
            </>
          ) : (
            <View style={[styles.fill, styles.locked]} />
          )}
          {!unlocked && (
            <View style={[styles.fill, styles.center]}>
              <ArkText size={30} color={withAlpha(colors.violet, 0.8)} outline={4}>
                ?
              </ArkText>
            </View>
          )}
          {unlocked && <View style={[styles.dot, { backgroundColor: elementColor(card.element) }]} />}
        </View>
        <ArkText size={10} color={unlocked ? colors.gold : colors.muted} outline={2} numberOfLines={1} align="center" style={styles.tileName}>
          {unlocked ? card.name : '???'}
        </ArkText>
        <ArkText size={8} color={rc} align="center">
          {rarityGems(card.rarity)}
        </ArkText>
      </Pressable>
    </Animated.View>
  );
};

export const GalleryScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [catalog, setCatalog] = useState<CatalogCard[]>([]);
  const [owned, setOwned] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('TODOS');
  const [onlyFound, setOnlyFound] = useState(false);
  const [detail, setDetail] = useState<Entry | null>(null);
  // Tamaño fijo de la ilustración en cada casilla (3 columnas): lista 12+12 de margen, 2 huecos de 10, borde+relleno 12
  const { width: screenW } = useWindowDimensions();
  const artSize = Math.floor((screenW - 24 - 20) / 3) - 12;
  useScreenBackground('collection');

  const load = useCallback(async () => {
    try {
      const [all, mine] = await Promise.all([
        apiClient.get<CatalogCard[] | { cards: CatalogCard[] }>('/cards'),
        apiClient.get<{ cards: GalleryCard[] }>('/cards/gallery'),
      ]);
      const list = Array.isArray(all.data) ? all.data : all.data.cards;
      setCatalog(list);
      setOwned(new Set(mine.data.cards.map((c) => c.id)));
      setError(null);
    } catch (e: any) {
      setError(errorMessage(e, 'No se pudo cargar tu colección.'));
    } finally {
      setLoading(false);
    }
  }, []);

  // Se recarga cada vez que vuelves a la pestaña (p. ej. tras escanear una carta)
  useFocusEffect(
    useCallback(() => {
      playMusic('menu');
      load();
    }, [load]),
  );

  const entries = useMemo<Entry[]>(() => {
    return catalog
      .map((card) => ({ card, unlocked: owned.has(card.id) }))
      .filter((e) => filter === 'TODOS' || e.card.element === filter)
      .filter((e) => !onlyFound || e.unlocked)
      .sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || clampRarity(b.card.rarity) - clampRarity(a.card.rarity) || a.card.name.localeCompare(b.card.name));
  }, [catalog, owned, filter, onlyFound]);

  const found = owned.size;
  const total = catalog.length;

  const open = (e: Entry) => {
    if (!e.unlocked) {
      sfx('click', -6);
      return;
    }
    sfx('card_select', -4);
    setDetail(e);
  };

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      <TopBar title="COLECCIÓN" />
      <ArkPanel kind="gold" padding={12} style={styles.progress}>
        <View style={styles.progressRow}>
          <ArkText size={13} color={colors.gold} outline={3}>
            CARTAS DESCUBIERTAS
          </ArkText>
          <ArkText size={13} color={colors.text} outline={3}>
            {found} / {total || '—'}
          </ArkText>
        </View>
        <ArkBar value={found} max={Math.max(1, total)} color={colors.violet} height={12} style={styles.progressBar} />
      </ArkPanel>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} style={styles.filtersWrap}>
        {FILTERS.map((f) => {
          const on = filter === f;
          const c = f === 'TODOS' ? colors.gold : elementColor(f);
          return (
            <Pressable
              key={f}
              onPress={() => {
                sfx('click', -6);
                setFilter(f);
              }}
              style={[styles.chip, { borderColor: on ? c : withAlpha(c, 0.35), backgroundColor: on ? withAlpha(c, 0.22) : 'rgba(8,3,23,0.7)' }]}
            >
              <ArkText size={11} color={on ? c : colors.muted} outline={2}>
                {f}
              </ArkText>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => {
            sfx('click', -6);
            setOnlyFound((v) => !v);
          }}
          style={[styles.chip, { borderColor: onlyFound ? colors.good : withAlpha(colors.good, 0.35), backgroundColor: onlyFound ? withAlpha(colors.good, 0.2) : 'rgba(8,3,23,0.7)' }]}
        >
          <ArkText size={11} color={onlyFound ? colors.good : colors.muted} outline={2}>
            ✓ DESCUBIERTAS
          </ArkText>
        </Pressable>
      </ScrollView>

      {loading ? (
        <View style={[styles.flex, styles.center]}>
          <ActivityIndicator size="large" color={colors.gold} />
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(e) => String(e.card.id)}
          numColumns={3}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          initialNumToRender={12}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={colors.gold} colors={[colors.gold]} />}
          ListEmptyComponent={
            <ArkText size={14} color={colors.muted} align="center" bold={false} style={styles.empty}>
              {error ?? 'No hay cartas con este filtro.'}
            </ArkText>
          }
          renderItem={({ item, index }) => <Tile entry={item} index={index} size={artSize} onPress={() => open(item)} />}
        />
      )}

      <View style={styles.fab}>
        <ArkButton title="ESCANEAR CARTA" kind="azure" pulse onPress={() => navigation.navigate('NfcScan')} />
      </View>

      <Modal visible={!!detail} transparent animationType="fade" onRequestClose={() => setDetail(null)}>
        <Pressable style={styles.backdrop} onPress={() => setDetail(null)}>
          {detail && (
            <ScrollView contentContainerStyle={styles.detail}>
              <CardView key={detail.card.id} card={fromCatalog(detail.card)} appear style={styles.detailCard} />
              <ArkPanel kind="violet" padding={14} style={styles.detailInfo}>
                <ArkText size={12} color={rarityColor(detail.card.rarity)} outline={3} align="center">
                  {rarityGems(detail.card.rarity)} {rarityName(detail.card.rarity)} · {detail.card.element}
                </ArkText>
                <Divider width={180} style={styles.dividerSm} />
                <ArkText size={13} color={colors.text} bold={false} align="center" style={styles.lore}>
                  {detail.card.lore || 'Una carta de Arkana.'}
                </ArkText>
              </ArkPanel>
              <ArkButton title="CERRAR" kind="violet" size="sm" onPress={() => setDetail(null)} style={styles.close} />
            </ScrollView>
          )}
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  progress: { marginHorizontal: 14 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressBar: { marginTop: 8 },
  filtersWrap: { flexGrow: 0, marginTop: 10 },
  filters: { paddingHorizontal: 14, gap: 8 },
  chip: { borderWidth: 2, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  list: { padding: 12, paddingBottom: 170 },
  row: { gap: 10 },
  tileWrap: { flex: 1 / 3, marginBottom: 10 },
  tile: { borderWidth: 2, borderRadius: 10, backgroundColor: colors.cardBg, padding: 4 },
  tileArt: { alignSelf: 'center', borderRadius: 6, overflow: 'hidden', backgroundColor: '#05020D' },
  pin: { position: 'absolute', left: 0, top: 0 },
  locked: { backgroundColor: '#0A0616' },
  silhouette: { tintColor: '#000', opacity: 0.85 },
  dot: { position: 'absolute', right: 4, top: 4, width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: colors.outline },
  tileName: { marginTop: 4 },
  empty: { marginTop: 40 },
  fab: { position: 'absolute', left: 30, right: 30, bottom: 92 },
  backdrop: { flex: 1, backgroundColor: 'rgba(3,0,12,0.88)' },
  detail: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  detailCard: { width: '100%', maxWidth: 330, alignSelf: 'center' },
  detailInfo: { marginTop: 14 },
  dividerSm: { marginVertical: 8 },
  lore: { lineHeight: 19, fontStyle: 'italic' },
  close: { marginTop: 14, alignSelf: 'center', width: 160 },
});
