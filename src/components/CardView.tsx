// Carta de Arkana con el estilo de Proyecto_ARKANA_V3 (scenes/cards/card_view.tscn + card_view.gd).
// Diseño de referencia 360x520 escalado al ancho disponible: marco por rareza, ilustración cuadrada,
// chips de rareza/elemento, placa del nombre, habilidad y cajas HP/ATK/DEF.
//
// Es SOLO presentación: muestra lo que manda la API (catálogo o estado de partida del servidor).
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  ImageSourcePropType,
  LayoutChangeEvent,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { CARD_ART } from '../assets/cards';
import { CatalogCard } from '../types/cards';
import {
  clampRarity,
  colors,
  elementColor,
  fonts,
  images,
  rarityColor,
  rarityGems,
  rarityName,
  textOutline,
  withAlpha,
} from '../theme';
import { ArtShine, ArtSparkles, ElementBackdrop, FrameGlow, useBreath } from './card/CardEffects';

export { elementColor } from '../theme';

// Lo que necesita mostrar una carta (una BattleCard del servidor ya cumple esta forma)
export interface CardLike {
  name: string;
  element: string;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  mana: number;
  skillName: string;
  skillManaCost: number;
  skillPower: number;
  fainted?: boolean;
  // Solo visual
  slug?: string | null;
  art?: string | null;
  rarity?: number | null;
  imageUrl?: string | null;
  lore?: string | null;
}

// Carta del catálogo (API, snake_case) -> forma que dibuja CardView
export const fromCatalog = (c: CatalogCard): CardLike => ({
  name: c.name,
  element: c.element,
  hp: c.hp,
  maxHp: c.hp,
  attack: c.attack,
  defense: c.defense,
  speed: c.speed,
  mana: c.mana,
  skillName: c.skill_name,
  skillManaCost: c.skill_mana_cost,
  skillPower: c.skill_power,
  slug: c.slug ?? null,
  art: c.art ?? c.slug ?? null,
  rarity: c.rarity ?? 0,
  imageUrl: c.image_url,
  lore: c.lore ?? null,
});

/** Arte empaquetado (slug) → URL de la API → sin imagen */
export const cardArtSource = (card: Pick<CardLike, 'slug' | 'art' | 'imageUrl'>): ImageSourcePropType | null => {
  const key = card.art ?? card.slug;
  if (key && CARD_ART[key]) return CARD_ART[key];
  if (card.imageUrl) return { uri: card.imageUrl };
  return null;
};

const pct = (r: number) => `${Math.round(r * 100)}%` as `${number}%`;

const hashSeed = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647;
  return h || 1;
};

interface Props {
  card: CardLike;
  /** Versión mini (banca, selección de mazo) */
  compact?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Animaciones vivas (respiración, brillo, chispas). Desactívalo en listas muy largas. */
  animated?: boolean;
  /** Entrada animada al montar (como CardView.play_appear de Godot) */
  appear?: boolean;
  appearDelay?: number;
}

const W = 360;
const H = 520;
const ART = 328;

export const CardView = (props: Props) => {
  const { compact = false, style } = props;
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== width) setWidth(w);
  };

  return (
    <AppearWrap appear={props.appear} delay={props.appearDelay} style={style}>
      <View onLayout={onLayout} style={compact ? undefined : styles.fullAspect}>
        {width > 0 && (compact ? <CompactCard {...props} width={width} /> : <FullCard {...props} width={width} />)}
      </View>
    </AppearWrap>
  );
};

/* ------------------------------------------------------------------ */
/* Entrada animada y pulso al tocar                                   */
/* ------------------------------------------------------------------ */

const AppearWrap = ({ appear, delay = 0, style, children }: { appear?: boolean; delay?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) => {
  const v = useRef(new Animated.Value(appear ? 0 : 1)).current;
  useEffect(() => {
    if (!appear) return;
    Animated.timing(v, { toValue: 1, duration: 500, delay, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
  }, [appear, delay, v]);
  if (!appear) return <View style={style}>{children}</View>;
  const opacity = v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] });
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] });
  const rotate = v.interpolate({ inputRange: [0, 1], outputRange: ['-5deg', '0deg'] });
  return <Animated.View style={[style, { opacity, transform: [{ scale }, { rotate }] }]}>{children}</Animated.View>;
};

