// Director de combate: convierte cada estado que manda el servidor en una secuencia animada.
// NO decide nada: lee las líneas nuevas del registro (log) que escribió el motor del servidor y las
// reproduce en orden (embestida, golpe, escudo, cambio, K.O.). Mientras tanto muestra la vida y la
// carta activa "de antes" y las va actualizando en el momento del impacto, como en Godot.
import { useCallback, useEffect, useRef, useState } from 'react';
import { MatchView } from '../../types/match';
import { applyEvent, BattleEvent, initialLastLog, planEvents, Side, Snapshot, snapshotOf } from './battleScript';

export type { BattleEvent, Side, Snapshot };

export type Player = (ev: BattleEvent, commit: () => void, snap: Snapshot) => Promise<void>;

export function useBattleDirector(view: MatchView, play: Player) {
  const [shown, setShown] = useState<MatchView>(view);
  const [snap, setSnapState] = useState<Snapshot>(() => snapshotOf(view));
  const [busy, setBusy] = useState(false);
  const snapRef = useRef(snap);
  const lastLog = useRef(initialLastLog(view));
  const queue = useRef<MatchView[]>([]);
  const running = useRef(false);
  const playRef = useRef(play);
  playRef.current = play;
  const alive = useRef(true);

  const setSnap = (s: Snapshot) => {
    snapRef.current = s;
    if (alive.current) setSnapState(s);
  };

  const pump = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    while (queue.current.length && alive.current) {
      const next = queue.current.shift()!;
      const fresh = next.log.filter((e) => e.id > lastLog.current);
      if (fresh.length) lastLog.current = fresh[fresh.length - 1].id;
      const ready = !!next.me.cards && !!next.opponent.cards;
      if (!ready || !fresh.length) {
        setShown(next);
        if (ready) setSnap(snapshotOf(next));
        continue;
      }

      setBusy(true);
      setShown(next);
      // Si cambió el tamaño de los arreglos (primer estado con cartas), partimos del estado nuevo
      let s = snapRef.current;
      if (s.hp.me.length !== (next.me.cards ?? []).length || s.hp.foe.length !== (next.opponent.cards ?? []).length) {
        s = snapshotOf(next);
        setSnap(s);
      }

      const events = planEvents(fresh, next, snapRef.current);
      for (const ev of events) {
        if (!alive.current) break;
        const commit = () => setSnap(applyEvent(snapRef.current, ev));
        try {
          await playRef.current(ev, commit, snapRef.current);
        } catch {
          commit();
        }
      }
      setSnap(snapshotOf(next));
      setBusy(false);
    }
    running.current = false;
  }, []);

  useEffect(() => {
    queue.current.push(view);
    pump();
  }, [view, pump]);

  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  return { shown, snap, busy };
}
