// Batalla (battle_scene.gd): paneles de los dos jugadores, escenario con los personajes animados,
// registro, banca y botones de acción. Las reglas, el daño y los turnos los decide el servidor;
// esta pantalla solo envía la acción elegida y anima el resultado que llega.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CardView, cardArtSource } from '../../components/CardView';
import { BattleAction, BattleCard, MatchView, PlayerView } from '../../types/match';
import { ArkBar, ArkButton, ArkPanel, ArkText, ShieldPips } from '../../components/ui/Ark';
import { FxApi, FxLayer } from '../../components/battle/FxLayer';
import { StageBackdrop } from '../../components/battle/StageBackdrop';
import { StageCharacter, StageCharacterApi } from '../../components/battle/StageCharacter';
import { Announce, AnnounceState, ConfirmModal, ResultOverlay } from '../../components/battle/Overlays';
import { BattleEvent, Side, Snapshot, useBattleDirector } from '../../components/battle/useBattleDirector';
import { useScreenBackground } from '../../components/ui/CosmicBackground';
import { playMusic, sfx, stopMusic } from '../../audio/sound';
import { buzz, buzzPattern } from '../../audio/haptics';
import { colors, elementColor, lighten, rarityColor, withAlpha } from '../../theme';

interface Props {
  view: MatchView;
  opponentName: string;
  onAction: (action: BattleAction) => void;
  onForfeit: () => void;
  onExit: () => void;
  onRematch: () => void;
}

const REASON_TEXT: Record<string, { win: string; lose: string }> = {
  ALL_FAINTED: { win: 'Dejaste a tu rival sin cartas.', lose: 'Te quedaste sin cartas.' },
  FORFEIT: { win: 'Tu rival abandonó la partida.', lose: 'Abandonaste la partida.' },
  OPPONENT_DISCONNECTED: { win: 'Tu rival se desconectó.', lose: 'Perdiste por desconexión.' },
};

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/* ------------------------------ Panel de jugador ------------------------------ */

const TeamDots = ({ cards, snap, side }: { cards: BattleCard[]; snap: Snapshot; side: Side }) => (
  <View style={styles.dots}>
    {cards.map((c, i) => {
      const art = cardArtSource(c);
      const out = snap.fainted[side][i];
      const active = snap.active[side] === i;
      return (
        <View key={i} style={[styles.dot, { borderColor: active ? colors.gold : rarityColor(c.rarity) }, out && styles.dotOut]}>
          {art && <Image source={art} fadeDuration={0} style={styles.dotImg} />}
          {out && (
            <View style={styles.dotX}>
              <ArkText size={10} color={colors.danger} outline={2}>
                ✕
              </ArkText>
            </View>
          )}
        </View>
      );
    })}
  </View>
);

const Hud = ({
  player,
  card,
  hp,
  side,
  snap,
  maxShields,
  mine,
}: {
  player: PlayerView;
  card: BattleCard;
  hp: number;
  side: Side;
  snap: Snapshot;
  maxShields: number;
  mine: boolean;
}) => (
  <ArkPanel kind={mine ? 'violet' : 'gold'} padding={10} style={styles.hud}>
    <View style={styles.hudRow}>
      <ArkText size={14} color={mine ? colors.gold : '#FF8A80'} outline={3} numberOfLines={1} style={styles.flex}>
        {mine ? '' : 'RIVAL · '}
        {card.name.toUpperCase()}
      </ArkText>
      <ArkText size={11} color={elementColor(card.element)} outline={3}>
        {card.element}
      </ArkText>
    </View>
    <View style={[styles.hudRow, styles.hudGap]}>
      <ArkBar value={hp} max={card.maxHp} height={15} label={`${hp} / ${card.maxHp}`} style={styles.flex} />
      <ArkText size={12} color={colors.statAtk} outline={2} style={styles.stat}>
        ⚔{card.attack}
      </ArkText>
      <ArkText size={12} color={colors.statDef} outline={2} style={styles.stat}>
        ⛨{card.defense}
      </ArkText>
    </View>
    <View style={[styles.hudRow, styles.hudGap]}>
      {mine ? (
        <ArkBar value={card.mana} max={card.maxMana} height={10} color="#5AA8FF" label={`MANÁ ${card.mana}/${card.maxMana}`} style={styles.mana} />
      ) : (
        <ArkText size={11} color={colors.muted} numberOfLines={1} style={styles.flex}>
          {player.username}
          {player.connected === false ? '  · desconectado…' : player.hasChosen ? '  · ✓ eligió' : ''}
        </ArkText>
      )}
      <ShieldPips count={snap.shields[side]} max={maxShields} size={13} />
    </View>
    {player.cards && <TeamDots cards={player.cards} snap={snap} side={side} />}
  </ArkPanel>
);

