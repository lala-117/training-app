# SPEC — App di tracking allenamento (weightlifting + CrossFit)

> Documento di specifica. Le decisioni prese durante lo sviluppo sono registrate nella sezione
> **"Decisioni"** in fondo. Stato attuale: **Fase 1 completata**; miglioramenti richiesti in `docs/BACKLOG.md`.

## Come lavorare
Prima di scrivere codice, leggi tutto questo documento e proponimi:
1. lo stack tecnico (con il perché),
2. il modello dati,
3. un piano a fasi, partendo da un MVP piccolo e usabile.

Aspetta la mia conferma, poi sviluppa una fase alla volta. Dopo ogni fase fammi provare l'app prima di passare alla successiva. Salva questo documento nel repository come `docs/SPEC.md` e tienilo aggiornato con le decisioni prese.

## Obiettivo
Un'app per tenere traccia degli allenamenti di weightlifting e CrossFit e analizzarne i progressi. L'obiettivo è capire come sta andando l'allenamento. Più avanti potrebbe essere estesa ad altri sport.

Utenti: io (atleta amatoriale di weightlifting e CrossFit) e, più avanti, i miei amici e il mio coach.

## Vincoli
- **Piattaforma:** PWA installabile su Android, iPhone/iPad e PC con un unico codice, distribuita tramite un link senza store. Deve funzionare bene da telefono, anche offline in palestra, con sincronizzazione al ritorno della connessione.
- **Backend:** login e dati per utente (per esempio Supabase o Firebase, con piano gratuito). I dati di ogni utente sono **privati di default**: chi può vedere cosa va deciso per regola, non lasciato al caso, perché in futuro ci saranno coach e gruppi.
- **Lingua dell'interfaccia:** italiano. Usa i nomi inglesi degli esercizi: "snatch", "clean", "clean & jerk", "jerk" ecc., **mai** "strappo" o "slancio".
- **Unità:** kg.
- **Inserimento dati veloce:** meno di un minuto a seduta. È il requisito più importante: se l'inserimento è scomodo, l'app non verrà usata.
- Calcoli in moduli separati e testati (unit test), con le formule documentate nel codice.

## Funzionalità

### 1. Primo avvio (onboarding)
- Inserimento dei **massimali storici**: esercizio, kg, ripetizioni, data (anche approssimativa) e indicazione "certo / a memoria".
- Peso corporeo facoltativo.
- **Obiettivi**: target in kg, tempo o ripetizioni, scadenza facoltativa, barra di avanzamento. Quando un obiettivo viene raggiunto, l'app **salva automaticamente la data**.

### 2. Inserimento della seduta
Dati comuni a ogni seduta:
- tipo (weightlifting, CrossFit, altro)
- durata reale, cioè inizio-fine (non il tempo in movimento)
- **session-RPE** (0-10), chiesto alla fine
- **note personali**: testo libero più etichette rapide da toccare (es. *dormito male, ciclo, spalla, stressata, in gran forma*)

**Weightlifting**
- Esercizio, serie, ripetizioni, kg, recupero, RPE della serie.
- **% e kg si calcolano a vicenda** in base al massimale attuale: inserisco uno dei due e l'app calcola l'altro.
- **Complessi** (es. 1 snatch pull + 1 snatch + 1 overhead squat) come unità singola.
- **Alzate riuscite e fallite** registrate per ogni tentativo.
- **Velocità di picco** del bilanciere (m/s): campo facoltativo, inserito a mano o importato da app VBT come Metric.
- Per snatch, clean e jerk, oltre all'RPE, una scala alternativa: "quanti kg in più potevo fare oggi?" (0 / +2 / +5 / +10 kg). Nelle alzate olimpiche non si fallisce per fatica ma per tecnica, quindi le ripetizioni in riserva hanno poco senso.

