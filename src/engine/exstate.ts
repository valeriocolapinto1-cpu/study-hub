/**
 * Stato di un esercizio in corso: variante (seme dei generati), risposte scritte, alternative scelte,
 * suggerimenti e passaggi aperti, correzione già chiesta. Sta in `sh:v1:<corso>:exstate` così chiudere
 * e riaprire la pagina (o cambiare scheda) non fa perdere nulla; entra nell'export («I miei dati»).
 * I tentativi veri e propri restano in `progress` (`saveAttempt`): qui c'è solo ciò che lo studente
 * sta facendo ora.
 *
 * Questo modulo è quello del lettore di esercizi: leggero. Controlli rigorosi, fusione e lettura
 * dell'intero file stanno in `exstate-data.ts`.
 */
import { read, update } from './storage';

export const EXSTATE_AREA = 'exstate';
export const EXSTATE_VERSION = 1;
/** Esercizi ricordati per corso importando o leggendo il file intero: oltre, si scartano i meno recenti (il lettore salva una voce per esercizio, quindi non supera il numero degli esercizi). */
export const EXSTATE_MAX = 300;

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

/** Un esercizio con solo i valori iniziali non ha niente da ricordare. */
export const isBlankState = (s: Omit<ExerciseState, 'at'>, initialSeed?: number): boolean =>
  s.fields.every((f) => f === '') &&
  s.picked.length === 0 &&
  !s.hints &&
  !s.revealed &&
  !s.checked &&
  s.self === undefined &&
  (s.seed === undefined || s.seed === initialSeed);

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** Stato di un solo esercizio, con controlli minimi: i valori strani diventano quelli iniziali. */
export function loadExerciseState(courseId: string, exerciseId: string): ExerciseState | null {
  const f = read<unknown>(courseId, EXSTATE_AREA, null);
  const x = isObj(f) && isObj(f.items) ? f.items[exerciseId] : null;
  if (!isObj(x)) return null;
  const n = (v: unknown, max = 1e9) => (typeof v === 'number' && v > 0 ? Math.min(max, Math.trunc(v)) : 0);
  const s: ExerciseState = {
    at: n(x.at) || 1,
    fields: Array.isArray(x.fields) ? x.fields.slice(0, 12).map((v) => (typeof v === 'string' ? v : '')) : [],
    picked: Array.isArray(x.picked) ? x.picked.filter((v) => Number.isInteger(v) && v >= 0) : [],
    hints: n(x.hints, 50),
    revealed: n(x.revealed, 50),
    checked: x.checked === true,
  };
  if (Number.isInteger(x.seed) && (x.seed as number) >= 0) s.seed = x.seed as number;
  if (x.self === 0 || x.self === 0.5 || x.self === 1) s.self = x.self;
  return s;
}

/** Salva lo stato di un esercizio; `null` lo dimentica (esercizio ricominciato). */
export function saveExerciseState(
  courseId: string,
  exerciseId: string,
  state: Omit<ExerciseState, 'at'> | null,
  now = Date.now(),
): void {
  update<unknown>(courseId, EXSTATE_AREA, null, (raw) => {
    const items: Record<string, ExerciseState> =
      isObj(raw) && isObj(raw.items) ? ({ ...(raw.items as object) } as Record<string, ExerciseState>) : {};
    if (state === null) delete items[exerciseId];
    else items[exerciseId] = { ...state, at: now };
    return { v: EXSTATE_VERSION, items };
  });
}
