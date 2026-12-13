/**
 * Controlli rigorosi dello stato degli esercizi in corso, per ciò che arriva da fuori (file importati,
 * esportazione) e per l'elenco degli esercizi. Separato da `exstate.ts` perché il lettore di esercizi
 * (budget di JavaScript delle pagine) non ne ha bisogno: lì basta una lettura leggera.
 */
import { EXSTATE_AREA, EXSTATE_MAX, EXSTATE_VERSION, type ExerciseState, type ExstateFile } from './exstate';
import { read } from './storage';

const MAX_FIELDS = 12;
const MAX_FIELD_LEN = 200;
const MAX_STEPS = 50;

export const emptyExstate = (): ExstateFile => ({ v: EXSTATE_VERSION, items: {} });

const int = (x: unknown, max: number): number =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(0, Math.trunc(x))) : 0;

/** Normalizza un singolo esercizio; null se non ne resta nulla di sensato. */
export function sanitizeExerciseState(x: unknown): ExerciseState | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  const at = typeof o.at === 'number' && Number.isFinite(o.at) && o.at > 0 ? o.at : 0;
  if (!at) return null;
  const fields = Array.isArray(o.fields)
    ? o.fields.slice(0, MAX_FIELDS).map((f) => (typeof f === 'string' ? f.slice(0, MAX_FIELD_LEN) : ''))
    : [];
  const picked = Array.isArray(o.picked)
    ? [...new Set(o.picked.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < 100))]
    : [];
  const out: ExerciseState = {
    at,
    fields,
    picked,
    hints: int(o.hints, MAX_STEPS),
    revealed: int(o.revealed, MAX_STEPS),
    checked: o.checked === true,
  };
  if (typeof o.seed === 'number' && Number.isInteger(o.seed) && o.seed >= 0 && o.seed <= 0xffffffff)
    out.seed = o.seed;
  if (typeof o.self === 'number' && [0, 0.5, 1].includes(o.self)) out.self = o.self;
  return out;
}

export function sanitizeExstate(x: unknown): ExstateFile {
  const out = emptyExstate();
  const src =
    x && typeof x === 'object' && !Array.isArray(x) ? ((x as Record<string, unknown>).items ?? {}) : {};
  if (!src || typeof src !== 'object' || Array.isArray(src)) return out;
  for (const [id, v] of Object.entries(src as Record<string, unknown>)) {
    const s = id ? sanitizeExerciseState(v) : null;
    if (s) out.items[id] = s;
  }
  return capExstate(out);
}

export function capExstate(f: ExstateFile): ExstateFile {
  const ids = Object.keys(f.items);
  if (ids.length <= EXSTATE_MAX) return f;
  const keep = ids.sort((a, b) => f.items[b]!.at - f.items[a]!.at).slice(0, EXSTATE_MAX);
  return { v: EXSTATE_VERSION, items: Object.fromEntries(keep.map((id) => [id, f.items[id]!])) };
}

export const loadExstate = (courseId: string): ExstateFile =>
  sanitizeExstate(read<unknown>(courseId, EXSTATE_AREA, null));

/** Fusione di due export: per ogni esercizio vince lo stato più recente. */
export function mergeExstate(a: ExstateFile, b: ExstateFile): ExstateFile {
  const items = { ...a.items };
  for (const [id, s] of Object.entries(b.items)) if (!items[id] || s.at > items[id]!.at) items[id] = s;
  return capExstate({ v: EXSTATE_VERSION, items });
}
