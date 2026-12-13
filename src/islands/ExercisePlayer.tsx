/** @jsxImportSource preact */
/**
 * Esercizio interattivo: enunciato, figura, risposta (con unità, complessi,
 * scelte), verifica con feedback sugli errori tipici, suggerimenti, soluzione
 * a passi rivelabili, "nuova variante" per i generati. Salva i tentativi in
 * `sh:v1:<courseId>:progress` e l'esercizio in corso (variante, risposte, suggerimenti e passaggi aperti,
 * correzione) in `sh:v1:<courseId>:exstate`: chiudendo e riaprendo la pagina si riprende da dove si era. Con `exercise.detailsUrl` (pagina di un argomento)
 * passi e spiegazioni delle scelte non sono nelle props: si scaricano da
 * `dati/<argomento>.json` al primo suggerimento, passo o verifica.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ExerciseData, TopicData } from '../engine/course-data';
import { answerHelpKey } from '../engine/course-data';
import { feedbackText, gradeAnswers, gradeChoice, type MultiResult } from '../engine/grading';
import { toAnswerSpec } from '../engine/exam';
import { exerciseStatus, loadProgress, saveAttempt, type ProgressState } from '../engine/progress';
import { choiceOrder, deriveSeed, randomSeed } from '../engine/random';
import { formatExpected, generatedContent, staticContent, type Content } from './lib/exercise-content';
import type { ExerciseState } from '../engine/exstate';
import { readRaw, storageKey } from '../engine/storage';
import { fetchJson, useStored } from './lib/hooks';
import { t, type Lang } from './lib/i18n';
import './islands.css';

export interface ExercisePlayerProps {
  lang: Lang;
  courseId: string;
  exercise: ExerciseData;
  /** Numero mostrato nel titolo (es. 3 → «Esercizio 3»). */
  number?: number;
  headingLevel?: 2 | 3;
  /** Seme iniziale per i generati (default: derivato dall'id, stabile tra SSR e client). */
  seed?: number;
  /**
   * Slot di Astro con enunciato e figura della variante statica già resi (pagina di un argomento):
   * l'HTML resta nella pagina una volta sola, non anche nelle props.
   */
  statement?: ComponentChildren;
  figure?: ComponentChildren;
  /** Slot `c<i>` (testo della scelta i) e `l<i>` (etichetta del campo i), come sopra. */
  [slot: `c${number}` | `l${number}`]: ComponentChildren;
}

const STATUS_CLASS: Record<string, string> = {
  correct: 'is-correct',
  partial: 'is-partial',
  wrong: 'is-wrong',
  invalid: 'is-wrong',
  blank: '',
};

/** Stato dell'esercizio in corso: modulo a parte, scaricato solo se serve (budget di JavaScript). */
const exstate = () => import('../engine/exstate');