/* ------------------------------ Batalla ------------------------------ */

export const BattlePhase = ({ view, opponentName, onAction, onForfeit, onExit, onRematch }: Props) => {
  useScreenBackground('battle');
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [announce, setAnnounce] = useState<AnnounceState | null>(null);
  const [confirm, setConfirm] = useState<null | { kind: 'switch'; index: number } | { kind: 'forfeit' }>(null);
  const [showResult, setShowResult] = useState(false);
  const fx = useRef<FxApi>(null);
  const chars = useRef<Record<Side, StageCharacterApi | null>>({ me: null, foe: null });
  const shake = useRef(new Animated.Value(0)).current;
  const ended = useRef(false);
  const lastTurn = useRef(view.turnNumber);

  useEffect(() => {
    playMusic('battle');
  }, []);

  // Posiciones del escenario (OPP_HOME / PLY_HOME de Godot, relativas al tamaño disponible).
  // Se leen de una ref para que las animaciones en curso usen siempre el tamaño real.
  const stageRef = useRef({ w: 0, h: 0 });
  const posOf = useCallback((): Record<Side, { x: number; y: number; size: number }> => {
    const { w, h } = stageRef.current;
    return {
      foe: { x: w * 0.68, y: h * 0.3, size: Math.min(w * 0.34, h * 0.4) },
      me: { x: w * 0.32, y: h * 0.66, size: Math.min(w * 0.4, h * 0.46) },
    };
  }, []);
  const pos = posOf();

  const say = useCallback((text: string, color: string = colors.gold, size = 40, hold = 550) => {
    setAnnounce({ key: Date.now(), text, color, size, hold });
    return wait(220 + hold + 240);
  }, []);

  const doShake = useCallback(
    (strength: number) => {
      const s = Math.min(14, strength);
      Animated.sequence([
        Animated.timing(shake, { toValue: s, duration: 40, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -s * 0.8, duration: 50, useNativeDriver: true }),
        Animated.timing(shake, { toValue: s * 0.5, duration: 50, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -s * 0.3, duration: 50, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: 60, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]).start();
    },
    [shake],
  );

  /* ---------- Reproductor de eventos (solo animación) ---------- */
  const play = useCallback(
    async (ev: BattleEvent, commit: () => void, snap: Snapshot): Promise<void> => {
      const f = fx.current;
      const at = posOf();
      const { w: sw, h: sh } = stageRef.current;
      const other: Side = ev.kind !== 'intro' && ev.side === 'me' ? 'foe' : 'me';
      switch (ev.kind) {
        case 'intro': {
          sfx('card_appear', -3);
          await wait(900);
          sfx('special', -6);
          f?.ring(sw / 2, sh / 2, colors.gold, sw * 1.1, 700);
          await say('¡DUELO!', colors.gold, 56, 500);
          commit();
          return;
        }
        case 'send': {
          if (snap.active[ev.side] === ev.index) {
            commit();
            return;
          }
          await chars.current[ev.side]?.exit();
          commit();
          sfx('card_appear', -3);
          await wait(850);
          return;
        }
        case 'shield': {
          const p = at[ev.side];
          sfx('defend', -2);
          f?.ring(p.x, p.y, '#80C7FF', p.size * 1.4, 600);
          f?.flash(p.x, p.y, '#73B3FF', p.size * 1.2, 500);
          f?.text(p.x, p.y - p.size * 0.1, 'ESCUDO', '#99D9FF', 30, 50, 1000);
          chars.current[ev.side]?.defend();
          commit();
          await wait(900);
          return;
        }
        case 'attack': {
          const a = at[ev.side];
          const d = at[other];
          const attacker = view[ev.side === 'me' ? 'me' : 'opponent'].cards?.[snap.active[ev.side]];
          const color = attacker ? elementColor(attacker.element) : colors.gold;
          sfx('attack', -2);
          f?.text(a.x, a.y - a.size * 0.55, ev.skill.toUpperCase(), lighten(color, 0.4), 18, 30, 1100);
          f?.flash(a.x, a.y, lighten(color, 0.2), a.size, 400);
          await chars.current[ev.side]?.lunge(d.x - a.x, d.y - a.y);
          if (ev.blocked) {
            sfx('hit', -4);
            sfx('defend', -2);
            f?.ring(d.x, d.y, '#80C7FF', d.size * 1.4, 600);
            f?.text(d.x, d.y, 'BLOQUEADO', '#99D9FF', 28, 60, 900);
            chars.current[other]?.defend();
            doShake(5);
            buzz(25);
          } else {
            const strong = ev.effect === 'super';
            sfx('hit', strong ? 2 : 0);
            f?.flash(d.x, d.y, strong ? '#FFF2CC' : lighten(color, 0.3), d.size * 1.1, 350);
            f?.slash(d.x, d.y, lighten(color, 0.45), -50 + Math.random() * 30, d.size * 1.3);
            if (strong) f?.slash(d.x, d.y, '#FFFFFF', 20 + Math.random() * 30, d.size * 1.2);
            f?.burst(d.x, d.y, lighten(color, 0.3), strong ? 30 : 18, d.size * 0.9);
            doShake(Math.max(5, Math.min(14, ev.damage * 0.4)) * (strong ? 1.3 : 1));
            chars.current[other]?.hurt(a.x - d.x, a.y - d.y, strong ? 1.4 : 1);
            commit();
            f?.text(d.x, d.y - d.size * 0.15, `-${ev.damage}`, strong ? '#FFD94D' : '#FF7366', strong ? 44 : 38, 70, 1100);
            if (ev.effect === 'super') f?.text(d.x, d.y - d.size * 0.5, '¡MUY EFECTIVO!', '#FFE066', 20, 50, 1000);
            if (ev.effect === 'weak') f?.text(d.x, d.y - d.size * 0.5, 'poco efectivo…', colors.muted, 16, 40, 900);
            buzzPattern(strong ? [0, 40, 30, 40] : [0, 30]);
          }
          chars.current[ev.side]?.returnHome();
          await wait(780);
          return;
        }
        case 'ko': {
          const p = at[ev.side];
          sfx('hit', 2);
          f?.ring(p.x, p.y, colors.danger, p.size * 1.5, 700);
          f?.text(p.x, p.y - p.size * 0.2, '¡K.O.!', colors.danger, 40, 70, 1200);
          doShake(10);
          buzzPattern([0, 60, 40, 80]);
          await chars.current[ev.side]?.ko();
          commit();
          await wait(250);
          return;
        }
        case 'skip': {
          const p = at[ev.side];
          f?.text(p.x, p.y, 'SIN ACCIONES', colors.muted, 20, 40, 900);
          commit();
          await wait(700);
          return;
        }
      }
    },
    // view se usa solo para leer el elemento del atacante
    [posOf, say, doShake, view],
  );

  const { shown, snap, busy } = useBattleDirector(view, play);
  const { me, opponent: foe } = shown;
  const over = shown.status === 'FINISHED' || shown.status === 'ABANDONED';
  const won = shown.winnerId === me.userId;

  // Nueva ronda
  useEffect(() => {
    if (busy || over || shown.phase !== 'CHOOSING') return;
    if (shown.turnNumber > lastTurn.current) {
      lastTurn.current = shown.turnNumber;
      sfx('turn', -9);
      say(`RONDA ${shown.turnNumber}`, colors.gold, 30, 350);
    }
  }, [busy, over, shown.phase, shown.turnNumber, say]);

  // Fin de la partida: celebración y resultado
  useEffect(() => {
    if (!over || busy || ended.current) return;
    ended.current = true;
    stopMusic();
    if (shown.status === 'ABANDONED') {
      setShowResult(true);
      return;
    }
    if (won) {
      chars.current.me?.victory();
      sfx('victory');
      buzzPattern([0, 60, 60, 60, 60, 120]);
    } else {
      chars.current.me?.ko();
      chars.current.foe?.victory();
      sfx('defeat');
      buzzPattern([0, 200]);
    }
    say(won ? '¡VICTORIA!' : 'DERROTA', won ? colors.gold : colors.danger, 52, 900).then(() => setShowResult(true));
  }, [over, busy, won, shown.status, say]);

  const onStageLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    stageRef.current = { w: width, h: height };
    if (Math.abs(width - stage.w) > 1 || Math.abs(height - stage.h) > 1) setStage({ w: width, h: height });
  };

  const reasonText =
    shown.status === 'ABANDONED'
      ? 'La partida se canceló.'
      : (shown.endReason && REASON_TEXT[shown.endReason]?.[won ? 'win' : 'lose']) || (won ? 'Victoria.' : 'Derrota.');
  const result = (
    <ResultOverlay
      visible={showResult}
      cancelled={shown.status === 'ABANDONED'}
      won={won}
      message={reasonText}
      stats={`Duelo de ${shown.turnNumber} rondas · Cartas en pie: ${snap.fainted.me.filter((x) => !x).length} / ${snap.fainted.me.length || shown.deckSize}`}
      onMenu={onExit}
      onRematch={onRematch}
    />
  );

  // Si la partida terminó antes de repartir cartas (por ejemplo, abandono en picks)
  if (!me.cards || !foe || !foe.cards) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ArkText size={15} color={colors.muted} align="center">
          Preparando la batalla contra {opponentName}...
        </ArkText>
        {over && <ArkButton title="MENÚ PRINCIPAL" kind="violet" onPress={onExit} style={styles.waitBtn} />}
        {result}
      </View>
    );
  }

  const withHp = (cards: BattleCard[], side: Side) =>
    cards.map((c, i) => ({ ...c, hp: snap.hp[side][i] ?? c.hp, fainted: snap.fainted[side][i] ?? c.fainted }));
  const myCards = withHp(me.cards, 'me');
  const foeCards = withHp(foe.cards, 'foe');
  const myIdx = snap.active.me;
  const foeIdx = snap.active.foe;
  const myActive = myCards[myIdx] ?? myCards[0];
  const foeActive = foeCards[foeIdx] ?? foeCards[0];

  // Los dos jugadores eligen a la vez cada turno; el servidor resuelve cuando ambos eligieron
  const mustSwitch = !over && !busy && shown.phase === 'REPLACING' && shown.pendingSwitch.includes(me.userId);
  const foeMustSwitch = !over && shown.phase === 'REPLACING' && shown.pendingSwitch.includes(foe.userId);
  const canChoose = !over && !busy && shown.phase === 'CHOOSING' && !me.hasChosen;
  const realActive = me.cards[me.activeIndex];
  const canAttack = canChoose && realActive.mana >= realActive.skillManaCost;
  const canShield = canChoose && me.shields > 0;
  const myBench = myCards.map((card, index) => ({ card, index })).filter((x) => x.index !== myIdx);

  let hint: string;
  if (over) hint = 'La partida terminó';
  else if (busy) hint = '…';
  else if (mustSwitch) hint = 'Tu carta cayó: elige otra de tu banca';
  else if (foeMustSwitch) hint = `${foe.username} elige su reemplazo…`;
  else if (me.hasChosen) hint = `Esperando a ${foe.username}…`;
  else if (foe.hasChosen) hint = `Elige tu acción · ${foe.username} ya eligió`;
  else hint = 'Elige tu acción';

  const lastLog = shown.log.slice(-2);

  return (
    <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
      {/* Barra superior */}
      <View style={styles.top}>
        <ArkText size={15} color={colors.gold} outline={4} style={styles.round}>
          RONDA {shown.turnNumber}
        </ArkText>
        {!over && <ArkButton title="ABANDONAR" kind="violet" size="sm" onPress={() => setConfirm({ kind: 'forfeit' })} style={styles.flee} />}
      </View>

      <Hud player={foe} card={foeActive} hp={foeActive.hp} side="foe" snap={snap} maxShields={shown.maxShields} mine={false} />

      {/* Escenario */}
      <View style={styles.stage} onLayout={onStageLayout}>
        {stage.w > 0 && (
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: shake }] }]}>
            <StageBackdrop width={stage.w} height={stage.h} cy={stage.h * 0.52} />
            <StageCharacter
              key={`foe-${foeIdx}-${foeActive.cardId}`}
              ref={(r) => {
                chars.current.foe = r;
              }}
              card={foeActive}
              isPlayer={false}
              x={pos.foe.x}
              y={pos.foe.y}
              size={pos.foe.size}
              onLanded={() => {
                fx.current?.ring(pos.foe.x, pos.foe.y + pos.foe.size * 0.35, rarityColor(foeActive.rarity), pos.foe.size * 1.2, 500);
                doShake(4);
              }}
            />
            <StageCharacter
              key={`me-${myIdx}-${myActive.cardId}`}
              ref={(r) => {
                chars.current.me = r;
              }}
              card={myActive}
              isPlayer
              x={pos.me.x}
              y={pos.me.y}
              size={pos.me.size}
              enterDelay={250}
              onLanded={() => {
                fx.current?.ring(pos.me.x, pos.me.y + pos.me.size * 0.35, rarityColor(myActive.rarity), pos.me.size * 1.2, 500);
                doShake(4);
              }}
            />
            <FxLayer ref={fx} />
          </Animated.View>
        )}
        <View style={styles.hintWrap} pointerEvents="none">
          <View style={[styles.hint, mustSwitch && styles.hintAlert]}>
            <ArkText size={12} color={mustSwitch ? colors.danger : colors.text} outline={3} align="center">
              {hint}
            </ArkText>
          </View>
        </View>
        <Announce a={announce} />
      </View>

      <Hud player={me} card={myActive} hp={myActive.hp} side="me" snap={snap} maxShields={shown.maxShields} mine />

      {/* Registro */}
      <View style={styles.log}>
        {lastLog.map((e, i) => (
          <ArkText key={e.id} size={11} bold={i === lastLog.length - 1} color={i === lastLog.length - 1 ? colors.text : colors.muted} numberOfLines={1} align="center">
            {e.text}
          </ArkText>
        ))}
      </View>

      {/* Banca */}
      <View style={styles.bench}>
        {myBench.map(({ card, index }) => {
          const enabled = (mustSwitch || canChoose) && !card.fainted;
          return (
            <CardView
              key={index}
              card={card}
              compact
              style={styles.benchCard}
              disabled={!enabled}
              selected={mustSwitch && !card.fainted}
              onPress={() => {
                sfx('card_select', -4);
                if (mustSwitch) onAction({ type: 'switch', toIndex: index });
                else setConfirm({ kind: 'switch', index });
              }}
            />
          );
        })}
      </View>

      {/* Acciones */}
      {!over && !mustSwitch && (
        <View style={styles.actions}>
          <ArkButton
            title="ATACAR"
            subtitle={canChoose && !canAttack ? 'sin maná' : `${realActive.skillName} · ${realActive.skillManaCost} maná`}
            kind="crimson"
            size="lg"
            disabled={!canAttack}
            pulse={canAttack}
            onPress={() => onAction({ type: 'attack' })}
            style={styles.attack}
          />
          <ArkButton
            title="ESCUDO"
            subtitle={`quedan ${me.shields}`}
            kind="azure"
            size="lg"
            disabled={!canShield}
            onPress={() => onAction({ type: 'shield' })}
            style={styles.shield}
          />
        </View>
      )}

      <ConfirmModal
        visible={confirm?.kind === 'switch'}
        title="CAMBIAR DE CARTA"
        message={confirm?.kind === 'switch' ? `¿Enviar a ${myCards[confirm.index]?.name}? Será tu acción de este turno.` : ''}
        confirmText="CAMBIAR"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm?.kind === 'switch') onAction({ type: 'switch', toIndex: confirm.index });
          setConfirm(null);
        }}
      />
      <ConfirmModal
        visible={confirm?.kind === 'forfeit'}
        title="ABANDONAR"
        message="Si abandonas, tu rival ganará la partida. ¿Seguro?"
        confirmText="ABANDONAR"
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          onForfeit();
        }}
      />
      {result}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  waitBtn: { marginTop: 20, width: 220 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, height: 40 },
  round: { letterSpacing: 3 },
  flee: { position: 'absolute', right: 10, width: 110 },
  hud: { marginHorizontal: 10 },
  hudRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hudGap: { marginTop: 5 },
  stat: { minWidth: 34, textAlign: 'right' },
  mana: { flex: 1 },
  dots: { flexDirection: 'row', gap: 5, marginTop: 6 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, overflow: 'hidden', backgroundColor: colors.cardBg },
  dotImg: { position: 'absolute', left: 0, top: 0, width: 19, height: 19 },
  dotOut: { opacity: 0.45 },
  dotX: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  stage: { flex: 1, minHeight: 200, overflow: 'hidden' },
  hintWrap: { position: 'absolute', left: 0, right: 0, bottom: 6, alignItems: 'center' },
  hint: { backgroundColor: 'rgba(5,0,20,0.7)', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 4, borderWidth: 1, borderColor: withAlpha(colors.gold, 0.35) },
  hintAlert: { borderColor: colors.danger },
  log: { paddingHorizontal: 14, paddingVertical: 4, minHeight: 34, justifyContent: 'center' },
  bench: { flexDirection: 'row', paddingHorizontal: 8, gap: 4 },
  benchCard: { flex: 1 },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 6 },
  attack: { flex: 3 },
  shield: { flex: 2 },
});