**CrossFit**
- Formato del WOD: AMRAP, EMOM, For Time, Chipper, Tabata, intervalli ecc., con i relativi parametri (time cap, durata, round).
- Movimenti, con carico, ripetizioni e distanza.
- **Scaling per movimento**: carico usato, colore e spessore dell'elastico, variante (es. ring row invece del pull-up), RX o scaled.
- Punteggio: tempo, round + ripetizioni, oppure carico.
- Possibilità di contrassegnare un WOD come **benchmark** (Fran, Cindy ecc.) o come test ripetuto.

### 3. Calcoli
- **Volume load** = serie × ripetizioni × kg, per esercizio, per seduta e per settimana.
- **Numero di alzate** e **intensità media** (% del massimale) per esercizio.
- **Distribuzione delle intensità** in fasce: <70%, 70-80%, 80-90%, >90%.
- **e1RM (massimale stimato)** da carico, ripetizioni e RPE, usando una tabella RPE→% basata sulle ripetizioni in riserva (tipo Tuchscherer/RTS) oppure una formula tipo Epley con ripetizioni + RIR. Il metodo deve essere configurabile. Esempio: 100 kg × 1 a RPE 9 dà circa 105 kg; 100 kg × 1 a RPE 8 dà circa 108 kg, quindi la seconda seduta indica un miglioramento.
- **Carico interno della seduta** = session-RPE × minuti.
- **Carico acuto e cronico**: settimana corrente rispetto alla media delle ultime 4 settimane.
- **Rapporti tra alzate**: snatch/clean, snatch/back squat, clean/front squat.
- **Forza relativa**: massimale / peso corporeo.
- **Percentuale di alzate riuscite** sopra l'85% del massimale.
- **Efficienza**: risultato / session-RPE, per WOD o movimenti ripetuti.
- **Potenza stimata dei WOD** (watt) = lavoro meccanico stimato (kg × spostamento, per bilanciere e corpo) / tempo. È un'approssimazione, va dichiarata come tale nell'interfaccia.
- **Trend, non singoli punti:** per le misure rumorose (e1RM da RPE, FC) mostra la media mobile ed evidenzia un cambiamento solo quando supera la normale oscillazione.

### 3b. Calibrazione personale dell'RPE (fa parte dell'MVP)
Lo scopo è capire, per ogni persona e per ogni esercizio, se valuta l'RPE in modo "generoso" (sottostima la fatica e pensa di avere più margine di quello reale) o "severo" (il contrario), e correggere di conseguenza le stime.

**Dati usati:** per ogni serie o tentativo: esercizio, kg, ripetizioni, RPE (oppure la scala "kg in più" per le alzate olimpiche), riuscita o fallita, data. Si aggiungono i massimali reali (testati o in gara) e gli e1RM recenti.

**Come funziona:**
1. **Scarto medio per esercizio.** Ogni serie con RPE dà un e1RM implicito. Lo si confronta con il massimale di riferimento del periodo, cioè il massimale reale più vicino nel tempo o il miglior risultato effettivo nella finestra. Lo scarto medio, su una finestra mobile e pesato per recenza, diventa l'offset personale, espresso in punti RPE e in %. Esempio: "sullo snatch sottostimi di circa 1 punto".
2. **Verifiche dagli esiti reali.** Si confrontano le previsioni con quello che succede dopo nella stessa seduta:
   - serie dichiarata con margine (es. RPE 8 a 45 kg), poi alzata fallita a un carico che quel margine renderebbe possibile (es. 48 kg) → indizio di ottimismo;
   - carico alzato oltre il massimo implicato dall'RPE dichiarato → indizio di pessimismo.
3. **Alzate olimpiche** (snatch, clean, jerk e varianti): oltre all'offset, si costruisce una **curva personale della probabilità di riuscita in funzione della % del massimale** (regressione logistica), aggiornata a ogni tentativo riuscito o fallito.
4. **Pochi dati:** si parte da valori di popolazione (offset 0, curva standard) e si aggiornano gradualmente con un approccio di tipo bayesiano o con shrinkage. La correzione si applica solo sopra una soglia minima di dati (indicativamente 15-20 serie per esercizio) e mostra sempre il livello di affidabilità.
5. **Trasparenza:** gli e1RM si possono vedere sia grezzi sia corretti, con un interruttore. La correzione non deve mai sovrascrivere i dati inseriti.
6. **Sessione di calibrazione (facoltativa):** una seduta guidata in cui si sale fino a una singola pesante dando l'RPE a ogni serie. Serve per avere dati utili fin dall'inizio.

