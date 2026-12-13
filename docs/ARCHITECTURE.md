# Architettura

Sito statico bilingue (IT/EN) che riunisce i siti di studio dei corsi di Ingegneria Elettronica.
Pubblicato su GitHub Pages: `https://valeriocolapinto1-cpu.github.io/study-hub/`.

## Stack

- **Astro 7** (output statico, `trailingSlash: 'always'`, `build.format: 'directory'`) con isole **Preact**.
- **MDX** per la teoria; **content collections** con schemi **Zod** (`src/content.config.ts`, schemi in `src/content/schemas.ts`).
- Matematica: **KaTeX a build-time** (`remark-math` + `rehype-katex`, uscita HTML+MathML) tramite il processore `unified()`
  di `@astrojs/markdown-remark` (Sätteri, il processore predefinito di Astro 7, non gestisce la matematica). Nessun MathJax.
  Fuori dall'MDX la matematica è sempre `$…$` resa con KaTeX (R10): `InlineTex.astro` nelle pagine statiche,
  `CaptionText.astro` nelle didascalie, `TexText.tsx` nelle isole (KaTeX caricato solo se serve), `SubText.tsx`
  (solo pedici) nei simulatori. Dettagli in `docs/ENGINE.md`.
- TypeScript strict, Node 22 (`.nvmrc`), npm. Font Geist e Geist Mono da `@fontsource-variable/*` (OFL).
- Nessun Tailwind, nessuna analytics, nessuna chiave API nel browser.

`site` e `base` stanno **solo** in `astro.config.mjs`. Nel codice si usano `localizePath()`, `withBase()`
(`src/i18n/index.ts`) e `Astro.site`; gli strumenti Node leggono la configurazione da `tools/site-base.mjs`.
Un test (`tests/content/source.test.ts`) vieta in `src/` URL assoluti del sito o dei repository, salvo `src/config/site.ts`.

## Struttura

```
astro.config.mjs  package.json  tsconfig.json  vitest.config.ts  playwright.config.ts  lighthouserc.cjs
src/config/site.ts              autore, contatti, repository, URL del modulo Contribuisci, tutor, LEGACY_REPOS
src/i18n/                       it.json, en.json (interfaccia), glossary.yaml (termini IT→EN), index.ts
src/styles/tokens.css           SOLO variabili (contratto dei nomi più sotto)
src/styles/{base,components,prose,print}.css, originale.css (grafica), lettura.css (revisione di lettura),
                                telefono.css (barra in basso dei corsi, opaca), src/styles/courses/<courseId>.css (solo --accent*)
src/layouts/                    BaseLayout, CourseLayout, PrintLayout
src/components/                 Head, Header, Footer, LangSwitch, ThemeToggle, CourseNav, …
src/lib/courses.ts              coursePath(), sortCourses(), COURSE_SECTIONS
src/engine/                     TS puro: storage, migrate, random, units, grading, fsrs, progress, exam, mastery,
                                notes, exportImport, qr, rich, course-data, generators/{registry,index}.ts (docs/ENGINE.md)
src/islands/                    isole Preact del motore (ExercisePlayer, ReviewSession, ExamRunner, …) + islands.css;
                                exam/: sottocomponenti; contribute/turnstile.ts: Turnstile del tutor; lib/keys.tsx: scorciatoie e pannello «?»
src/components/course/          sezioni generiche del corso (esercizi, ripasso, esame, progressi, appunti)
src/lib/course-data.ts          dati dei corsi per le isole (testi localizzati, HTML con KaTeX a build-time)
src/sim/                        kit simulatori e circuiti (netlist, MNA, schemi SVG, Plot, Scope…): guida in docs/SIM.md
src/figures/                    kit delle figure (parametri → SVG, <Diagram>, varianti interattive; docs/FIGURE.md)
src/courses/<courseId>/         codice specifico: generators/*.ts, sims/*.tsx, extras/*
src/content/                    content collections (dati)
src/scripts/site.ts             script globale (tema, lingua, migrazioni, prefetch); studied.ts (argomenti studiati, a richiesta)
src/lib/seo.ts, og-image.ts     JSON-LD e anteprime social; src/pages/og/, src/pages/site.webmanifest.ts
src/pages/index.astro           radice: reindirizza alla lingua
src/pages/[lang]/…              tutte le pagine (getStaticPaths su it/en)
src/pages/404.astro             pagina 404 bilingue
legacy/<courseId>/, legacy/hub/ sorgenti originali (git subtree), esclusi da build, tsc, vitest, prettier
tools/                          serve-dist.mjs, check-links.mjs, site-base.mjs, legacy-topics/,
                                integrations/ (csp, pagefind, pwa), og/fonts/, screenshots.mjs,
                                ai-worker/ (Worker Cloudflare del tutor AI, package.json e wrangler.toml propri)
tests/unit, tests/content, tests/e2e, tests/fixtures
```

