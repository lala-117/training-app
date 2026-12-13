# Miglioramenti richiesti

Raccolti dopo le prime prove della Fase 1. Ogni voce ha la proposta di come realizzarla e,
dove serve, la domanda aperta. Quando una voce viene decisa, la decisione va anche in
`docs/SPEC.md` (sezione "Decisioni").

Stato: 📝 da fare · ❓ serve una risposta · ✅ fatto

## 2026-12-08

### 1. Attrezzo e carico: 1 manubrio, 2 manubri, bilanciere, kettlebell ✅
**Richiesta:** scegliere l'attrezzo (1 DB, 2 DB, BB, 1 KB, 2 KB) e indicare il carico,
chiarendo se i kg si riferiscono a un solo manubrio o al totale.

**Proposta:**
- Nuovo campo della serie `implement`: `barbell` (default) · `dumbbell` · `kettlebell`, con
  `implementCount` 1 o 2.
- I kg si inseriscono **sempre per singolo attrezzo** (come sono scritti sul manubrio):
  "2 DB da 22,5" = 22,5 kg × 2. L'app mostra "2 × 22,5 kg".
- Volume load = kg × numero di attrezzi × ripetizioni.
- % del massimale: solo per il bilanciere (un massimale con manubri è un altro esercizio).
- Nella seduta: chip `BB · 1 DB · 2 DB · 1 KB · 2 KB` sopra i kg; l'app ricorda l'ultima scelta
  per ogni esercizio.
- Import/export: campi `implement` e `implementCount` facoltativi (default bilanciere).

### 2. Colori: nero, viola, bianco, fucsia ✅
**Proposta:** sfondo nero, testo bianco, **viola** come colore principale (pulsanti, selezioni,
scheda attiva), **fucsia** come secondo colore (evidenze, nuovi massimali, seconda serie nei grafici).
Colori dei grafici verificati per contrasto e daltonismo prima di adottarli.

**Deciso (2026-12-08):** tutto viola e fucsia, anche riuscita/fallita (riuscita = viola,
fallita = fucsia). Restano sempre le icone ✓ / ✗, così l'esito non dipende solo dal colore.

**Codici scelti (2026-12-08):** principale `#8400ff`, secondo `#b700ff`. Sono lo sfondo dei
pulsanti (testo bianco, contrasto 6,1 e 4,7); per testo e icone sul nero si usano tinte più
chiare degli stessi colori. Nei grafici: `#8400ff` e `#cf5cff` (tinta di `#b700ff`), coppia
verificata per contrasto e daltonismo. Tutti i colori stanno in `src/index.css` (`@theme`) ed
`EChart.tsx` (`CHART`).

### 3. Squat snatch e squat clean distinti da snatch e clean ✅
**Richiesta:** poter scegliere "squat snatch" e "squat clean" (anche abbreviato "sc").
"Snatch" e "clean" senza altro = **ricezione libera** (squat o power, come viene).

**Proposta:**
- Nuovi esercizi nel catalogo: `squat snatch`, `squat clean` (olimpici).
- Alias riconosciuti nella ricerca e nell'import: "ss", "sq snatch" → squat snatch; "sc",
  "sq clean" → squat clean. Oggi "squat snatch" viene convertito in "snatch": va tolto.
- % e kg: si usa il massimale dell'esercizio stesso; se non c'è, quello di snatch / clean
  (indicato con "rif. snatch").
- I dati già importati come "snatch" restano "snatch" (ricezione libera).

### 4. Riordinare le serie ✅
**Problema:** una serie cancellata per sbaglio e rifatta finisce in fondo.

**Proposta:**
- **"Annulla"** per qualche secondo dopo ogni cancellazione: la serie torna al suo posto.
- **Modalità "Riordina"** nel blocco: frecce ↑ ↓ su ogni serie (più affidabili del
  trascinamento sul telefono).

### 5. Cronometro, poi timer (EMOM ecc.) ✅
- Prima: cronometro semplice nella seduta (start/stop, giri).
- Poi, insieme ai WOD (Fase 2 o successiva): timer per EMOM, Tabata, AMRAP, intervalli,
  con segnale sonoro e vibrazione.

**Fatto (2026-12-09, anticipato su richiesta):** pulsante **Timer** in alto in ogni scheda e nella
seduta. Cronometro (time cap, giri), EMOM, E2MOM, "Ogni…" (es. 1:30), AMRAP, Tabata,
lavoro/recupero; preparazione; 3-2-1 sonoro, vibrazione, schermo acceso; continua anche
chiudendo il pannello (pastiglia in basso a destra).

### 6. Grafici solo per gli esercizi "benchmark" ✅
**Richiesta:** i grafici attuali non piacciono. Mostrarli solo per gli esercizi di riferimento:
front squat, back squat, alzate olimpiche, stacco (deadlift), pull-up ecc.

