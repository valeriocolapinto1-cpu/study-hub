/**
 * Capitoli del formulario: una pagina per capitolo (`formulario/<capitolo>/`), indice dei capitoli in
 * `formulario/` e formulario completo solo nella pagina di stampa (`formulario/stampa/`).
 *
 * Il capitolo è il gruppo degli argomenti (`topic.group`, come nell'indice della teoria); gli argomenti
 * senza formule e i capitoli rimasti vuoti non compaiono. Lo slug viene dal titolo italiano del gruppo
 * (uguale nelle due lingue, come gli id degli argomenti); senza gruppo, dall'id del primo argomento.
 * Modulo puro (niente `astro:content`): le pagine e la ricerca gli passano argomenti e formule.
 */

interface Localized {
  it: string;
  en?: string | undefined;
}
interface ChapterTopic {
  id: string;
  order: number;
  group?: Localized | undefined;
}
interface ChapterFormula {
  id: string;
  topic: string;
  /** Opzionali: servono solo a stimare il peso della pagina del capitolo. */
  latex?: string | undefined;
  label?: { it: string } | undefined;
}

/**
 * Peso massimo (caratteri di LaTeX + nome) di una pagina di capitolo: oltre, il capitolo si divide per
 * argomenti in più pagine, per restare sotto il limite di dimensione delle pagine (300 KB, `html-size`).
 * Calibrato sulle pagine reali: ~3300 caratteri ≈ 270 KB di HTML.
 */
const MAX_CHAPTER_WEIGHT = 3300;
const weight = (f: ChapterFormula) => (f.latex?.length ?? 0) + (f.label?.it.length ?? 0);

export interface FormularyChapter<T extends ChapterTopic, F extends ChapterFormula> {
  slug: string;
  /** Gruppo degli argomenti (titolo del capitolo), assente per gli argomenti senza gruppo. */
  group: Localized | undefined;
  items: { topic: T; formulas: F[] }[];
  count: number;
}

/** Segmenti riservati sotto `formulario/`: non possono essere lo slug di un capitolo. */
const RESERVED = new Set(['stampa']);

/** Slug leggibile: minuscole senza accenti, parole separate da `-`, al massimo 60 caratteri a parola intera. */
export function chapterSlug(s: string): string {
  const words = s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  let out = '';
  for (const w of words) {
    if (out && out.length + 1 + w.length > 60) break;
    out = out ? `${out}-${w}` : w;
  }
  return out;
}

export function formularyChapters<T extends ChapterTopic, F extends ChapterFormula>(
  topics: T[],
  formulas: F[],
): FormularyChapter<T, F>[] {
  const sorted = [...topics].sort((a, b) => a.order - b.order);
  const out: FormularyChapter<T, F>[] = [];
  for (const topic of sorted) {
    const last = out.at(-1);
    const fs = formulas.filter((f) => f.topic === topic.id);
    if (last && (last.group?.it ?? null) === (topic.group?.it ?? null)) {
      last.items.push({ topic, formulas: fs });
    } else {
      out.push({ slug: '', group: topic.group, items: [{ topic, formulas: fs }], count: 0 });
    }
  }
  const nonEmpty = out
    .map((c) => ({ ...c, items: c.items.filter((x) => x.formulas.length > 0) }))
    .filter((c) => c.items.length > 0);
  // capitoli troppo pesanti: divisi per argomenti consecutivi in parti di peso simile (≤ massimo)
  const chapters: FormularyChapter<T, F>[] = [];
  for (const c of nonEmpty) {
    const w = (x: { formulas: F[] }) => x.formulas.reduce((n, f) => n + weight(f), 0);
    const total = c.items.reduce((n, x) => n + w(x), 0);
    if (total <= MAX_CHAPTER_WEIGHT || c.items.length < 2) {
      chapters.push(c);
      continue;
    }
    const parts: (typeof c.items)[] = [];
    let cur: typeof c.items = [];
    let curW = 0;
    for (const x of c.items) {
      if (cur.length && curW + w(x) > MAX_CHAPTER_WEIGHT) {
        parts.push(cur);
        cur = [];
        curW = 0;
      }
      cur.push(x);
      curW += w(x);
    }
    if (cur.length) parts.push(cur);
    parts.forEach((items, i) => {
      const g = c.group;
      const tag = parts.length > 1 ? ` (${i + 1}/${parts.length})` : '';
      chapters.push({
        ...c,
        items,
        group: g ? { it: `${g.it}${tag}`, ...(g.en ? { en: `${g.en}${tag}` } : {}) } : g,
      });
    });
  }
  const used = new Set<string>();
  for (const c of chapters) {
    c.count = c.items.reduce((n, x) => n + x.formulas.length, 0);
    const base = chapterSlug(c.group?.it ?? '') || c.items[0]!.topic.id;
    let slug = base;
    for (let i = 2; used.has(slug) || RESERVED.has(slug); i++) slug = `${base}-${i}`;
    used.add(slug);
    c.slug = slug;
  }
  return chapters;
}

/** Capitolo di ogni formula (id formula → slug), per i collegamenti diretti (ricerca, extra dei corsi). */
export function chapterOfFormula<T extends ChapterTopic, F extends ChapterFormula>(
  chapters: FormularyChapter<T, F>[],
): Map<string, string> {
  return new Map(
    chapters.flatMap((c) => c.items.flatMap((x) => x.formulas.map((f) => [f.id, c.slug] as const))),
  );
}
