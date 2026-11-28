// Fase de selección (card_select.gd): escanea las 5 cartas físicas de tu equipo para esta partida.
// El equipo es efímero: el servidor solo lo guarda en memoria mientras dura la partida.
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient } from '../../api/client';
import { errorMessage } from '../../api/errors';
import { CardLike, CardView, fromCatalog } from '../../components/CardView';
import { cancelScan, normalizeUid, readTagUid } from '../../services/nfcReader';
import { CatalogCard } from '../../types/cards';
import { MatchView } from '../../types/match';
import { ArkButton, ArkPanel, ArkText } from '../../components/ui/Ark';
import { PulseRings, SpinRing, TopBar } from '../../components/ui/Decor';
import { ConfirmModal } from '../../components/battle/Overlays';
import { useScreenBackground } from '../../components/ui/CosmicBackground';
import { playMusic, sfx } from '../../audio/sound';
import { buzzPattern } from '../../audio/haptics';
import { colors, withAlpha } from '../../theme';

interface Props {
  view: MatchView;
  opponentName: string;
  errorKey: number;
  onSubmit: (nfcIds: string[]) => void;
  onLeave: () => void;
}

// Una carta ya escaneada y validada por el servidor (el chip existe y es una carta real).
// `uid` distingue dos copias del mismo chip dentro del equipo.
interface Pick {
  uid: number;
  nfcId: string;
  card: CardLike;
}

const RivalStatus = ({ name, ready }: { name: string; ready: boolean }) => (
  <ArkPanel kind={ready ? 'gold' : 'violet'} padding={10} style={styles.rival}>
    <ArkText size={12} color={colors.muted} align="center">
      CONTRA
    </ArkText>
    <ArkText size={18} color="#FF8A80" outline={4} align="center" numberOfLines={1}>
      {name}
    </ArkText>
    <ArkText size={11} color={ready ? colors.good : colors.muted} align="center">
      {ready ? '✓ ya eligió su equipo' : 'eligiendo cartas…'}
    </ArkText>
  </ArkPanel>
);

