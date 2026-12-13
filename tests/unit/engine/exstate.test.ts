import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as E from '../../../src/engine/exstate';
import * as D from '../../../src/engine/exstate-data';
import * as S from '../../../src/engine/storage';
import * as X from '../../../src/engine/exportImport';

beforeEach(() => S.setStorageBackend(S.createMemoryBackend()));
afterEach(() => S.setStorageBackend(undefined));

const st = (over: Partial<E.ExerciseState> = {}): Omit<E.ExerciseState, 'at'> => ({
  fields: ['2 V'],
  picked: [],
  hints: 1,
  revealed: 0,
  checked: false,
  ...over,
});

describe('stato dell’esercizio in corso', () => {
  it('salva e rilegge variante, risposte, suggerimenti e correzione', () => {
    E.saveExerciseState('c', 'ex1', st({ seed: 42, revealed: 2, checked: true }), 100);
    expect(E.loadExerciseState('c', 'ex1')).toEqual({
      at: 100,
      seed: 42,
      fields: ['2 V'],
      picked: [],
      hints: 1,
      revealed: 2,
      checked: true,
    });
    expect(E.loadExerciseState('c', 'altro')).toBeNull();
    expect(E.loadExerciseState('altro-corso', 'ex1')).toBeNull();
  });

  it('`null` dimentica l’esercizio; lo stato iniziale non si salva', () => {
    E.saveExerciseState('c', 'a', st(), 1);
    E.saveExerciseState('c', 'b', st(), 2);
    E.saveExerciseState('c', 'a', null);
    expect(Object.keys(D.loadExstate('c').items)).toEqual(['b']);
    const blank = { fields: ['', ''], picked: [], hints: 0, revealed: 0, checked: false, seed: 7 };
    expect(E.isBlankState(blank, 7)).toBe(true);
    expect(E.isBlankState({ ...blank, seed: 8 }, 7)).toBe(false);
    expect(E.isBlankState({ ...blank, fields: ['', '3'] }, 7)).toBe(false);
    expect(E.isBlankState({ ...blank, self: 0 }, 7)).toBe(false);
  });

  it('normalizza valori corrotti senza lanciare', () => {
    for (const bad of [null, 'x', 5, [], { items: 3 }, { items: { a: 'no', b: null, c: { at: -1 } } }])
      expect(D.sanitizeExstate(bad).items).toEqual({});
    const s = D.sanitizeExerciseState({
      at: 5,
      fields: ['ok', 3, 'x'.repeat(500)],
      picked: [1, 1, -2, 2.5, 'a', 3],
      hints: 1e9,
      revealed: -4,
      checked: 'sì',
      seed: -1,
      self: 0.3,
    })!;
    expect(s.fields).toEqual(['ok', '', 'x'.repeat(200)]);
    expect(s.picked).toEqual([1, 3]);
    expect([s.hints, s.revealed, s.checked, s.seed, s.self]).toEqual([50, 0, false, undefined, undefined]);
    S.write('c', 'exstate', 'rotto');
    expect(D.loadExstate('c')).toEqual({ v: 1, items: {} });
  });

  it('ricorda al massimo EXSTATE_MAX esercizi, i più recenti', () => {
    const items: Record<string, unknown> = {};
    for (let i = 1; i <= E.EXSTATE_MAX + 20; i++) items[`e${i}`] = { at: i, ...st() };
    const f = D.sanitizeExstate({ v: 1, items });
    expect(Object.keys(f.items)).toHaveLength(E.EXSTATE_MAX);
    expect(f.items['e1']).toBeUndefined();
    expect(f.items[`e${E.EXSTATE_MAX + 20}`]).toBeDefined();
  });

  it('esportazione e importazione: fusione per esercizio, vince il più recente', () => {
    E.saveExerciseState('c', 'a', st({ hints: 1 }), 10);
    E.saveExerciseState('c', 'b', st({ hints: 2 }), 50);
    const file = X.validateExport({
      format: X.EXPORT_FORMAT,
      version: 1,
      exportedAt: '',
      data: {
        'sh:v1:c:exstate': {
          v: 1,
          items: {
            a: { at: 20, ...st({ hints: 3 }) },
            b: { at: 5, ...st({ hints: 9 }) },
            d: { at: 1, ...st() },
          },
        },
      },
    });
    expect(file.ok).toBe(true);
    if (!file.ok) return;
    X.applyImport(file.file, 'merge');
    const items = D.loadExstate('c').items;
    expect(items['a']!.hints).toBe(3);
    expect(items['b']!.hints).toBe(2);
    expect(items['d']).toBeDefined();
    // l'area compare nell'esportazione
    expect(Object.keys(X.buildExport().data)).toContain('sh:v1:c:exstate');
  });
});

