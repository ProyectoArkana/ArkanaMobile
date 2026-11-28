// Lógica pura del director de combate (sin React): traduce las líneas del registro del motor del
// servidor a eventos visuales y lleva una "foto" del estado que se va actualizando en cada impacto.
import { LogEntry, MatchView } from '../../types/match';

export type Side = 'me' | 'foe';

export type BattleEvent =
  | { kind: 'intro' }
  | { kind: 'send'; side: Side; index: number }
  | { kind: 'shield'; side: Side }
  | { kind: 'attack'; side: Side; damage: number; blocked: boolean; effect: 'super' | 'weak' | null; skill: string; ambiguous?: boolean }
  | { kind: 'ko'; side: Side }
  | { kind: 'skip'; side: Side };

export interface Snapshot {
  active: Record<Side, number>;
  hp: Record<Side, number[]>;
  fainted: Record<Side, boolean[]>;
  shields: Record<Side, number>;
}

export const other = (s: Side): Side => (s === 'me' ? 'foe' : 'me');

export const snapshotOf = (v: MatchView): Snapshot => ({
  active: { me: v.me.activeIndex, foe: v.opponent.activeIndex },
  hp: { me: (v.me.cards ?? []).map((c) => c.hp), foe: (v.opponent.cards ?? []).map((c) => c.hp) },
  fainted: { me: (v.me.cards ?? []).map((c) => c.fainted), foe: (v.opponent.cards ?? []).map((c) => c.fainted) },
  shields: { me: v.me.shields, foe: v.opponent.shields },
});

export const clone = (s: Snapshot): Snapshot => ({
  active: { ...s.active },
  hp: { me: [...s.hp.me], foe: [...s.hp.foe] },
  fainted: { me: [...s.fainted.me], foe: [...s.fainted.foe] },
  shields: { ...s.shields },
});

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Traduce una línea del registro del motor (engine.js → pushLog) a un evento visual */
export function parseLogEntry(entry: LogEntry, v: MatchView, snap: Snapshot): BattleEvent | null {
  const t = entry.text;
  const users: Record<Side, string> = { me: v.me.username, foe: v.opponent.username };
  const sideOf = (name: string): Side | null => (name === users.me ? 'me' : name === users.foe ? 'foe' : null);
  const cards = { me: v.me.cards ?? [], foe: v.opponent.cards ?? [] };
  const U = `(${esc(users.me)}|${esc(users.foe)})`;

  if (t.startsWith('¡Comienza la batalla')) return { kind: 'intro' };

  let m = t.match(new RegExp(`^${U} (?:envía|cambia) a (.+)\\.$`));
  if (m) {
    const side = sideOf(m[1])!;
    const name = m[2];
    const real = side === 'me' ? v.me.activeIndex : v.opponent.activeIndex;
    let index = cards[side][real]?.name === name ? real : cards[side].findIndex((c, i) => c.name === name && !snap.fainted[side][i]);
    if (index < 0) index = real;
    return { kind: 'send', side, index };
  }

  m = t.match(new RegExp(`^${U} activa un escudo`));
  if (m) return { kind: 'shield', side: sideOf(m[1])! };

  m = t.match(new RegExp(`^(.+) usa (.+), pero el escudo de ${U} bloquea`));
  if (m) {
    const defender = sideOf(m[3])!;
    return { kind: 'attack', side: other(defender), damage: 0, blocked: true, effect: null, skill: m[2] };
  }

  m = t.match(/^(.+) usa (.+) y hace (\d+) de daño a (.+?)\.( ¡Es muy efectivo!| No es muy efectivo\.\.\.)?$/);
  if (m) {
    const [, att, skill, dmg, def, note] = m;
    const damage = Number(dmg);
    const nameAt = (s: Side) => cards[s][snap.active[s]]?.name;
    let side: Side;
    let ambiguous = false;
    if (nameAt('me') === att && nameAt('foe') === def && nameAt('me') !== nameAt('foe')) side = 'me';
    else if (nameAt('foe') === att && nameAt('me') === def && nameAt('me') !== nameAt('foe')) side = 'foe';
    else {
      // Mismo nombre en los dos lados: el defensor es el que perdió esa vida en el estado nuevo
      // (exacta; o quedó en 0 por un golpe mayor que su vida; o recibió más de un golpe).
      const nextHp = (s: Side) => cards[s][snap.active[s]]?.hp ?? 0;
      const lost = (s: Side) => (snap.hp[s][snap.active[s]] ?? 0) - nextHp(s);
      const sides: Side[] = ['foe', 'me'];
      const defender =
        sides.find((s) => lost(s) === damage) ??
        sides.find((s) => nextHp(s) === 0 && lost(s) > 0 && lost(s) <= damage) ??
        sides.find((s) => lost(s) > damage) ??
        'foe';
      side = other(defender);
      ambiguous = nameAt('me') === nameAt('foe');
    }
    const effect = note?.includes('muy efectivo!') ? 'super' : note ? 'weak' : null;
    return { kind: 'attack', side, damage, blocked: false, effect, skill, ambiguous };
  }

  m = t.match(new RegExp(`^(.+) de ${U} queda fuera de combate`));
  if (m) return { kind: 'ko', side: sideOf(m[2])! };

  m = t.match(new RegExp(`^${U} no tiene acciones disponibles`));
  if (m) return { kind: 'skip', side: sideOf(m[1])! };

  return null; // fin de partida, abandono, etc.: lo muestra la pantalla de resultado
}