**Interfaccia:** una scheda "Il tuo RPE" per esercizio, con una frase semplice ("Sullo snatch tendi a sottostimare di circa 1 punto"), il grafico RPE dichiarato contro RPE stimato dagli esiti, e l'andamento nel tempo dell'offset (con l'esperienza la stima tende a diventare più precisa).

### 4. Grafici
Priorità per l'MVP: **1, 2, 3, 8, 13**, più la scheda "Il tuo RPE" (sezione 3b).

Weightlifting
1. **Curva carico-RPE** per esercizio: dispersione dei punti con curva interpolata, confrontabile tra periodi (se si sposta a destra, la forza è aumentata).
2. **Trend dell'e1RM** per esercizio, con i massimali reali segnati e la loro data.
3. **Volume settimanale** (kg e numero di alzate) per esercizio.
4. Distribuzione delle intensità per settimana.
5. Rapporti tra alzate nel tempo.
6. Forza relativa con la linea del peso corporeo.
7. Percentuale di alzate riuscite sopra l'85%.

CrossFit
8. **Progressione per movimento o benchmark**, colorata per RX o scaled.
9. **Curva di potenza**: watt stimati in funzione della durata del WOD.
10. **Test submassimale in bike erg**: FC a fine test a watt fissi, nel tempo, con una fascia di rumore (variazione <3 punti % = rumore, >6 = cambiamento reale).
11. Equilibrio tra domini (grafico radar): quota di pesi, ginnastica e cardio.

Generali
12. **Costanza**: calendario a quadratini (stile contributi GitHub) colorato per tipo di seduta e intensità, più barre "sedute a settimana rispetto all'obiettivo". **Niente serie di giorni consecutivi** che si azzerano, perché punirebbero il riposo: conta invece le settimane in cui l'obiettivo è stato rispettato.
13. **Carico settimanale** (sRPE × minuti) a barre, con la media delle ultime 4 settimane sovrapposta.
14. Efficienza nel tempo.
15. Recupero contro performance: etichette delle note confrontate con l'e1RM o i risultati del giorno.

Le **note compaiono come icona** sui punti dei grafici, così si capisce subito perché una seduta è andata male.

### 5. Progressioni di skill (ginnastica)
- **Linea con pallini** che si colorano quando sblocco la skill successiva, con la data. **Nessun criterio numerico obbligatorio** (non a tutti servono, per esempio, 10 kipping per arrivare al butterfly), solo una nota facoltativa.
- Linee predefinite, modificabili:
  - **Bar muscle-up:** hollow/arch hold, kipping swing, pull-up con elastico, strict pull-up, kipping pull-up, butterfly, chest-to-bar, hip-to-bar e transizioni, bar muscle-up
  - **Ring muscle-up:** ring row, false grip, ring dip, transizione bassa, ring MU
  - **Toes-to-bar:** knee raise, kipping knee raise, T2B
  - **Handstand:** wall hold, wall walk, pike/abmat HSPU, HSPU, handstand walk
  - **Double under:** single, power single, DU singoli, DU unbroken
  - **Altre:** pistol squat, rope climb, legless rope climb
- Il progresso con l'elastico (verde, rosso, nessuno) deve risultare visibile come trend.

## Fasi successive (NON nell'MVP, ma il modello dati deve permetterle)
- **Modalità coach:** il coach inserisce il WOD una volta e ogni atleta registra come l'ha fatto (carico, elastico, scaling, punteggio). Per questo nel modello dati il **workout** (scritto una volta) va separato dal **risultato** (uno per persona) fin dall'inizio, anche se all'inizio l'unico utente sono io.
- **Velocità del bilanciere:** import da app VBT o calcolo con la fotocamera; da usare come riferimento oggettivo per rendere più precisa la calibrazione dell'RPE.
- **Gruppo della palestra:** volutamente **non competitivo**. Va deciso con attenzione cosa è visibile agli altri: niente classifiche di default, condivisione scelta dal singolo utente.
- Questionario mattutino (sonno, dolori, energia) e frequenza cardiaca a riposo.
- Estensione ad altri sport.

## Riferimenti scientifici alla base delle scelte
- Volume load (serie × ripetizioni × kg) come misura base del carico nell'allenamento con i pesi.
- Il session-RPE è validato per monitorare il carico interno nel CrossFit/HIFT; tende però a sovrastimare ed è influenzato dalla parte finale della seduta (il WOD).
- Nel CrossFit non esiste un singolo parametro che predica la performance in tutti i WOD: si raccomanda di ripetere periodicamente gli stessi esercizi o test.
- Il massimale di front squat e back squat è fortemente correlato con snatch e clean & jerk, con correlazioni più basse nelle donne.
- La scala RPE basata sulle ripetizioni in riserva è più precisa vicino al cedimento; per le alzate olimpiche si usano scale percettive diverse.
- Nella VBT per le alzate olimpiche si usa la velocità di picco; la previsione del massimale di snatch dalla velocità è poco affidabile.
- La FC a intensità submassimale fissa è un buon indicatore dei cambiamenti della capacità aerobica.

---

## Decisioni

| Data | Decisione | Stato |
|---|---|---|
| 2026-12-04 | Metodo e1RM predefinito: tabella RTS (Tuchscherer); Epley + RIR come alternativa nelle impostazioni. Alzate olimpiche: e1RM = kg + "kg in più" | Confermato |
| 2026-12-04 | Login futuro: nickname + password (email facoltativa per recupero) invece di email/Google | Proposto (non serve finché l'app è solo locale) |
| 2026-12-07 | Prima versione **solo locale** (IndexedDB sul telefono): niente backend né login finché l'app è usata da una persona su un dispositivo. Supabase si aggiunge quando servono più dispositivi, coach o gruppi; il modello dati è già predisposto (UUID, ownerId, updatedAt, deletedAt) | Confermato |
| 2026-12-07 | Stack: React + TypeScript + Vite, vite-plugin-pwa, Dexie (IndexedDB), Tailwind, Vitest; ECharts per i grafici; Zod per validare l'import | Confermato |
| 2026-12-07 | Hosting: **Cloudflare Worker "training-app"** (static assets, `*.workers.dev`), collegato al repo; build e deploy automatici a ogni push su `main`. Nessun workflow GitHub Pages | Confermato |
| 2026-12-07 | Sicurezza: CSP senza risorse esterne (in `<meta>` e come header in `_headers`, con `frame-ancestors 'none'`), `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` restrittiva; CI con `permissions: contents: read` e action fissate a SHA; Dependabot settimanale; branch protection su `main` dopo il primo push | Confermato |
| 2026-12-07 | **Dati personali mai nel repository**: il JSON con i dati veri non va creato nella cartella del progetto (nemmeno durante lo sviluppo). `.gitignore` blocca `dati*.json`, `*.private.json`, `private/` ecc. I file di test usano solo dati inventati | Confermato |
| 2026-12-07 | Import dei dati storici (oggi in una chat): formato JSON documentato in `docs/IMPORT.md`, validazione Zod `.strict()`, limite 5 MB, anteprima ed errori per riga, reimport senza duplicati. "Esporta dati" nello stesso formato già in Fase 1 | Confermato |
| 2026-12-07 | Testi dell'utente (note, tag, nomi) sempre trattati come testo: niente `dangerouslySetInnerHTML`; escape testato per tooltip/etichette dei grafici | Confermato |
| 2026-12-07 | Carico acuto/cronico: acuto = settimana corrente; cronico = media delle 4 settimane **precedenti** (versione "disaccoppiata"); settimane senza sedute contano 0 | Confermato |
| 2026-12-07 | Volume load: contano le ripetizioni riuscite quando l'esito è registrato; i complessi contribuiscono al volume di ogni esercizio componente | Confermato |
| 2026-12-07 | **Massimale attuale** = massimale su 1 ripetizione con la data più recente (a parità di data il più alto); con soli massimali su più ripetizioni si stima l'1RM con RTS a RPE 10 (indicato come "≈") | Proposto in Fase 1 |
| 2026-12-07 | Fine seduta: se un'alzata riuscita supera il miglior massimale di sempre, l'app propone di salvarla come nuovo massimale ("testato"); gli obiettivi in kg si segnano raggiunti in automatico con la data del massimale | Proposto in Fase 1 |
| 2026-12-07 | Import: gli elementi senza id ricevono un id calcolato dal contenuto (hash), così reimportare lo stesso file non crea doppioni; i nomi italiani più comuni vengono convertiti nei nomi inglesi; serie solo in % → kg dal massimale valido a quella data. Formato in `docs/IMPORT.md` | Confermato |
| 2026-12-07 | Grafici: niente doppio asse; palette validata per daltonismo e contrasto; ogni grafico ha la tabella dei dati | Confermato |
| 2026-12-07 | Sedute importate senza durata: non entrano nel carico interno (`durationUnknown`) | Confermato |
| 2026-12-08 | Tema: nero, bianco, principale `#8400ff`, secondo `#b700ff` (grafici `#8400ff` / `#cf5cff`); riuscita = viola, fallita = fucsia, sempre con ✓ / ✗. Colori centralizzati in `src/index.css` | Confermato |
| 2026-12-08 | Attrezzo della serie: bilanciere (default), 1/2 manubri, 1/2 kettlebell; kg **per singolo attrezzo**; volume = kg × attrezzi × rip; % ed e1RM solo col bilanciere; le serie con manubri/kettlebell non propongono nuovi massimali | Confermato |
| 2026-12-08 | `snatch` / `clean` = ricezione libera; `squat snatch` / `squat clean` esercizi distinti (alias ss, sc) che, senza massimale proprio, usano quello di snatch / clean ("rif. snatch") | Confermato |
| 2026-12-08 | Grafici solo per gli esercizi di riferimento (lista modificabile nel Profilo): e1RM nel tempo (migliore stima per seduta, media mobile sulle ultime 3, massimali reali segnati), volume settimanale con scelta serie × ripetizioni / tonnellaggio, carico settimanale sRPE | Confermato |
| 2026-12-08 | Seduta: "Annulla" dopo l'eliminazione di una serie, modalità "Riordina" con frecce ↑↓, storico dell'esercizio consultabile; ricerca per esercizio nello Storico | Confermato |
| 2026-12-08 | Sezione **Info** con la spiegazione di sigle e calcoli | Confermato |
| 2026-12-09 | Fase 2 — punteggi WOD: For Time = tempo (chi va in cap conta le ripetizioni fatte e sta sempre dietro a chi finisce); AMRAP = round + ripetizioni; poi carico, ripetizioni, calorie, distanza. Miglior RX e miglior assoluto (anche scalato) sono record separati; a parità vale il risultato più vecchio | Confermato |
| 2026-12-09 | Benchmark pronti (Fran, Grace, Isabel, Diane, Elizabeth, Amanda, Annie, Karen, Jackie, Helen, Nancy, Kelly, DT, Murph, Cindy, Mary, Chelsea) con carichi RX ufficiali in kg per donne e uomini; la categoria RX si sceglie nel Profilo. Lo stesso benchmark usa sempre lo stesso workout (anche se importato), così si vede la progressione | Confermato |
| 2026-12-09 | **Niente obiettivi CrossFit per ora**: i WOD servono a tenere traccia di cosa si fa; il punteggio è facoltativo (es. le calorie spesso non si guardano). La logica per obiettivi su WOD (solo RX, data della seduta) è pronta nel codice ma non è usata nell'interfaccia | Confermato |
| 2026-12-09 | Profilo: sesso facoltativo con tre scelte (donna / uomo / altro o preferisco non dirlo), usato solo per proporre i carichi RX dei benchmark; senza indicazione si mostrano entrambi | Confermato |
| 2026-12-09 | Timer: cronometro (time cap, giri), EMOM, E2MOM, "ogni m:ss", Tabata, lavoro/recupero, AMRAP; preparazione 0-15 s, 3-2-1 sonoro, vibrazione, schermo acceso; continua chiudendo il pannello. Suoni generati in Web Audio (nessun file esterno) | Confermato |
| 2026-12-10 | Seduta CrossFit: "+ Aggiungi" chiede prima il **tipo di lavoro** (For Time, AMRAP, EMOM, E2MOM / Ogni…, Tabata, Intervalli, Chipper, Serie = forza), poi i parametri, poi gli esercizi scritti **come sulla lavagna** in un unico campo (una riga per esercizio: "21-15-9 thruster @ 29", "15 cal row", "400 m run"; abbreviazioni come DU, T2B, HSPU; esercizi sconosciuti creati al salvataggio), con anteprima di quanto riconosciuto. In alternativa un benchmark o un WOD già fatto. Ogni WOD ha il timer già impostato. Risultato: RX o scalato (kg ed elastico per movimento), punteggio facoltativo | Confermato |
| 2026-12-13 | **CrossFit tolto dall'interfaccia per ora**: niente seduta CrossFit né costruttore WOD. Nella seduta c'è solo il pulsante **"WOD"** con una nota libera (es. accessori + WOD). Il codice WOD (punteggi, benchmark, lavagna) resta nel progetto e i WOD importati si vedono ancora | Confermato |
| 2026-12-13 | Varianti olimpiche separate (snatch, squat/power/hang/hang power/block snatch; idem clean e jerk). Nei grafici il pulsante **snatch** le comprende tutte; sotto, "Variante" (sempre tutte: squat, power, hang, hang power, block; **snatch / clean semplice contano come squat snatch / squat clean**; il jerk senza variante compare come "non specificata" solo se ha dati) per specializzare. Le % sono calcolate sul massimale di snatch / clean / jerk valido in quel giorno | Confermato |
| 2026-12-13 | Grafici → **Alzate per fascia di carico**: fasce <70, 70–75, 75–80, 80–85, 85–90, 90–95, ≥95 % (estremo inferiore incluso); riuscite/fallite nel periodo, come **% sui tentativi** (predefinito, con il numero di tentativi sopra la barra) oppure come numero di alzate (3 mesi, 6 mesi, 1 anno, tutto); andamento mensile della fascia scelta con **linee tratteggiate dove cambia il massimale**. Una ripetizione = un'alzata; i complex contano per ogni componente; solo bilanciere | Confermato |
| 2026-12-13 | e1RM: il massimale è disegnato a gradini (resta valido fino al successivo) fino a oggi | Confermato |

## Piano a fasi

- **Fase 0 — Fondamenta** ✅ scheletro PWA installabile e offline, database locale, calcoli base testati (e1RM, % ↔ kg, volume, carico interno, acuto/cronico), CI, deploy Cloudflare.
- **Fase 1 — MVP weightlifting + import** ✅: profilo (massimali con date approssimative, peso, obiettivi con barra e raggiungimento automatico, impostazioni), inserimento rapido della seduta (kg ↔ %, complessi, riuscite/fallite, RPE o "kg in più", ripeti serie, recupero e velocità facoltativi; alla fine sRPE, orari, tag, note, nuovi massimali), storico modificabile, grafici 3 e 13 con rapporto acuto/cronico, importa/esporta dati.
- **Fase 2 — CrossFit** (in corso: WOD nella seduta, benchmark, scaling, punteggio e timer fatti; manca il grafico 8): WOD, scaling, punteggio facoltativo, benchmark, grafico 8, timer. Obiettivi CrossFit rimandati.
- **Fase 3 — Analisi e RPE** (chiude l'MVP): grafici 1 e 2, calibrazione RPE e scheda "Il tuo RPE", note come icone sui grafici.
- **Fase 4 — Skill e altri grafici**; **Fase 5 — Avanzato** (potenza, bike erg, radar, sessione di calibrazione); poi coach, gruppi, VBT, questionario mattutino.
