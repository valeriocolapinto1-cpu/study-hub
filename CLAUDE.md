# Regole per i modelli (Claude e altri)

Progetto: sito di studio bilingue (IT/EN) per Ingegneria Elettronica, usato da uno studente per preparare
gli esami davvero. Il criterio finale è uno solo: **chi studia con questo sito deve arrivare all'esame
preparato**. Contenuto sbagliato, incompleto o troppo facile è un difetto del prodotto, non un dettaglio.

Documenti di riferimento (non ripeterli qui, leggili quando servono): `README.md`, `docs/ARCHITECTURE.md`,
`docs/COME-AGGIUNGERE-CONTENUTI.md`, `docs/CONTRIBUTING-CONTENT.md`, `docs/ENGINE.md`, `COMPLIANCE.md`,
`docs/decisions.md`, `docs/revisione/<corso>.md`.

## Come si lavora

1. **Leggi prima di scrivere.** Per una richiesta non banale guarda i file coinvolti e il contenuto esistente
   prima di proporre. Non chiedere ciò che il repository già dice.
2. **Cambiamenti ampi: prima il disegno.** Revisioni di un corso o modifiche all'app si propongono in breve
   (cosa cambia, cosa no) e si procede dopo il via di Valerio. Ritocchi piccoli: fai e riferisci.
3. **Lavora su `claude/<argomento>`**, mai direttamente su `main`. Niente pull request se non richiesta.
4. **Prima di dichiarare finito:** `npm run check && npm run lint && npm run format:check && npm test && npm run build`.
   Riporta i risultati com'erano; se qualcosa fallisce, dillo.
5. **Registra le decisioni** in `docs/decisions.md` (una riga, con data e motivo) e i dubbi sui contenuti
   in `docs/revisione/<corso>.md`. Cose che richiedono Valerio: `docs/COSE-DA-FARE-VALERIO.md`.
6. Rispondi a Valerio in italiano, con il quadro d'insieme (gli piace capire anche il perché tecnico e
   scientifico), senza gergo di processo.

## Correttezza scientifica (la regola più importante)

- **Ogni formula, ogni numero e ogni segno devono essere verificati**, non ricordati a memoria. Per le formule
  nuove o toccate: ricava il risultato in modo indipendente (derivazione, analisi dimensionale, caso limite,
  controllo numerico con script) e annota come l'hai verificato.
- Controlla sempre: **dimensioni/unità**, **casi limite** (r→0, r→∞, R→∞, ε_r→1…), **segni e convenzioni**
  (versi, orientamenti), **fattori** (2, 4π, μ0/ε0…) e **condizioni di validità** (vuoto/materia, stazionario/
  variabile, soluzione approssimata).
- Notazione uniforme del corso (es. Fisica 2: `\varepsilon_0`, `\hat u_r`, `\mathcal E` per la f.e.m.,
  `\vec D,\vec H,\vec P,\vec M`). Dove la convenzione dipende dal testo o dal docente, dillo nella nota e
  mettilo in `docs/revisione/`, non scegliere in silenzio.
- Se non sei sicuro di una formula, **non pubblicarla**: segnalala come dubbio invece di indovinare.

## Formulario

- Ogni formula ha: enunciato in LaTeX, **nome**, **condizioni di validità**, significato dei simboli con unità
  e, per le formule non banali, una **derivazione** («Da dove viene») con i passaggi essenziali e il rimando
  all'argomento di teoria. La derivazione si ottiene dalle leggi di base del corso, non è un'etichetta.
- Le formule derivate dichiarano da quali altre dipendono. Niente formula «caduta dal cielo».
- Completezza: confronta il formulario con il programma del corso (`src/content/topics/<corso>/` e
  `docs/inventario/<corso>.md`) e con gli esercizi: se un esercizio usa una formula, sta nel formulario.

## Esercizi

- **Livelli di difficoltà** (`difficulty`): 1 = applicazione diretta; 2 = un ragionamento in più o due
  passaggi; 3 = **livello d'esame**: più passaggi, scelta del metodo, unione di argomenti, casi limite.
  Ogni argomento deve avere esercizi di livello 3 (non solo quiz a risposta multipla).