## URL

- `/study-hub/` → redirect a `/study-hub/it/` o `/study-hub/en/` (lingua salvata, poi del browser; ripiego `it`).
- Gli slug sono **identici** nelle due lingue e sono in italiano: `/en/anno-2/teoria-circuiti/esercizi/`.
- Corso: `/<lang>/anno-<year>/<courseId>/` con sezioni fisse (`COURSE_SECTIONS`):
<<<<<<< HEAD
  `` (Panoramica), `teoria/` (+ `teoria/<topic>/`), `formulario/` (indice dei capitoli, + `formulario/<capitolo>/`
  e `formulario/stampa/`, `src/lib/formulary.ts`), `esercizi/` (+ `esercizi/<topic>/`),
  `ripasso/`, `esame/`, `progressi/`; extra in `extra/<slug>/`.
=======
  `` (Panoramica), `teoria/` (+ `teoria/<topic>/`), `formulario/`, `esercizi/` (+ `esercizi/<topic>/`),
  `ripasso/`, `esame/`, `progressi/`; extra in `extra/<slug>/`; `info/` (descrizione completa, il corso,
  l'esame con le date, come usare il sito: R8) fuori dalla navigazione, collegata dalla panoramica.
- Panoramica (R8): frase breve `tagline` del corso (≤ 20 parole), pulsante «Riprendi da …», guida in 3 passi per
  chi arriva la prima volta (chiusa una volta per tutte: `sh:v1:global:firstSteps`), capitoli con gli argomenti
  studiati (R13, `docs/ENGINE.md`).
>>>>>>> origin/main
- Ogni pagina ha canonical e `hreflang` it-IT, en-US, x-default (`Head.astro`); sitemap da `@astrojs/sitemap` con i18n.

## Intestazione, SEO, sicurezza

- **Anteprime social**: `og:image` 1200×630 (`twitter:card` `summary_large_image`) generate a build-time da
  `src/pages/og/[lang]/[name].png.ts` → `og/<lingua>/sito.png` e `og/<lingua>/<corso>.png` (`src/lib/og-image.ts`:
  sharp, fondo SVG con i colori scuri del corso letti da `src/styles/courses/<id>.css`, testi in Geist TTF da
  `tools/og/fonts/`, OFL). Le pagine di un corso usano l'immagine del corso (prop `course` di `Head`).
- **Dati strutturati** (`src/lib/seo.ts`, componente `JsonLd`): `WebSite` + `SearchAction` nella home
  (`?q=…` apre la ricerca già compilata, `src/scripts/search.ts`), `Course` nella panoramica di ogni corso (nella pagina, non in `CourseLayout`),
  `BreadcrumbList` dal componente `Breadcrumbs`.
- **Tema e barra del browser**: lo script inline di `Head.astro` applica il tema salvato prima del disegno e tiene
  `theme-color` uguale a `--bg` (anche del corso), ricalcolato quando cambia `data-theme`.
  Lo stesso script applica `html[data-course-index="hidden"]` (indice del corso nascosto con «Nascondi indice»,
  da 1024 px): niente spostamento del layout. Il pulsante ha un suo script inline subito dopo (`aria-expanded`, clic).
- **Barre di scorrimento** (`base.css`, token `--scroll-thumb*`/`--scroll-track`): sottili e nel colore del corso
  per ogni elemento che scorre; `::-webkit-scrollbar` solo per Safari; di sistema con `forced-colors`. I test visivi
  le catturano con `scrollbar-color: auto` (nascoste, come fa Playwright): vedi `docs/decisions.md` (R9).
- **iOS**: `apple-mobile-web-app-capable`, barra di stato `black-translucent`, `viewport-fit=cover`. Aree sicure in
  `tokens.css` (`--safe-top|right|bottom|left`, `--safe-inline`), usate da intestazione, `.container`, piè di
  pagina, indice del corso (`#indice-corso`), avvisi e ricerca; nel tema chiaro dell'app installata una fascia
  scura sotto la barra di stato (testo bianco).
- **Manifest** generato da `src/pages/site.webmanifest.ts`: `id` = URL di avvio, `lang`, scorciatoie (ripasso e
  corsi), schermate `public/screenshots/` (rigenerabili con `node tools/screenshots.mjs` dopo la build).
- **Prefetch** dei link interni con il modulo di Astro (`astro/virtual-modules/prefetch.js`, senza View
  Transitions): caricato alla prima interazione da `site.ts`, poi al passaggio del puntatore (o al tocco senza hover).
- **Content-Security-Policy** in `<meta>` (Pages non permette intestazioni), aggiunta dopo la build da
  `tools/integrations/csp.mjs`: `script-src 'self'` + hash SHA-256 di ogni script inline della pagina (tema,
  runtime delle isole, script piccoli di Vite) + `'wasm-unsafe-eval'` (Pagefind); `style-src 'unsafe-inline'`
  (attributi `style` di KaTeX e simulatori); il Worker del tutor (e Turnstile) solo nelle pagine con il tutor configurato. Assente in
  `astro dev`. Un nuovo dominio esterno va aggiunto in `csp.mjs` (`PAGE_POLICIES`). Verifiche:
  `tests/content/head.test.ts` (sorgenti compilati), `tests/e2e/head.spec.ts` (violazioni nel browser).

## i18n

- Testi d'interfaccia: `t(lang, key, params?)` con chiavi in `src/i18n/{it,en}.json` (stesse chiavi: lo verifica un test).
- Testi dei contenuti: oggetti `{ it, en? }`; `pick()`/`tr()` scelgono la lingua e segnalano il ripiego sull'italiano
  (mostrare allora l'avviso `lang.fallbackNotice`). Il test dei contenuti fallisce se manca l'inglese, salvo voci in
  `tests/content/translation-whitelist.json`.
- Traduzioni: usare `src/i18n/glossary.yaml` (e ampliarlo).
- `getLangFromUrl(url)`, `localizePath(path, lang)`, `switchLangPath(url, lang)`, `stripLang(pathname)`, `withBase(path)`.

## Content collections (contratto)

Schemi in `src/content/schemas.ts`; tutti gli id kebab-case, stabili e unici nel corso; obiettivi `<topicId>.<n>`.

| Collezione | File | Note |
|---|---|---|
| `courses` | `src/content/courses/<courseId>.yaml` | id, year, semester?, title, subtitle?, description, accent, exam{format, durationMin?, structure[]}, extras[], examDates?, legacyRepo, order |
| `topics` | `src/content/topics/<courseId>/<NN>-<topicId>.yaml` | id, course, order, title, summary, objectives[{id,text}], group? |
| `theory` | `src/content/theory/<courseId>/<topicId>.<lang>.mdx` | frontmatter {course, topic, lang}; blocchi `<Layer kind="intuizione\|formalismo\|esempio\|errori">` |
| `formulas` | `src/content/formulas/<courseId>.yaml` (elenco) | id, topic, objectives?, latex, latexEn? (variante inglese se `latex` contiene parole italiane), label, note?, symbols?, usage?, pitfall? |
| `exercises` | `src/content/exercises/<courseId>/<topicId>.yaml` (elenco) | id, topic, objectives, difficulty 1-3, kind static\|generated, generator?, statement, figure?{netlist\|diagram\|svg}, steps[], answer[]\|choices[], origin |
| `cards` | `src/content/cards/<courseId>/<topicId>.yaml` (elenco) | id, topic, objectives, kind, front, back |

I file "elenco" sono caricati da `yamlListLoader` (`src/content/loaders.ts`), che aggiunge `course` dal percorso
e usa come id `<courseId>/<id>`. Le altre collezioni hanno id `<courseId>/<topicId>` (topics) e
`<courseId>/<topicId>.<lang>` (theory). `answer[].tol` è relativa, default `DEFAULT_TOLERANCE = 0.01`.

## Generatori di esercizi

`src/engine/generators/registry.ts`:

```ts
registerGenerator({ id: '<courseId>/<name>', topic, objectives, generate(seed: number, lang): GeneratedExercise })
// GeneratedExercise = { statement, figure?, steps: [{ title, body }], answer: AnswerItem[], choices? }
```

Deterministici dato il seed (usare `createRng(seed)` di `src/engine/random.ts`), testi già localizzati.
I file `src/courses/<courseId>/generators/*.ts` si registrano da soli; `loadAllGenerators()` li importa tutti.
`runGenerator(id, seed, lang)` esegue e valida l'uscita. Gli esercizi `kind: generated` devono puntare a un generatore registrato.

## Storage locale

`src/engine/storage.ts`: chiavi `sh:v1:<scope>:<area>` (scope = courseId | `global`), valori JSON, ogni accesso in try/catch.
API: `read(scope, area, fallback)`, `write`, `update`, `remove`, `listKeys(scope?)`, `subscribe(scope, area, cb)` (evento `sh:storage`
nella scheda e `storage` tra schede), `setStorageBackend()` per i test. Aree tipiche: `progress`, `srs`, `exam`, `notes`, `studied`, `exstate` (esercizio in corso: variante, risposte, suggerimenti e passaggi aperti; `src/engine/exstate.ts`), `settings`;
globali: `theme`, `lang`, `examDates`, `migrations`, `backup`, `lastStudy` (con `<corso>:lastPage`: ultima pagina di studio, «Riprendi da dove eri»; non esportate),
`courseIndex` (`"hidden"`/`"shown"`: indice del corso nascosto, preferenza del dispositivo, non esportata; `src/lib/course-index.ts`),
`firstSteps` (guida della panoramica chiusa, R8).
`read()` restituisce il ripiego anche se il valore salvato è di un altro tipo (oggetto/array/numero/stringa/booleano; con
ripiego `null` passa tutto e normalizza il `sanitize*` dell'area). Una scrittura fallita emette `sh:storage-error`
(`{ key, quota }`): `site.ts` mostra una volta l'avviso di `src/scripts/data-notice.ts` (caricato solo allora), con link a
*I miei dati*. La prima scrittura riuscita della pagina chiede `navigator.storage.persist()` (se non già persistente).
Promemoria di backup (`src/engine/backup.ts`, area `global:backup`, esclusa dall'export): avviso se l'ultimo export (file o
QR, `markExported`) ha più di 30 giorni e ci sono dati; la prima scadenza parte dal primo controllo con dati.

Errori nelle isole: ogni isola Preact è avvolta da `IslandBoundary` (`src/islands/lib/boundary.ts`) senza toccarla — il
plugin `tools/vite/island-boundary.mjs` risolve `@astrojs/preact/client.js` in `src/islands/lib/boundary-client.ts`, che
avvolge il componente prima dell'idratazione. Un'eccezione nel render o negli effetti mostra un messaggio con «Ricarica» e
«Segnala errore» (Contribuisci con pagina, corso e messaggio nella query); gli errori nei gestori di eventi no.

`src/engine/migrate.ts`: tabella `MIGRATIONS` dalle chiavi legacy (stessa origine github.io). Ogni PR di corso aggiunge le sue
voci `{ id, legacyKey, scope, area, transform, merge? }`. Le chiavi legacy non si cancellano mai; le migrazioni eseguite sono in
`sh:v1:global:migrations`; un valore nuovo già presente non viene sovrascritto (salvo `merge`). Eseguita da `src/scripts/site.ts`,
che la scarica (con le migrazioni dei corsi) solo se in localStorage c'è una chiave fuori da `sh:`.

## Design token

`src/styles/tokens.css` contiene solo variabili. Nomi obbligatori:
`--bg --surface --surface-2 --text --text-muted --border --border-strong --accent --accent-strong --accent-soft --on-accent
--success --warning --danger --info --focus`, `--font-serif --font-sans --font-mono`, `--step--2 … --step-5`,
`--leading-tight --leading-body`, `--space-3xs … --space-3xl` (3xs, 2xs, xs, s, m, l, xl, 2xl, 3xl), `--radius-s --radius-m --radius-l`,
`--shadow-1 --shadow-2`, `--measure`, `--content-max`.
Tema: `html[data-theme="light"|"dark"]`, scuro di default (senza attributo non segue `prefers-color-scheme`); scelta salvata in `sh:v1:global:theme`
e applicata prima del disegno da uno script inline in `Head.astro`. Accento: `html[data-course="<id>"]` (impostato da
`BaseLayout` con la prop `course`) in `src/styles/courses/<id>.css`, che ridefinisce solo `--accent*`.
Principi, componenti e regole d'uso: `docs/design/README.md`; catalogo visivo di tutti i componenti in `/it/stile/`.

## Aggiungere un corso

1. `src/content/courses/<courseId>.yaml` (+ `src/styles/courses/<courseId>.css` con le sole variabili `--accent*`).
2. Argomenti in `src/content/topics/<courseId>/NN-<topicId>.yaml`: **esattamente** quelli del sito originale.
3. `tools/legacy-topics/<courseId>.mjs`: estrattore degli argomenti da `legacy/<courseId>/` (vedi il README della cartella).
   Il test dei contenuti fallisce se manca o se gli elenchi differiscono.
4. Teoria, formule, esercizi, flashcard nelle rispettive collezioni; generatori in `src/courses/<courseId>/generators/`.
5. Voci di migrazione in `src/engine/migrate.ts`; dubbi di contenuto in `docs/revisione/<courseId>.md`.
6. Pagine campione nuove in `tests/e2e/pages.ts` e `lighthouserc.cjs`; poi rigenerare le baseline visive.

## Motore di studio

Correzione, ripasso FSRS, prove d'esame stampabili, padronanza, piano di studio, appunti, export/QR: vedi
**docs/ENGINE.md**. Le sezioni `esercizi/`, `ripasso/`, `esame/`, `progressi/` e `dati/` (indice + un file per argomento) di ogni corso
sono generate da `src/pages/[lang]/[anno]/[course]/` (sostituibili con pagine statiche allo stesso percorso);
pagine globali `/<lang>/ripasso/`, `/<lang>/appunti/`, `/<lang>/i-miei-dati/`, `/<lang>/stampa/prova/`.

## Piattaforma: ricerca, offline, contributi, home

- **Ricerca** (Pagefind 1.6, `tools/integrations/pagefind.mjs`, eseguita da `tools/integrations/platform.mjs`
  dopo la build): un indice per lingua in `dist/pagefind/<it|en>/` (stemming corretto), solo il contenuto di
  `<main data-pagefind-body>` (BaseLayout) delle pagine indicizzabili (`pageSearchType` in
  `src/lib/search/records.ts`: teoria e pagine sì; esercizi, formulario, ripasso, esame, progressi, dati
  personali e strumenti no) con filtri `tipo` e `corso`; in più un record per ogni formula (`formulario/<capitolo>/#f-<id>`),
  esercizio statico (`esercizi/<topic>/#<id>`) e flashcard (`ripasso/#<id>`), generati da
  `src/pages/search-records.json.ts` (file rimosso dopo l'indicizzazione). Interfaccia propria
  (`src/islands/SearchDialog.tsx`), caricata alla prima apertura da `src/scripts/search.ts`: `/`, Ctrl/⌘+K o il
  pulsante dell'intestazione; filtri corso, tipo, lingua; funziona offline.
- **PWA** (`tools/integrations/pwa.mjs` → `dist/sw.js`, `dist/sw-manifest.<hash>.json`,
  `dist/sw-course.<corso>.<lingua>.<hash>.json` e `dist/offline-summary.json`; `og/` e `screenshots/`
  mai in cache): un solo service worker
  (`src/pwa/sw.js` + funzioni pure `src/pwa/sw-core.js`, minificato, ≤ 15 KB) che contiene solo versione,
  base e nome del manifest; manifest della shell ed elenchi dei corsi (ogni file con hash e dimensione) sono
  JSON a parte, scaricati all'installazione (se mancano l'installazione fallisce) o quando si chiede un corso
  e conservati in `sh-meta`.
  Shell in precache (pagine globali, 404, radice, icone e le risorse che richiamano, solo import statici e
  font latin woff2; ≤ 200 file e ≤ 1,5 MB, verificato da `tests/content/pwa-shell.test.ts`); ogni corso, per
  lingua, scaricabile su richiesta da "Scarica per l'offline" nella panoramica, con i file non HTML sotto il
  suo percorso (`dati/`) e l'indice di ricerca della lingua (`pagefind/<lingua>/` tranne i frammenti, più i
  frammenti delle pagine del corso e di quelle fuori dai corsi) (`src/islands/OfflineCourse.tsx`, inserita da `CourseLayout`). Aggiornamenti
  incrementali (solo i file cambiati); il worker nuovo si attiva subito (`skipWaiting` + `clients.claim`),
  le pagine aperte si ricaricano solo su conferma ("Nuova versione disponibile", `src/scripts/pwa.ts`); offline, le pagine non salvate portano a `/<lingua>/offline/`. Cache: `sh-shell`,
  `sh-course:<id>:<lingua>`, `sh-runtime:<versione>` (≤ 120 voci, sfoltita alla prima scrittura di ogni
  avvio del worker e poi ogni 20), `sh-retired:<versione>` (file con hash tolti da shell e corsi a un
  aggiornamento), `sh-meta`. Le cache di passaggio precedenti e quelle in pensione restano finché le finestre
  aperte all'attivazione (id in `sh-meta`, chiave `__retiring`) non sono tutte chiuse: controllo all'attivazione
  e alle navigazioni, al più ogni 30 s (`sweepRetired`). Così una pagina vecchia ancora aperta trova i suoi file.
  Ricerca in cache: elenco dei corsi scaricati letto una volta per avvio; pagine e dati di un corso solo nella
  sua cache e in quella di passaggio, le risorse comuni in shell, corsi e passaggio (`cachesFor`).
  **Strategie**: i file con hash nel nome (`/_astro/`, frammenti/indici/filtri di Pagefind) cache-first;
  pagine e file senza hash (JSON, icone, `pagefind.js`) network-first rivalidando la cache HTTP, con la copia
  in cache solo se la rete non risponde entro 3 s (`NETWORK_TIMEOUT_MS`) o manca. `sw.js` e `version.json`
  non passano mai dal service worker (registrazione con `updateViaCache: 'none'`). Così dopo una
  pubblicazione la pagina successiva è già quella nuova, anche senza confermare l'avviso.
  **Versione**: `tools/build-info.mjs` (commit da `GITHUB_SHA` o git + data, una volta per build) finisce nelle
  pagine (`__SH_BUILD__`, footer `[data-build]`, mascherato nei test visivi) e in `dist/version.json`
  (`{ commit, date, sw }`). `pwa.ts` legge `version.json` (`cache: 'no-store'`) all'avvio, quando la pagina
  torna visibile (`visibilitychange`/`pageshow`: la PWA su iPhone resta sospesa per giorni) e ogni 30 min;
  se la build pubblicata è più recente (`isNewerBuild`, `src/pwa/update.ts`) chiama `registration.update()`
  e mostra l'avviso (senza worker in attesa il pulsante ricarica e basta).
  **Recupero dopo una pubblicazione** (`pwa.ts`): se un'isola non carica il suo codice (`astro:hydration-error`,
  import dinamico fallito) o va in errore (`sh:island-error` da IslandBoundary) si legge `version.json`; se la
  build pubblicata è più recente si attiva il worker nuovo e la pagina si ricarica, una volta per build
  (`sh:auto-reload` in sessionStorage). Il riquadro d'errore non compare durante il controllo né se si ricarica;
  altrimenti il motivo (`versione-ripetuta`, `offline`, `stessa-versione`) e la build vanno in console e nel
  messaggio di «Segnala errore». «Ricarica» nel riquadro (`sh:hard-reload`, `src/pwa/reset.ts` a richiesta)
  deregistra il worker e svuota le cache tranne i corsi scaricati; offline ricarica e basta.
  **"Aggiorna il sito"** (`src/islands/RefreshSite.tsx` in `/<lingua>/i-miei-dati/`): dopo conferma scarica il
  backup (stesso file di "Esporta in un file"), deregistra i service worker, svuota Cache Storage e ricarica;
  localStorage e IndexedDB (progressi, appunti, ripasso) non si toccano, i corsi offline vanno riscaricati.
  Nei test Playwright il service worker è bloccato salvo `test.use({ serviceWorkers: 'allow' })`.
- **Tutor AI** (R12, [TUTOR-AI.md](TUTOR-AI.md)): pulsante «Chiedi al tutor» su esercizi di un argomento, ripasso
  e teoria (`components/course/TutorButton.astro` + `Tutor.astro`), mai nella prova d'esame; pannello
  `src/scripts/tutor/` scaricato con `import()` al primo clic (CSS compreso, come file a parte), contesto letto dal
  DOM con le formule in TeX, cronologia solo nel browser (`sh:tutor:<corso>`, fuori da `sh:v1:` e dall'export).
  Il sito parla solo con il Worker `tools/ai-worker/` (API Gemini da R15; chiave come secret, streaming SSE, Turnstile, limiti per IP
  e tetto di spesa in un Durable Object). Con `SITE.tutor.endpoint` vuoto non c'è nulla nelle pagine; la CSP apre
  `connect-src` al Worker solo nelle pagine con `data-tutor-endpoint`. Privacy: [PRIVACY-TUTOR.md](PRIVACY-TUTOR.md).
- **Contributi**: `/<lingua>/contribuisci/` è un link al Google Form di `SITE.contribuisci.formUrl` (risposte in un Foglio di Drive, lette e verificate in una sessione) — vedi [CONTRIBUTI.md](CONTRIBUTI.md).
  Crediti nella collection `credits` (`src/content/credits.yaml`), pagina `/<lingua>/ringraziamenti/`.
- **Home**: vetrina con numeri reali dalle collections (corsi, argomenti, esercizi, flashcard, formule,
  simulatori/approfondimenti), corsi per anno, cosa offre il sito, chi lo cura; per chi ha già dati locali
  (`html[data-returning]`, impostato prima del disegno) l'isola `HomeStudy`: ripasso del giorno di tutti i
  corsi, esercizi risolti per corso, prossimo esame, appunti recenti. Le isole della piattaforma ricevono i
  testi come props (`texts(lang, prefisso)` di `src/i18n`), non il dizionario intero.

## Comandi

| Comando | Cosa fa |
|---|---|
| `npm run dev` | server di sviluppo |
| `npm run build` | build statica in `dist/` |
| `npm run check` | `astro check` + `tsc --noEmit` |
| `npm run lint` | ESLint (`eslint.config.js`) |
| `npm test` | vitest (unit + contenuti) |
| `npm run test:coverage` | vitest con copertura su `src/engine` (soglie in `vitest.config.ts`: 97 % righe) |
| `npm run build:fixtures` | build del corso finto di `tests/fixtures/content` in `dist-fixtures/` (e2e delle isole) |
| `npm run test:content` | solo i controlli sui contenuti |
| `npm run test:links` | link interni di `dist/` (dopo la build) |
| `npm run test:e2e` | Playwright (smoke, axe, visual) su `dist/` servita da `tools/serve-dist.mjs` |
| `npm run lhci` | Lighthouse CI su `dist/` |
| `npm run format` / `format:check` | Prettier |
| `npm run ai:deploy` | pubblica il Worker del tutor AI (solo Valerio, con wrangler: [TUTOR-AI.md](TUTOR-AI.md)) |

In locale con un Chromium già installato: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e`,
`CHROME_PATH=/opt/pw-browsers/chromium npm run lhci`.

## CI e deploy

- `.github/workflows/ci.yml` (PR e push su main): `check` (astro check, tsc, ESLint, prettier), `audit` (`npm audit --omit=dev`,
  blocca da «high»), `unit` (vitest con copertura, soglie al valore misurato), `build` (l'unica build: build con CSP, test dei
  contenuti, link interni, build delle fixture; passa `dist/` agli altri job come artefatto), `e2e` (container Playwright: smoke, isole del motore sulle fixture, axe WCAG 2.2 AA 0 violazioni serious/critical
  in tema chiaro e scuro, visual 390/1280 px chiaro/scuro), `lighthouse` (≥ 0.95 nelle quattro categorie, JS ≤ 50 KB).
- **Baseline visive**: si generano solo in CI con il workflow *Aggiorna baseline visive* (avvio manuale, oppure push su un branch con `[baseline]` nel messaggio dell'ultimo commit)
  (`visual-baselines.yml`), che le committa sul branch. Dopo il suo commit serve un nuovo push perché la CI riparta
  (i commit fatti con `GITHUB_TOKEN` non avviano workflow).
- **Pagine lunghe nei test**: axe e visual disegnano tutta la pagina prima di analizzarla (`tests/e2e/render.ts`: isole
  `client:visible` e voci con `content-visibility: auto`); il visual forza `content-visibility: visible` prima dello
  screenshot. Le pagine troppo lunghe per una cattura a pagina intera entro il tempo limite usano `visual: 'viewport'`
  in `tests/e2e/pages.ts` (solo la finestra iniziale).
- **Tema nei test**: il sito è scuro di default e non segue `prefers-color-scheme`; axe, visual e simulazioni scelgono il tema
  scrivendo `sh:v1:global:theme` con `addInitScript`. Gli screenshot attendono `networkidle` (le isole cambiano l'altezza della pagina).
- **Pubblicazione**: job `deploy` di `ci.yml`, solo su main (push o avvio manuale) e solo con tutti gli altri job verdi;
  pubblica con `actions/deploy-pages` lo stesso `dist/` provato dal giro. Un main rosso non va online.
  Richiede Settings → Pages → Source: **GitHub Actions**.
- **Lint**: `npm run lint` (`eslint.config.js`: typescript-eslint, eslint-plugin-astro, jsx-a11y su `.astro` e `.tsx`).
  Le regole spente o allentate sono motivate in `docs/decisions.md` (PR9); un `eslint-disable` va sulla singola riga, con `-- motivo`.
- **Dependabot** (`.github/dependabot.yml`): il lunedì, minori e patch raggruppate (produzione, sviluppo, Actions);
  Playwright escluso (va aggiornato a mano con l'immagine del container e le baseline).
