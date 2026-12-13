/**
 * Stato di un esercizio in corso: variante (seme dei generati), risposte scritte, alternative scelte,
 * suggerimenti e passaggi aperti, correzione già chiesta. Sta in `sh:v1:<corso>:exstate` così chiudere
 * e riaprire la pagina (o cambiare scheda) non fa perdere nulla; entra nell'export («I miei dati»).
 * I tentativi veri e propri restano in `progress` (`saveAttempt`): qui c'è solo ciò che lo studente
 * sta facendo ora.
 */
import { read, update } from './storage';

export const EXSTATE_AREA = 'exstate';
export const EXSTATE_VERSION = 1;
/** Esercizi ricordati per corso: oltre, si scartano i meno recenti. */
export const EXSTATE_MAX = 300;
const MAX_FIELDS = 12;
const MAX_FIELD_LEN = 200;
const MAX_STEPS = 50;

export interface ExerciseState {
  /** Istante dell'ultima modifica (serve a tenere i più recenti e a fondere gli export). */
  at: number;
  /** Seme della variante, solo per i generati. */
  seed?: number;
  /** Risposte scritte, una per campo. */
  fields: string[];
  /** Alternative scelte (indici d'autore). */
  picked: number[];
  /** Suggerimenti aperti. */
  hints: number;
  /** Passaggi della soluzione aperti. */
  revealed: number;
  /** La correzione è già stata chiesta: al ritorno si rifà (senza contare un nuovo tentativo). */
  checked: boolean;
  /** Esercizi da autovalutare: punteggio scelto (0, 0.5, 1). */
  self?: number;
}

export interface ExstateFile {
  v: typeof EXSTATE_VERSION;
  items: Record<string, ExerciseState>;
}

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

function capExstate(f: ExstateFile): ExstateFile {
  const ids = Object.keys(f.items);
  if (ids.length <= EXSTATE_MAX) return f;
  const keep = ids.sort((a, b) => f.items[b]!.at - f.items[a]!.at).slice(0, EXSTATE_MAX);
  return { v: EXSTATE_VERSION, items: Object.fromEntries(keep.map((id) => [id, f.items[id]!])) };
}

/** Un esercizio con solo i valori iniziali non ha niente da ricordare. */
export const isBlankState = (s: Omit<ExerciseState, 'at'>, initialSeed?: number): boolean =>
  s.fields.every((f) => f === '') &&
  s.picked.length === 0 &&
  s.hints === 0 &&
  s.revealed === 0 &&
  !s.checked &&
  s.self === undefined &&
  (s.seed === undefined || s.seed === initialSeed);

export const loadExstate = (courseId: string): ExstateFile =>
  sanitizeExstate(read<unknown>(courseId, EXSTATE_AREA, null));

export const loadExerciseState = (courseId: string, exerciseId: string): ExerciseState | null =>
  loadExstate(courseId).items[exerciseId] ?? null;

/** Salva lo stato di un esercizio; `null` lo dimentica (esercizio ricominciato). */
export function saveExerciseState(
  courseId: string,
  exerciseId: string,
  state: Omit<ExerciseState, 'at'> | null,
  now = Date.now(),
): void {
  update<unknown>(courseId, EXSTATE_AREA, null, (raw) => {
    const f = sanitizeExstate(raw);
    if (state === null) delete f.items[exerciseId];
    else {
      const s = sanitizeExerciseState({ ...state, at: now });
      if (s) f.items[exerciseId] = s;
    }
    return capExstate(f);
  });
}

/** Fusione di due export: per ogni esercizio vince lo stato più recente. */
export function mergeExstate(a: ExstateFile, b: ExstateFile): ExstateFile {
  const items = { ...a.items };
  for (const [id, s] of Object.entries(b.items)) if (!items[id] || s.at > items[id]!.at) items[id] = s;
  return capExstate({ v: EXSTATE_VERSION, items });
}