describe('lettura leggera del lettore di esercizi', () => {
  it('valori corrotti nel file diventano quelli iniziali, senza lanciare', () => {
    for (const bad of [
      'x',
      5,
      null,
      [],
      { items: 3 },
      { items: [] },
      { items: { a: 4 } },
      { items: { a: [] } },
    ]) {
      S.write('c', 'exstate', bad);
      expect(E.loadExerciseState('c', 'a')).toBeNull();
    }
    S.write('c', 'exstate', {
      v: 1,
      items: {
        a: {
          at: 'ieri',
          fields: 'x',
          picked: 'y',
          hints: -3,
          revealed: 'sei',
          checked: 1,
          seed: 1.5,
          self: 3,
        },
      },
    });
    expect(E.loadExerciseState('c', 'a')).toEqual({
      at: 1,
      fields: [],
      picked: [],
      hints: 0,
      revealed: 0,
      checked: false,
    });
    S.write('c', 'exstate', {
      v: 1,
      items: {
        a: {
          at: 9,
          fields: ['1', 2, '3'],
          picked: [0, 2.5, -1, 'z', 3],
          hints: 99,
          revealed: 4,
          checked: true,
          seed: 0,
          self: 0.5,
        },
      },
    });
    expect(E.loadExerciseState('c', 'a')).toEqual({
      at: 9,
      fields: ['1', '', '3'],
      picked: [0, 3],
      hints: 50,
      revealed: 4,
      checked: true,
      seed: 0,
      self: 0.5,
    });
  });

  it('salvare su un file corrotto riparte da zero; esercizi con valori fuori misura', () => {
    S.write('c', 'exstate', 'rotto');
    E.saveExerciseState('c', 'a', st(), 5);
    expect(Object.keys(D.loadExstate('c').items)).toEqual(['a']);
    S.write('c', 'exstate', { v: 1, items: [] });
    E.saveExerciseState('c', 'b', st(), 6);
    expect(Object.keys(D.loadExstate('c').items)).toEqual(['b']);
    E.saveExerciseState('c', 'inesistente', null);
    expect(Object.keys(D.loadExstate('c').items)).toEqual(['b']);
  });

  it('versione rigorosa: campi, scelte e semi fuori misura', () => {
    expect(D.sanitizeExerciseState({ at: 1, fields: 'x', picked: 'y', seed: 2 ** 33, self: 1 })).toEqual({
      at: 1,
      fields: [],
      picked: [],
      hints: 0,
      revealed: 0,
      checked: false,
      self: 1,
    });
    expect(D.sanitizeExerciseState({ at: 1, seed: 7, hints: 3.9, revealed: NaN })).toMatchObject({
      seed: 7,
      hints: 3,
      revealed: 0,
    });
    expect(D.sanitizeExerciseState([])).toBeNull();
    // un id vuoto non è un esercizio
    expect(Object.keys(D.sanitizeExstate({ items: { '': { at: 1 }, ok: { at: 2 } } }).items)).toEqual(['ok']);
  });

  it('fusione: nessun esercizio in comune e uno più recente da entrambe le parti', () => {
    const a = D.sanitizeExstate({ items: { x: { at: 5, hints: 1 } } });
    const b = D.sanitizeExstate({ items: { x: { at: 2, hints: 2 }, y: { at: 1 } } });
    const m = D.mergeExstate(a, b);
    expect(m.items['x']!.hints).toBe(1);
    expect(Object.keys(m.items).sort()).toEqual(['x', 'y']);
  });
});