**Proposta:**
- Contrassegno "esercizio di riferimento" sugli esercizi: attivo di default per snatch,
  clean, jerk, clean & jerk, squat snatch, squat clean, front squat, back squat,
  overhead squat, deadlift, strict press, push press, pull-up; modificabile da Profilo.
- La scheda Grafici mostra solo questi esercizi.

**Deciso (2026-12-08):** il grafico principale è il **massimale stimato (e1RM) nel tempo**
per ogni esercizio di riferimento (anticipato dalla Fase 3): un punto per seduta (la stima
migliore del giorno), media mobile per togliere il rumore, massimali reali segnati con la
data. Per ora e1RM "grezzo"; la correzione con la calibrazione personale dell'RPE arriva in Fase 3.
Resta anche il **volume** per esercizio, con la scelta tra **serie × ripetizioni** (quante
alzate) e **tonnellaggio** (kg totali).
Gli altri grafici sono da decidere più avanti (idee: carico massimo per seduta, curva
carico-RPE, distribuzione delle intensità, rapporti tra alzate tipo snatch/clean).

### 7. Cercare un esercizio e vedere lo storico ✅
**Richiesta:** cercare un esercizio e vedere quanto carico e quante serie × ripetizioni
si erano fatte.

**Proposta:** nella scheda Storico, campo **"Cerca esercizio"**: elenco delle sedute in cui
compare, dalla più recente, con le serie in forma compatta, per esempio
`7 dic · 5×2 @ 52,5 kg · 1×1 @ 57,5 kg (+2) · ✗ 60 kg`, e in cima il massimale attuale
e il miglior carico recente.
Lo stesso storico si apre toccando il nome dell'esercizio durante la seduta, così puoi
controllare cosa hai fatto l'ultima volta mentre ti alleni.

### 8. Sezione "Info" ✅
**Richiesta:** una parte che spieghi sigle e calcoli (sRPE, e1RM ecc.).

**Fatto:** pulsante **Info** in alto in ogni scheda, con voci espandibili: RPE e RIR, e1RM,
tabella RTS, massimale attuale, snatch / squat snatch, percentuali, attrezzo, volume e
tonnellaggio, sRPE e carico, carico acuto/cronico, obiettivi, dove sono i dati.

## 2026-12-09

### 9. Sesso nel Profilo ✅
Donna / Uomo / Altro o preferisco non dirlo, facoltativo. Serve solo per i carichi RX dei
benchmark; senza indicazione si vedono entrambi.

### 10. Niente obiettivi CrossFit per ora ✅
I WOD servono a tenere traccia di cosa si fa; punteggio facoltativo.

## 2026-12-10

### 11. CrossFit: prima il tipo di lavoro, poi gli esercizi ✅
"+ Aggiungi" nella seduta CrossFit: For Time, AMRAP, EMOM, E2MOM / Ogni…, Tabata, Intervalli,
Chipper, Serie (forza); poi parametri (minuti, round, intervallo, time cap) ed esercizi.
Anche Benchmark e WOD già fatti. Pulsante "▶ Timer" sul WOD con il timer già impostato.

### 12. WOD scritto come sulla lavagna ✅
Compilare un campo per ogni esercizio era scomodo: ora gli esercizi si scrivono in un unico
campo di testo, una riga per esercizio (o separati da virgola), e l'app mostra cosa ha
riconosciuto (✓ esercizio noto, + esercizio nuovo che verrà creato).

## 2026-12-13

### 13. CrossFit sostituito da "WOD" ✅
Tolti il pulsante CrossFit e il costruttore WOD. Nella seduta il pulsante **WOD** segna che hai
woddato e apre una nota libera; nello Storico compare il badge "WOD" con la nota.

### 14. Alzate per fascia di carico ✅
Grafici → riuscite e fallite per fascia (es. snatch all'80–85 %) nel periodo scelto, con tabella,
e andamento mese per mese della fascia scelta. Linee tratteggiate nei mesi in cui cambia il massimale.

### 15. Snatch generico e varianti ✅
Il pulsante **snatch** comprende tutte le varianti (power, squat, hang, block…); la riga
"Variante" permette di specializzare. Stessa cosa per clean e jerk.

### 16. Massimale a gradini nel grafico e1RM ✅

### 17. Riuscite in % sui tentativi ✅
I grafici per fascia mostrano di default le riuscite in percentuale sui tentativi (sopra la barra
quanti tentativi); "Numero di alzate" torna ai conteggi. Il tooltip dice "3 su 4 (75%)".

### 18. Varianti: niente "snatch" ripetuto, squat snatch sempre presente ✅

### 19. Snatch semplice = squat snatch ✅
Nei grafici le serie registrate come "snatch" (o "clean") contano come squat snatch (squat clean),
anche per e1RM e massimali della variante. Il jerk senza variante resta "non specificata".