function usePressPulse() {
  const v = useRef(new Animated.Value(1)).current;
  const pulse = () =>
    Animated.sequence([
      Animated.timing(v, { toValue: 1.08, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(v, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
    ]).start();
  return { scale: v, pulse };
}

/* ------------------------------------------------------------------ */
/* Carta completa (360x520 escalada)                                   */
/* ------------------------------------------------------------------ */

const FullCard = ({ card, width, selected, disabled, onPress, animated = true }: Props & { width: number }) => {
  const s = width / W;
  const rarity = clampRarity(card.rarity);
  const rc = rarityColor(rarity);
  const ec = elementColor(card.element);
  const art = cardArtSource(card);
  const live = animated && !card.fainted && !disabled;
  const breath = useBreath(live);
  const { scale, pulse } = usePressPulse();
  const hpRatio = card.maxHp > 0 ? Math.max(0, Math.min(1, card.hp / card.maxHp)) : 0;
  const damaged = card.hp < card.maxHp;
  const artSize = ART * s;

  const body = (
    <Animated.View
      style={[
        styles.frame,
        {
          width,
          height: H * s,
          borderRadius: 18 * s,
          borderWidth: Math.max(2, 5 * s),
          borderColor: selected ? colors.gold : rc,
          boxShadow: `0 0 ${Math.round((rarity >= 2 ? 20 : 14) * s)}px ${withAlpha(selected ? colors.gold : rc, 0.5)}`,
          transform: [{ scale }],
        },
      ]}
    >
      {/* Borde interior dorado */}
      <View style={[styles.inner, { top: 3 * s, left: 3 * s, right: 3 * s, bottom: 3 * s, borderRadius: 13 * s }]} />

      {/* Ilustración */}
      <View style={[styles.artHolder, { left: 11 * s, top: 11 * s, width: artSize, height: artSize }]}>
        <ElementBackdrop color={ec} />
        {art ? (
          <Animated.Image source={art} fadeDuration={0} resizeMode="cover" style={[styles.pin, { width: artSize, height: artSize, transform: [{ scale: breath }] }]} />
        ) : (
          <Image source={images.icon} fadeDuration={0} resizeMode="contain" style={[styles.pin, styles.placeholder, { width: artSize, height: artSize }]} />
        )}
        {rarity >= 1 && <ArtShine size={artSize} rarity={rarity} active={live} />}
        {live && rarity >= 2 && <ArtSparkles size={artSize} rarity={rarity} color={rc} seed={hashSeed(card.name)} />}
        <View style={[styles.fill, styles.artBorder, { borderWidth: Math.max(1, 2 * s) }]} />

        <Chip text={`${rarityGems(rarity)} ${rarityName(rarity)}`} color={rc} s={s} style={{ left: 8 * s, top: 8 * s }} />
        <Chip text={card.element.toUpperCase()} color={ec} s={s} style={{ right: 8 * s, top: 8 * s }} />
      </View>

      {/* Placa del nombre */}
      <View style={[styles.plate, { left: 11 * s, top: 347 * s, width: artSize, height: 44 * s, borderRadius: 8 * s, borderWidth: Math.max(1, 2 * s), borderColor: rc }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55}
          style={[styles.name, textOutline(4 * s), { fontSize: 26 * s }]}>
          {card.name}
        </Text>
      </View>

      {/* Habilidad (las cifras son las que usa el motor JS) */}
      <Text numberOfLines={1} style={[styles.ability, { left: 15 * s, top: 397 * s, width: ART * s - 8 * s, fontSize: 16 * s }]}>
        ✦ {card.skillName}
      </Text>
      <Text numberOfLines={1} style={[styles.skillLine, { left: 15 * s, top: 419 * s, width: ART * s - 8 * s, fontSize: 13 * s }]}>
        Poder {card.skillPower} · {card.skillManaCost} maná · Vel {card.speed} · Maná {card.mana}
      </Text>
      {!!card.lore && (
        <Text numberOfLines={1} style={[styles.lore, { left: 15 * s, top: 438 * s, width: ART * s - 8 * s, fontSize: 12 * s }]}>
          {card.lore}
        </Text>
      )}

      {/* Cajas de stats */}
      <StatBox s={s} index={0} label="♥" value={damaged ? `${card.hp}/${card.maxHp}` : `HP ${card.hp}`} color={colors.statHp} fill={hpRatio} />
      <StatBox s={s} index={1} label="ATK" value={String(card.attack)} color={colors.statAtk} />
      <StatBox s={s} index={2} label="DEF" value={String(card.defense)} color={colors.statDef} />

      {/* Luz del borde */}
      {rarity >= 1 && <FrameGlow width={width - 2 * Math.max(2, 5 * s)} height={H * s - 2 * Math.max(2, 5 * s)} radius={14 * s} color={rc} rarity={rarity} active={live} />}

      {card.fainted && <FaintedOverlay s={s} />}
      {disabled && !card.fainted && <View style={[styles.fill, styles.dim]} />}
    </Animated.View>
  );

  if (!onPress) return body;
  return (
    <Pressable disabled={disabled} onPress={() => { pulse(); onPress(); }}>
      {body}
    </Pressable>
  );
};

const Chip = ({ text, color, s, style }: { text: string; color: string; s: number; style: ViewStyle }) => (
  <View style={[styles.chip, { borderColor: color, borderRadius: 8 * s, borderWidth: Math.max(1, 2 * s), paddingHorizontal: 9 * s, height: 26 * s }, style]}>
    <Text style={[styles.chipText, textOutline(3 * s), { color, fontSize: 13 * s }]}>{text}</Text>
  </View>
);

const StatBox = ({ s, index, label, value, color, fill }: { s: number; index: number; label: string; value: string; color: string; fill?: number }) => (
  <View
    style={[
      styles.statBox,
      {
        left: (11 + index * 112) * s,
        top: 463 * s,
        width: 104 * s,
        height: 38 * s,
        borderRadius: 9 * s,
        borderWidth: Math.max(1, 2 * s),
        borderColor: withAlpha(color, 0.85),
        backgroundColor: withAlpha(color, 0.14),
      },
    ]}
  >
    {fill !== undefined && fill < 1 && (
      <View style={[styles.statFill, { width: pct(fill), backgroundColor: withAlpha(fill > 0.5 ? color : fill > 0.25 ? colors.gold : colors.danger, 0.35) }]} />
    )}
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.statText, textOutline(3 * s), { color, fontSize: 16 * s }]}>
      {label} {value}
    </Text>
  </View>
);

const FaintedOverlay = ({ s }: { s: number }) => (
  <View style={[styles.fill, styles.fainted]}>
    <Text style={[styles.faintedText, textOutline(4 * s), { fontSize: 24 * s, borderRadius: 10 * s, borderWidth: Math.max(1, 2 * s), paddingHorizontal: 14 * s, paddingVertical: 6 * s }]}>
      FUERA DE COMBATE
    </Text>
  </View>
);

/* ------------------------------------------------------------------ */
/* Carta mini: vertical si es estrecha (banca), horizontal si no       */
/* ------------------------------------------------------------------ */

const CompactCard = ({ card, width, selected, disabled, onPress }: Props & { width: number }) => {
  const rarity = clampRarity(card.rarity);
  const rc = rarityColor(rarity);
  const ec = elementColor(card.element);
  const art = cardArtSource(card);
  const ratio = card.maxHp > 0 ? Math.max(0, Math.min(1, card.hp / card.maxHp)) : 0;
  const hpColor = ratio > 0.5 ? colors.good : ratio > 0.25 ? colors.gold : colors.danger;
  const vertical = width < 160;
  const { scale, pulse } = usePressPulse();
  const thumb = vertical ? width - 8 : 64;

  const artView = (
    <View style={[styles.miniArt, { width: thumb, height: thumb, borderColor: withAlpha(colors.gold, 0.8) }]}>
      <ElementBackdrop color={ec} />
      {art ? (
        <Image source={art} fadeDuration={0} resizeMode="cover" style={[styles.pin, { width: thumb - 2, height: thumb - 2 }]} />
      ) : (
        <Image source={images.icon} fadeDuration={0} resizeMode="contain" style={[styles.pin, styles.placeholder, { width: thumb - 2, height: thumb - 2 }]} />
      )}
      <View style={[styles.miniElement, { backgroundColor: ec }]} />
    </View>
  );

  const hpBar = (
    <View style={styles.miniTrack}>
      <View style={[styles.miniFill, { width: pct(ratio), backgroundColor: hpColor }]} />
    </View>
  );

  const body = (
    <Animated.View
      style={[
        styles.mini,
        vertical ? styles.miniVertical : styles.miniHorizontal,
        { borderColor: selected ? colors.gold : rc, boxShadow: `0 0 8px ${withAlpha(selected ? colors.gold : rc, 0.4)}`, transform: [{ scale }] },
        (disabled || card.fainted) && styles.miniDisabled,
      ]}
    >
      {artView}
      <View style={vertical ? styles.miniInfoV : styles.miniInfoH}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}
          style={[styles.miniName, textOutline(2), { fontSize: vertical ? 11 : 15 }]}>
          {card.name}
        </Text>
        {!vertical && (
          <Text style={[styles.miniMeta, { color: rc }]} numberOfLines={1}>
            {rarityGems(rarity)} <Text style={{ color: ec }}>{card.element}</Text>
            <Text style={styles.miniStats}>  ATK {card.attack} · DEF {card.defense} · VEL {card.speed}</Text>
          </Text>
        )}
        {hpBar}
        <Text style={[styles.miniHp, { fontSize: vertical ? 10 : 12 }]}>
          {card.fainted ? 'K.O.' : `${card.hp}/${card.maxHp}`}
        </Text>
      </View>
    </Animated.View>
  );

  if (!onPress) return body;
  return (
    <Pressable disabled={disabled} onPress={() => { pulse(); onPress(); }}>
      {body}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  // Sin aspectRatio: la altura la fija la carta (H * escala) para que no dependa de la imagen
  fullAspect: { width: '100%' },
  // Imágenes con tamaño fijo en dp: Android no las deja crecer a su tamaño original (512 px)
  pin: { position: 'absolute', left: 0, top: 0 },
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  frame: { backgroundColor: colors.cardBg, overflow: 'hidden' },
  inner: { position: 'absolute', borderWidth: 1, borderColor: withAlpha(colors.gold, 0.45) },
  artHolder: { position: 'absolute', overflow: 'hidden', backgroundColor: '#000' },
  artBorder: { borderColor: withAlpha(colors.gold, 0.85) },
  placeholder: { opacity: 0.35, transform: [{ scale: 0.55 }] },
  chip: { position: 'absolute', backgroundColor: colors.chipBg, justifyContent: 'center' },
  chipText: { fontFamily: fonts.serifBold },
  plate: { position: 'absolute', backgroundColor: colors.plate, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10 },
  name: { color: colors.gold, fontFamily: fonts.serifBold, textAlign: 'center' },
  ability: { position: 'absolute', color: colors.ability, fontFamily: fonts.serifBold },
  skillLine: { position: 'absolute', color: colors.text, fontFamily: fonts.serif, opacity: 0.9 },
  lore: { position: 'absolute', color: colors.muted, fontFamily: fonts.serif, fontStyle: 'italic' },
  statBox: { position: 'absolute', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  statFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  statText: { fontFamily: fonts.serifBold, paddingHorizontal: 4 },
  fainted: { backgroundColor: 'rgba(12,8,20,0.72)', justifyContent: 'center', alignItems: 'center' },
  faintedText: { color: colors.danger, fontFamily: fonts.serifBold, borderColor: colors.danger, backgroundColor: 'rgba(0,0,0,0.5)', transform: [{ rotate: '-12deg' }] },
  dim: { backgroundColor: 'rgba(12,8,20,0.45)' },

  mini: { backgroundColor: colors.cardBg, borderWidth: 2, borderRadius: 10, padding: 4 },
  miniVertical: { alignItems: 'center' },
  miniHorizontal: { flexDirection: 'row', alignItems: 'center' },
  miniDisabled: { opacity: 0.45 },
  miniArt: { borderRadius: 6, borderWidth: 1, overflow: 'hidden', backgroundColor: '#000' },
  miniElement: { position: 'absolute', right: 3, top: 3, width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: colors.outline },
  miniInfoV: { width: '100%', marginTop: 4 },
  miniInfoH: { flex: 1, marginLeft: 10 },
  miniName: { color: colors.gold, fontFamily: fonts.serifBold },
  miniMeta: { fontSize: 11, fontFamily: fonts.serifBold, marginTop: 2 },
  miniStats: { color: colors.muted, fontFamily: fonts.serif },
  miniTrack: { height: 5, borderRadius: 3, backgroundColor: 'rgba(15,8,36,0.95)', borderWidth: 1, borderColor: 'rgba(140,107,46,0.9)', marginTop: 4, overflow: 'hidden' },
  miniFill: { height: '100%' },
  miniHp: { color: colors.text, fontFamily: fonts.serif, marginTop: 2 },
});