export default function ExercisePlayer({
  lang,
  courseId,
  exercise,
  number,
  headingLevel = 3,
  seed: seed0,
  statement,
  figure,
  ...slots
}: ExercisePlayerProps) {
  // Id derivati dall'esercizio: useId si ripete tra isole diverse (radici Preact separate).
  const uid = `ex-${exercise.id}`;
  const generated = exercise.kind === 'generated' && !!exercise.generator;
  const [seed, setSeed] = useState<number>(seed0 ?? 1);
  const pregenerated = generated && exercise.pregeneratedSeed !== undefined;
  const [content, setContent] = useState<Content | null>(
    generated && !pregenerated ? null : staticContent(exercise),
  );
  const [genError, setGenError] = useState(false);
  // Testi completi (passi, spiegazioni) della variante statica, se le props sono la versione leggera.
  const [full, setFull] = useState<ExerciseData | null>(null);
  const [details, setDetails] = useState<'idle' | 'loading' | 'error'>('idle');
  const focusStep = useRef<number | null>(null);
  const [fields, setFieldsState] = useState<string[]>([]);
  // Copia sincrona: input rapidi in più campi non devono leggere uno stato vecchio.
  const fieldsRef = useRef<string[]>([]);
  const setFields = (next: string[]) => {
    fieldsRef.current = next;
    setFieldsState(next);
  };
  const [picked, setPicked] = useState<number[]>([]);
  const [result, setResult] = useState<MultiResult | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [hints, setHints] = useState(0);
  const [progress] = useStored<ProgressState | null>(
    courseId,
    'progress',
    () => loadProgress(courseId),
    null,
  );

  useEffect(() => {
    if (!generated) return;
    // variante già resa a build-time: niente generatori né KaTeX nel browser
    if (seed === exercise.pregeneratedSeed) {
      contentSeed.current = seed;
      setContent(staticContent(full ?? exercise));
      return;
    }
    let alive = true;
    setContent(null);
    setGenError(false);
    generatedContent(courseId, exercise.generator!, seed, lang)
      .then((c) => {
        if (!alive) return;
        contentSeed.current = seed;
        setContent(c);
      })
      .catch(() => alive && setGenError(true));
    return () => {
      alive = false;
    };
  }, [generated, seed, courseId, exercise, lang]);

  const staticVariant = !generated || seed === exercise.pregeneratedSeed;
  /** Slot della variante statica (HTML già nella pagina), se la pagina li passa. */
  const slot = (name: `c${number}` | `l${number}`): ComponentChildren =>
    staticVariant ? (slots as Record<string, ComponentChildren>)[name] : undefined;
  /** Il contenuto mostrato è la versione leggera: mancano passi e spiegazioni. */
  const lazy = !!exercise.detailsUrl && !full && staticVariant;
  const loadDetails = () => {
    if (!lazy || details === 'loading') return;
    setDetails('loading');
    fetchJson<TopicData>(exercise.detailsUrl!)
      .then((d) => {
        const ex = d.exercises.find((x) => x.id === exercise.id);
        if (!ex) throw new Error(`esercizio assente: ${exercise.id}`);
        setFull(ex);
        setDetails('idle');
      })
      .catch(() => setDetails('error'));
  };
  useEffect(() => {
    if (!full || !staticVariant) return;
    setContent(staticContent(full));
    const i = focusStep.current;
    focusStep.current = null;
    if (i !== null) requestAnimationFrame(() => document.getElementById(`${uid}-s${i}`)?.focus());
  }, [full]);

  const reset = () => {
    selfResult.current = null;
    setFields([]);
    setPicked([]);
    setResult(null);
    setRevealed(0);
    setHints(0);
  };

  // ── Stato dell'esercizio in corso: ripreso all'apertura, salvato a ogni modifica ──────────────
  // Al primo render (anche sul server) il componente parte vuoto, così l'HTML statico non dipende da
  // localStorage; l'effetto qui sotto rimette variante, risposte, suggerimenti e correzione.
  /** Punteggio scelto negli esercizi da autovalutare (per salvarlo). */
  const selfResult = useRef<number | null>(null);
  const firstSave = useRef(true);
  /** Correzione da rifare appena il contenuto della variante salvata è pronto. */
  const pendingCheck = useRef<object | null>(null);
  /** Seme a cui appartiene `content` (il contenuto della variante vecchia resta finché arriva la nuova). */
  const contentSeed = useRef<number | null>(null);
  useEffect(() => {
    // senza niente di salvato (primo accesso) il modulo non si scarica nemmeno
    if (readRaw(storageKey(courseId, 'exstate')) === null) return;
    void exstate().then(({ loadExerciseState }) => {
      const saved = loadExerciseState(courseId, exercise.id);
      if (saved) restore(saved);
    });
  }, []);
  const restore = (saved: ExerciseState) => {
    if (generated && saved.seed !== undefined && saved.seed !== seed) setSeed(saved.seed);
    setFields(saved.fields);
    setPicked(saved.picked);
    setHints(saved.hints);
    setRevealed(saved.revealed);
    selfResult.current = saved.self ?? null;
    if (saved.checked || saved.self !== undefined) pendingCheck.current = {};
    if (saved.hints > 0 || saved.revealed > 0 || saved.checked) loadDetails();
  };

  // Rifà la correzione dello stato ripreso, senza registrare un nuovo tentativo.
  useEffect(() => {
    const pending = pendingCheck.current;
    if (!pending || !content) return;
    if (generated && !staticVariant && contentSeed.current !== seed) return;
    pendingCheck.current = null;
    const sc = selfResult.current;
    if (sc !== null) setResult(selfGraded_(sc));
    else setResult(gradeNow(fieldsRef.current));
  }, [content, seed]);

  // Salvataggio (con un attimo di attesa mentre si scrive) e subito alla chiusura della pagina.
  const snapshot = useRef<(() => void) | null>(null);
  useEffect(() => {
    // la prima esecuzione è quella dello stato vuoto del primo render: non deve cancellare quello salvato
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    if (pendingCheck.current) return;
    const state = {
      ...(generated ? { seed } : {}),
      fields,
      picked,
      hints,
      revealed,
      checked:
        !!result && result.status !== 'blank' && result.status !== 'invalid' && selfResult.current === null,
      ...(selfResult.current !== null ? { self: selfResult.current } : {}),
    };
    // il modulo parte a scaricarsi alla prima modifica; la scrittura aspetta un attimo comunque
    const loading = exstate();
    const write = () => {
      snapshot.current = null;
      void loading.then(({ isBlankState, saveExerciseState }) =>
        saveExerciseState(courseId, exercise.id, isBlankState(state, seed0 ?? 1) ? null : state),
      );
    };
    snapshot.current = write;
    const id = setTimeout(write, 250);
    return () => clearTimeout(id);
  }, [fields, picked, hints, revealed, result, seed]);
  useEffect(() => {
    const flush = () => snapshot.current?.();
    addEventListener('pagehide', flush);
    return () => {
      removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  // Alternative rimescolate per esercizio, variante e giro: il giro è il numero di tentativi già
  // fatti, letto una volta all'apertura (SSR e primo render: giro 0, stesso ordine) e poi fermo
  // finché la pagina resta aperta. `picked` resta negli indici d'autore: la correzione non cambia.
  const [round, setRound] = useState(0);
  const roundRead = useRef(false);
  useEffect(() => {
    if (!progress || roundRead.current) return;
    roundRead.current = true;
    setRound(progress.exercises[exercise.id]?.attempts.length ?? 0);
  }, [progress]);
  const order = useMemo(
    () => (content?.choices ? choiceOrder(content.choices, deriveSeed(exercise.id, seed, round)) : []),
    [content, seed, round],
  );
  const multiple = useMemo(() => (content?.choices?.filter((c) => c.correct).length ?? 0) > 1, [content]);
  const status = exerciseStatus(progress?.exercises[exercise.id]);
  const attempts = progress?.exercises[exercise.id]?.attempts.length ?? 0;
  const steps = content?.steps ?? [];
  const stepTotal = lazy ? (exercise.stepCount ?? 0) : steps.length;
  const selfGraded = !!content && content.answer.length === 0 && !content.choices?.length;
  const H = `h${headingLevel}` as 'h2' | 'h3';
  const title = number !== undefined ? t(lang, 'exercise.title', { n: number }) : exercise.title;

  const selfGraded_ = (score: number): MultiResult => ({
    status: score === 1 ? 'correct' : score > 0 ? 'partial' : 'wrong',
    score,
    fields: [],
  });

  function gradeNow(current: string[]): MultiResult {
    return content!.choices?.length
      ? gradeChoice({ correct: content!.choices.flatMap((c, i) => (c.correct ? [i] : [])) }, picked)
      : gradeAnswers(
          content!.answer.map(toAnswerSpec),
          content!.answer.map((_, i) => current[i] ?? ''),
        );
  }

  const check = (current: string[] = fieldsRef.current) => {
    if (!content) return;
    // spiegazioni delle scelte: arrivano con i testi completi
    if (content.choices?.length) loadDetails();
    const r = gradeNow(current);
    setResult(r);
    if (r.status !== 'blank' && r.status !== 'invalid') {
      saveAttempt(courseId, exercise.id, {
        at: Date.now(),
        score: r.score,
        ...(generated ? { seed } : {}),
        ...(hints ? { hints } : {}),
        ...(revealed > 0 ? { revealed: true } : {}),
      });
    }
  };

  const selfGrade = (score: number) => {
    selfResult.current = score;
    saveAttempt(courseId, exercise.id, { at: Date.now(), score });
    setResult(selfGraded_(score));
  };

  const detailsStatus =
    details === 'error' ? (
      <p class="sh-alert sh-alert--danger" role="alert">
        {t(lang, 'engine.loadError')}{' '}
        <button type="button" class="btn" onClick={loadDetails}>
          {t(lang, 'engine.retry')}
        </button>
      </p>
    ) : (
      <p class="sh-muted" aria-busy="true">
        {t(lang, 'engine.loading')}
      </p>
    );

  const message = result
    ? {
        correct: 'exercise.correct',
        partial: 'exercise.partial',
        wrong: 'exercise.wrong',
        invalid: 'exercise.invalid',
        blank: 'exercise.blank',
      }[result.status]
    : null;

  return (
    <article
      class={`sh-exercise sh-card ${result ? STATUS_CLASS[result.status] : ''}`}
      aria-labelledby={`${uid}-h`}
      data-note-id={`esercizi/${exercise.id}`}
      id={exercise.id}
    >
      <header class="sh-exercise__head">
        <H id={`${uid}-h`} class="sh-exercise__title">
          {title}
        </H>
        <ul class="sh-tags" aria-label={t(lang, 'engine.status')}>
          <li class={`sh-tag sh-tag--d${exercise.difficulty}`}>
            {t(lang, `engine.difficulty.${exercise.difficulty}`)}
          </li>
          {generated && <li class="sh-tag">{t(lang, 'engine.generated')}</li>}
          <li class={`sh-tag sh-tag--${status}`} data-status={status}>
            {t(lang, `engine.status.${status}`)}
            {attempts > 0 && (
              <span class="sh-visually-hidden">, {t(lang, 'exercise.attempts', { n: attempts })}</span>
            )}
          </li>
        </ul>
        <span class="sh-note-slot" data-note-slot />
      </header>
      {exercise.fallback && <p class="sh-note">{t(lang, 'engine.fallback')}</p>}

      {genError ? (
        <p class="sh-alert sh-alert--danger" role="alert">
          {t(lang, 'exercise.generatorError')}
        </p>
      ) : !content ? (
        <p class="sh-muted" aria-busy="true">
          {t(lang, 'engine.loading')}
        </p>
      ) : (
        <>
          {staticVariant && statement ? (
            statement
          ) : (
            <div
              class="sh-exercise__statement prose"
              dangerouslySetInnerHTML={{ __html: content.statementHtml }}
            />
          )}
          {staticVariant && statement
            ? figure
            : content.figureSvg && (
                <figure
                  class="sh-figure"
                  role="group"
                  aria-label={t(lang, 'exercise.figure')}
                  dangerouslySetInnerHTML={{ __html: content.figureSvg }}
                />
              )}

          {content.choices?.length ? (
            <fieldset class="sh-choices">
              <legend>{t(lang, multiple ? 'exercise.chooseMany' : 'exercise.choose')}</legend>
              {order.map((i) => {
                const c = content.choices![i]!;
                const on = picked.includes(i);
                const mark = result ? (c.correct ? 'is-correct' : on ? 'is-wrong' : '') : '';
                return (
                  <label class={`sh-choice ${mark}`} key={i}>
                    <input
                      type={multiple ? 'checkbox' : 'radio'}
                      name={`${uid}-c`}
                      aria-label={c.label}
                      checked={on}
                      onChange={() =>
                        setPicked(multiple ? (on ? picked.filter((x) => x !== i) : [...picked, i]) : [i])
                      }
                    />
                    {slot(`c${i}`) ?? <span dangerouslySetInnerHTML={{ __html: c.html }} />}
                    {result && c.explanationHtml && (on || c.correct) && (
                      <span class="sh-choice__why" dangerouslySetInnerHTML={{ __html: c.explanationHtml }} />
                    )}
                  </label>
                );
              })}
            </fieldset>
          ) : selfGraded ? (
            <p class="sh-muted">{t(lang, 'exercise.selfCheck')}</p>
          ) : (
            <div class="sh-fields">
              {content.answer.map((a, i) => {
                const fr = result?.fields[i];
                const id = `${uid}-f${i}`;
                return (
                  <div class={`sh-field ${fr ? STATUS_CLASS[fr.status] : ''}`} key={`${seed}-${i}`}>
                    {slot(`l${i}`) ? (
                      <label for={id}>{slot(`l${i}`)}</label>
                    ) : a.labelHtml ? (
                      <label for={id} dangerouslySetInnerHTML={{ __html: a.labelHtml }} />
                    ) : (
                      <label for={id}>{a.label}</label>
                    )}
                    <div class="sh-field__row">
                      <input
                        id={id}
                        class="sh-input"
                        // etichette di sole formule: il nome accessibile viene dal testo semplice
                        aria-label={a.labelHtml || slot(`l${i}`) ? a.label : undefined}
                        type="text"
                        inputMode="text"
                        autoComplete="off"
                        spellcheck={false}
                        value={fields[i] ?? ''}
                        aria-describedby={`${uid}-help${fr ? ` ${id}-fb` : ''}`}
                        aria-invalid={fr ? fr.status === 'wrong' || fr.status === 'invalid' : undefined}
                        onInput={(e) => {
                          const next = [...fieldsRef.current];
                          next[i] = (e.target as HTMLInputElement).value;
                          setFields(next);
                        }}
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter') return;
                          // Valore letto dal campo: lo stato potrebbe non essere ancora aggiornato.
                          const next = [...fieldsRef.current];
                          next[i] = (e.target as HTMLInputElement).value;
                          setFields(next);
                          check(next);
                        }}
                      />
                      {a.unit && (
                        <span class="sh-field__unit" aria-label={t(lang, 'exercise.unit', { unit: a.unit })}>
                          {a.unit}
                        </span>
                      )}
                    </div>
                    {fr && fr.feedback.length > 0 && (
                      <ul id={`${id}-fb`} class="sh-feedback">
                        {fr.feedback.map((code) => (
                          <li key={code}>{feedbackText(code, lang)}</li>
                        ))}
                      </ul>
                    )}
                    {fr && revealed >= stepTotal && stepTotal > 0 && fr.status !== 'correct' && (
                      <p class="sh-muted">
                        {t(lang, 'exercise.expected', { value: formatExpected(a, lang) })}
                      </p>
                    )}
                  </div>
                );
              })}
              <p id={`${uid}-help`} class="sh-help">
                {t(lang, answerHelpKey(content.answer))}
              </p>
            </div>
          )}

          <div class="sh-actions">
            {!selfGraded && (
              <button type="button" class="btn btn--primary" onClick={() => check()}>
                {t(lang, 'exercise.check')}
              </button>
            )}
            {stepTotal > 0 && revealed === 0 && (
              <button
                type="button"
                class="btn"
                aria-describedby={hints > 0 ? `${uid}-hint` : undefined}
                onClick={() => {
                  loadDetails();
                  setHints((h) => Math.min(h + 1, stepTotal));
                }}
                disabled={hints >= stepTotal}
              >
                {t(lang, 'exercise.hint')}
              </button>
            )}
            {generated && (
              <button
                type="button"
                class="btn btn--ghost"
                onClick={() => {
                  reset();
                  setSeed(randomSeed());
                }}
              >
                {t(lang, 'exercise.newVariant')}
              </button>
            )}
            {(result || hints > 0 || revealed > 0 || fields.some((f) => f !== '') || picked.length > 0) && (
              <button type="button" class="btn btn--ghost" onClick={reset}>
                {t(lang, 'exercise.restart')}
              </button>
            )}
          </div>

          <div class="sh-live" role="status" aria-live="polite">
            {message && <p class={`sh-result ${STATUS_CLASS[result!.status]}`}>{t(lang, message)}</p>}
          </div>

          {hints > 0 && revealed === 0 && lazy && detailsStatus}
          {hints > 0 && revealed === 0 && !lazy && (
            <ol id={`${uid}-hint`} class="sh-hints" aria-label={t(lang, 'exercise.hint')}>
              {steps.slice(0, hints).map((s, i) => (
                <li key={i} dangerouslySetInnerHTML={{ __html: s.titleHtml }} />
              ))}
            </ol>
          )}

          {stepTotal > 0 && (
            <section class="sh-solution" aria-label={t(lang, 'exercise.solution')}>
              {revealed > 0 && lazy && detailsStatus}
              {revealed > 0 && !lazy && (
                <ol class="sh-steps">
                  {steps.slice(0, revealed).map((s, i) => (
                    <li key={i} class="sh-step" tabIndex={-1} id={`${uid}-s${i}`}>
                      <p class="sh-step__title">
                        <span class="sh-visually-hidden">
                          {t(lang, 'exercise.step', { n: i + 1, total: steps.length })}:{' '}
                        </span>
                        <span dangerouslySetInnerHTML={{ __html: s.titleHtml }} />
                      </p>
                      <div class="prose" dangerouslySetInnerHTML={{ __html: s.bodyHtml }} />
                    </li>
                  ))}
                </ol>
              )}
              <div class="sh-actions">
                {revealed < stepTotal && (
                  <>
                    <button
                      type="button"
                      class="btn"
                      aria-expanded={revealed > 0}
                      onClick={() => {
                        setRevealed(revealed + 1);
                        if (lazy) {
                          focusStep.current = revealed;
                          loadDetails();
                        } else
                          requestAnimationFrame(() =>
                            document.getElementById(`${uid}-s${revealed}`)?.focus(),
                          );
                      }}
                    >
                      {t(lang, 'exercise.showStep')}
                    </button>
                    <button
                      type="button"
                      class="btn btn--ghost"
                      onClick={() => {
                        loadDetails();
                        setRevealed(stepTotal);
                      }}
                    >
                      {t(lang, 'exercise.showSolution')}
                    </button>
                  </>
                )}
                {revealed > 0 && (
                  <button type="button" class="btn btn--ghost" onClick={() => setRevealed(0)}>
                    {t(lang, 'exercise.hideSolution')}
                  </button>
                )}
              </div>
              {selfGraded && !lazy && revealed >= stepTotal && (
                <div class="sh-actions" role="group" aria-label={t(lang, 'exam.selfGrade')}>
                  <button type="button" class="btn" onClick={() => selfGrade(0)}>
                    {t(lang, 'exercise.self.0')}
                  </button>
                  <button type="button" class="btn" onClick={() => selfGrade(0.5)}>
                    {t(lang, 'exercise.self.05')}
                  </button>
                  <button type="button" class="btn btn--primary" onClick={() => selfGrade(1)}>
                    {t(lang, 'exercise.self.1')}
                  </button>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </article>
  );
}