/** Aplica a la foto el efecto visible de un evento (el mismo que ya calculó el servidor) */
export function applyEvent(s: Snapshot, ev: BattleEvent): Snapshot {
  const c = clone(s);
  switch (ev.kind) {
    case 'send':
      c.active[ev.side] = ev.index;
      break;
    case 'shield':
      c.shields[ev.side] = Math.max(0, c.shields[ev.side] - 1);
      break;
    case 'attack': {
      const def = other(ev.side);
      const i = c.active[def];
      c.hp[def][i] = Math.max(0, c.hp[def][i] - ev.damage);
      break;
    }
    case 'ko': {
      const i = c.active[ev.side];
      c.hp[ev.side][i] = 0;
      c.fainted[ev.side][i] = true;
      break;
    }
  }
  return c;
}

export const initialLastLog = (v: MatchView) => {
  const start = v.log.find((e) => e.text.startsWith('¡Comienza la batalla'));
  const attacked = v.log.some((e) => / usa /.test(e.text));
  // Recién empezada: se reproduce la presentación. Si es una reconexión, no se repite nada.
  if (start && !attacked && v.turnNumber <= 1) return start.id - 1;
  return v.log.reduce((mx, e) => Math.max(mx, e.id), 0);
};

const sameHp = (a: Snapshot, b: Snapshot) => JSON.stringify(a.hp) === JSON.stringify(b.hp);

/**
 * Convierte las líneas nuevas del registro en la lista de eventos a animar. Si en un espejo
 * (misma carta en los dos lados) no se puede saber quién golpeó a quién por el texto, prueba las
 * combinaciones y se queda con la que reproduce exactamente la vida que mandó el servidor.
 */
export function planEvents(entries: LogEntry[], next: MatchView, start: Snapshot): BattleEvent[] {
  const truth = snapshotOf(next);
  const go = (i: number, s: Snapshot, acc: BattleEvent[]): BattleEvent[] | null => {
    if (i === entries.length) return sameHp(s, truth) ? acc : null;
    const ev = parseLogEntry(entries[i], next, s);
    if (!ev) return go(i + 1, s, acc);
    if (ev.kind === 'attack' && ev.ambiguous) {
      for (const side of [ev.side, other(ev.side)]) {
        const e = { ...ev, side };
        const r = go(i + 1, applyEvent(s, e), [...acc, e]);
        if (r) return r;
      }
      return null;
    }
    return go(i + 1, applyEvent(s, ev), [...acc, ev]);
  };
  const exact = go(0, start, []);
  if (exact) return exact;
  // Sin solución exacta (no debería pasar): lectura directa línea por línea
  const out: BattleEvent[] = [];
  let s = start;
  for (const e of entries) {
    const ev = parseLogEntry(e, next, s);
    if (ev) {
      out.push(ev);
      s = applyEvent(s, ev);
    }
  }
  return out;
}