- I quiz a scelta sono verifica rapida, non sostituiscono gli esercizi svolti. Con almeno un'idea sbagliata
  plausibile per ogni risposta errata.
- Ogni esercizio: **soluzione passo per passo** che spiega il *perché* di ogni passaggio, con unità e un
  controllo di ragionevolezza finale. I generatori parametrici restituiscono lo stesso risultato dato il seme
  e vanno verificati su molti semi (esiste `tests/unit/<corso>/`).
- Ordine nelle pagine: per argomento, poi difficoltà crescente; gli esercizi del corso devono poter essere
  filtrati per argomento e difficoltà.
- Gli esercizi «tipo appello» riproducono la tipologia, mai il testo dei docenti (`origin: tipologia-appello`).

## Flashcard e ripasso

- Una carta chiede ciò che serve **per risolvere o per capire**: concetti, condizioni di validità, passaggi
  chiave di una derivazione, scelta della formula giusta. Evita la pura memoria di formule che a un esame si
  vedono scritte o che si ricavano in due righe; evita domande che servono di rado.
- Una carta = una cosa sola, con risposta breve e verificabile. Ogni carta cita un obiettivo
  (`<argomento>.<n>`) e ha il `topic` giusto (alimenta «Segna come studiato» e la padronanza).
- Lo studente deve poter **scegliere** cosa ripassare (argomento, tipo di carta); la coda automatica FSRS è
  il predefinito, non l'unica via.

## Persistenza dei dati dello studente

- I dati stanno nel browser (`localStorage`, chiavi `sh:v1:<scope>:<area>`, `src/engine/storage.ts`).
  Cambiare formato di una chiave richiede una migrazione in `src/engine/migrate.ts`: mai perdere dati.
- Lo stato di un esercizio in corso (variante/seme, risposte scritte, passaggi e indizi aperti) **non va
  perso** chiudendo e riaprendo la pagina. Tutto ciò che lo studente produce va salvato e resta
  esportabile («I miei dati»).
- **Id dei contenuti stabili**: mai rinominarli dopo la pubblicazione (progressi, ripasso e appunti vi sono
  agganciati). Per correggere si cambia il testo, non l'id.

## Contenuti: forma

- Due lingue sempre: `{ it, en }`, glossario `src/i18n/glossary.yaml`. Matematica tra `$…$` (KaTeX), con le
  regole di escape YAML di `docs/COME-AGGIUNGERE-CONTENUTI.md`. Una formula malformata rompe la build.
- Teoria a strati: intuizione → formalismo → esempio → errori tipici.
- Gli elenchi di argomenti dei corsi sono fissi (confrontati con `legacy/`): non si toccano.

## Originalità e conformità

- Tutto è scritto da zero. **Mai** copiare testi, figure, slide, dispense, prove o soluzioni di terzi o dei
  docenti (`COMPLIANCE.md`). Niente marchi di università. Un contenuto dubbio si rimuove, non si difende.
- Niente dati personali, chiavi o segreti nel repository. Niente analytics.

## Tutor AI (modello Gemini)

- Il tutor (`tools/ai-worker/`, `docs/TUTOR-AI.md`) usa un modello configurabile con la variabile `MODEL`.
  Prima di cambiarlo verifica nella documentazione ufficiale nome, prezzi e condizioni, e aggiorna
  `docs/TUTOR-AI.md`, `docs/PRIVACY-TUTOR.md` e i prezzi del tetto di spesa. Il tutor non compare nell'esame.

## Cose da non fare

- Non inventare numeri, riferimenti, nomi di testi o «pagine» del docente.
- Non togliere, saltare o allentare un test per far tornare il verde.
- Non riscrivere la storia di branch condivisi, non toccare `legacy/`.
- Non aggiungere dipendenze o servizi di terzi senza motivarlo e registrarlo in `docs/decisions.md`.