export const PicksPhase = ({ view, opponentName, errorKey, onSubmit, onLeave }: Props) => {
  const deckSize = view.deckSize;
  const maxCopies = view.maxCopies ?? 1; // lo decide el servidor (MAX_COPIES_PER_CARD)
  const uidRef = useRef(0);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [scanning, setScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [lastKey, setLastKey] = useState(0);
  const cancelledRef = useRef(false);
  useScreenBackground('battle');

  useEffect(() => {
    playMusic('menu');
    return () => {
      cancelScan();
    };
  }, []);

  // Si el servidor rechazó la confirmación, se puede volver a intentar
  useEffect(() => {
    if (errorKey) setSubmitting(false);
  }, [errorKey]);

  // Avisa con un sonido cuando el rival confirma
  const rivalReady = !!view.opponent?.picksReady;
  useEffect(() => {
    if (rivalReady) sfx('turn', -6);
  }, [rivalReady]);

  // No hay "dueño": cualquier carta real sirve, también la que te prestaron.
  // El servidor valida el chip, nos devuelve sus atributos y la desbloquea en tu galería.
  const handleScan = async () => {
    if (picks.length >= deckSize) {
      Alert.alert('Equipo completo', `Solo puedes usar ${deckSize} cartas en la partida.`);
      return;
    }
    cancelledRef.current = false;
    setScanning(true);
    try {
      const nfcId = normalizeUid(await readTagUid());

      const copies = picks.filter((p) => p.nfcId === nfcId).length;
      if (copies >= maxCopies) {
        sfx('defeat', -12);
        Alert.alert(
          'Carta repetida',
          maxCopies === 1
            ? 'Esa carta física ya está en tu equipo.'
            : `Cada carta física puede ir como máximo ${maxCopies} veces en tu equipo.`,
        );
        return;
      }

      const { data } = await apiClient.post<{ card: CatalogCard }>('/cards/scan', { nfc_id: nfcId });
      setPicks((prev) => [...prev, { uid: ++uidRef.current, nfcId, card: fromCatalog(data.card) }]);
      setLastKey((k) => k + 1);
      sfx('card_appear', -2);
      buzzPattern([0, 30, 50, 30]);
    } catch (error: any) {
      if (!cancelledRef.current) {
        sfx('defeat', -12);
        Alert.alert('No se pudo usar la tarjeta', errorMessage(error, error?.message ?? 'Inténtalo de nuevo.'));
      }
    } finally {
      setScanning(false);
    }
  };

  const handleCancelScan = async () => {
    cancelledRef.current = true;
    await cancelScan();
  };

  const removePick = (uid: number) => {
    sfx('click', -4);
    setPicks((prev) => prev.filter((p) => p.uid !== uid));
  };

  const handleSubmit = () => {
    setSubmitting(true);
    sfx('special', -4);
    onSubmit(picks.map((p) => p.nfcId));
  };

  const leave = (
    <>
      <ArkButton title="ABANDONAR PARTIDA" kind="violet" size="sm" onPress={() => setLeaving(true)} style={styles.leave} />
      <ConfirmModal
        visible={leaving}
        title="ABANDONAR"
        message="Si abandonas, tu rival ganará la partida. ¿Seguro?"
        confirmText="ABANDONAR"
        danger
        onCancel={() => setLeaving(false)}
        onConfirm={() => {
          setLeaving(false);
          onLeave();
        }}
      />
    </>
  );

  /* Ya confirmaste: esperando al rival */
  if (view.me.picksReady) {
    return (
      <SafeAreaView style={styles.flex}>
        <View style={[styles.flex, styles.center]}>
          <ArkText size={24} color={colors.gold} outline={6} align="center">
            ¡EQUIPO LISTO!
          </ArkText>
          <View style={styles.waitRadar}>
            <View style={styles.layer}>
              <PulseRings size={220} color={colors.violet} />
            </View>
            <SpinRing size={140} duration={5000} />
          </View>
          <ArkText size={14} color={colors.muted} bold={false} align="center">
            Esperando a que {opponentName} elija sus cartas…
          </ArkText>
          <View style={styles.waitRow}>
            {(view.me.cards ?? []).map((c, i) => (
              <CardView key={`${c.cardId}-${i}`} card={c} compact style={styles.slot} />
            ))}
          </View>
          {leave}
        </View>
      </SafeAreaView>
    );
  }

  const full = picks.length >= deckSize;
  const last = picks[picks.length - 1];

  return (
    <SafeAreaView style={styles.flex}>
      <TopBar title="FORMA TU EQUIPO" />
      <ScrollView contentContainerStyle={styles.content}>
        <RivalStatus name={opponentName} ready={rivalReady} />

        <ArkText size={13} color={colors.gold} outline={3} align="center" style={styles.counter}>
          CARTAS {picks.length} / {deckSize}
        </ArkText>

        {/* Ranuras del equipo */}
        <View style={styles.slots}>
          {Array.from({ length: deckSize }).map((_, i) => {
            const pick = picks[i];
            if (!pick) {
              return (
                <View key={`slot-${i}`} style={[styles.slot, styles.empty, i === picks.length && styles.emptyNext]}>
                  <ArkText size={20} color={withAlpha(colors.gold, i === picks.length ? 0.9 : 0.35)} outline={3}>
                    {i + 1}
                  </ArkText>
                </View>
              );
            }
            return (
              <Pressable key={pick.uid} style={styles.slot} onLongPress={() => removePick(pick.uid)}>
                <CardView card={pick.card} compact />
                {picks.filter((p) => p.nfcId === pick.nfcId).length > 1 && (
                  <View style={styles.copyBadge}>
                    <ArkText size={9} color={colors.cardBg}>
                      x{picks.filter((p) => p.nfcId === pick.nfcId).length}
                    </ArkText>
                  </View>
                )}
                <Pressable hitSlop={8} onPress={() => removePick(pick.uid)} style={styles.remove}>
                  <ArkText size={11} color="#fff" outline={2}>
                    ✕
                  </ArkText>
                </Pressable>
              </Pressable>
            );
          })}
        </View>

        {/* Vista previa / portal de escaneo */}
        <View style={styles.preview}>
          {scanning ? (
            <View style={styles.portal}>
              <View style={styles.layer}>
                <PulseRings size={230} color={colors.gold} count={4} />
              </View>
              <SpinRing size={150} duration={2500} />
              <View style={styles.layer}>
                <ArkText size={15} color={colors.gold} outline={4} align="center">
                  ACERCA{'\n'}LA CARTA
                </ArkText>
              </View>
            </View>
          ) : last ? (
            <CardView key={`${last.uid}-${lastKey}`} card={last.card} appear style={styles.previewCard} />
          ) : (
            <ArkText size={13} color={colors.muted} bold={false} align="center" style={styles.help}>
              Escanea {deckSize} cartas físicas. Sirve cualquier carta real, también una prestada.
              {maxCopies > 1 ? ` Puedes repetir la misma carta hasta ${maxCopies} veces.` : ''}{'\n'}
              Mantén presionada una carta para quitarla.
            </ArkText>
          )}
        </View>

        {scanning ? (
          <ArkButton title="CANCELAR ESCANEO" kind="crimson" onPress={handleCancelScan} />
        ) : (
          <ArkButton
            title={full ? 'EQUIPO COMPLETO' : 'ESCANEAR CARTA'}
            subtitle={full ? undefined : `faltan ${deckSize - picks.length}`}
            kind="azure"
            size="lg"
            disabled={full}
            pulse={!full}
            onPress={handleScan}
          />
        )}
        <ArkButton
          title={`CONFIRMAR EQUIPO (${picks.length}/${deckSize})`}
          kind="gold"
          size="lg"
          disabled={!full}
          loading={submitting}
          pulse={full}
          onPress={handleSubmit}
          style={styles.confirm}
        />
        {leave}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 20 },
  content: { padding: 16, paddingTop: 0, paddingBottom: 30 },
  rival: { marginHorizontal: 30 },
  counter: { marginTop: 12, marginBottom: 8, letterSpacing: 2 },
  slots: { flexDirection: 'row', gap: 5 },
  slot: { flex: 1 },
  empty: {
    aspectRatio: 0.72,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: withAlpha(colors.gold, 0.3),
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8,3,23,0.55)',
  },
  emptyNext: { borderColor: colors.gold, boxShadow: `0 0 10px ${withAlpha(colors.gold, 0.4)}` },
  copyBadge: {
    position: 'absolute',
    left: -3,
    top: -6,
    paddingHorizontal: 5,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remove: {
    position: 'absolute',
    right: -4,
    top: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#A3213A',
    borderWidth: 1.5,
    borderColor: '#FFB3B3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: { minHeight: 300, alignItems: 'center', justifyContent: 'center', marginVertical: 14 },
  previewCard: { width: '72%', maxWidth: 300 },
  portal: { width: 230, height: 230, alignItems: 'center', justifyContent: 'center' },
  layer: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  help: { lineHeight: 19, paddingHorizontal: 16 },
  confirm: { marginTop: 10 },
  leave: { marginTop: 18, alignSelf: 'center', width: 200 },
  waitRadar: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center', marginVertical: 14 },
  waitRow: { flexDirection: 'row', gap: 5, marginTop: 18, width: '100%' },
});
