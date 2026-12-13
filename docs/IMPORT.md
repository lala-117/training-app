# Importare i dati

L'app importa un file **JSON** nel formato `training-app` versione 1.
Lo stesso formato è usato da **Profilo → Dati → Esporta dati**: un export si può sempre reimportare.

> ⚠️ **Il file con i tuoi dati veri non va mai salvato dentro la cartella di questo repository.**
> Tienilo sul telefono (es. nella cartella Download) o comunque fuori dal progetto.

## Come importare

1. Prepara il file JSON (a mano, oppure con il prompt qui sotto in una chat con Claude).
2. Salvalo sul telefono come `dati.json`.
3. Nell'app: **Profilo → Dati → Importa dati** e scegli il file.
4. L'app mostra un'anteprima (quanti massimali, sedute, serie…) oppure l'elenco degli errori,
   con il punto preciso del file (es. `sessions[3].lifts[0].sets[1].kg`). Niente viene scritto
   finché non premi **Importa**, e l'importazione è "tutto o niente".

**Reimportare è sicuro:** se importi due volte lo stesso file, gli elementi già presenti vengono
saltati (non si creano doppioni). Puoi quindi correggere il file e reimportarlo.
Attenzione: se cambi un elemento già importato (es. correggi i kg di una seduta), viene
considerato un elemento nuovo. In quel caso elimina prima la vecchia seduta dall'app.

## Regole del formato

- **Esercizi per nome, in inglese**: `snatch`, `clean`, `clean & jerk`, `jerk`, `split jerk`,
  `squat snatch`, `squat clean`, `power snatch`, `back squat`, `front squat`, `overhead squat`, `snatch pull`, `clean pull`,
  `push press`, `strict press`, `deadlift`, `pull-up`, `toes-to-bar`, `thruster`, `wall ball`…
  Alcuni nomi italiani vengono convertiti automaticamente (es. "strappo" → `snatch`,
  "girata" → `clean`, "slancio" → `clean & jerk`), ma è meglio usare quelli inglesi.
  Un nome sconosciuto diventa un esercizio personale (l'anteprima te lo segnala).
- **Unità**: kg, metri, secondi o minuti come indicato dal nome del campo.
- **Date**: `aaaa-mm-gg`. Per i massimali e le skill va bene anche una data approssimativa:
  `aaaa-mm` o `aaaa`.
- **Campi sconosciuti vengono rifiutati** (per evitare errori di battitura silenziosi).
- Limite: 5 MB per file.

## Struttura

Tutte le sezioni sono facoltative tranne `format` e `version`.

```jsonc
{
  "format": "training-app",
  "version": 1,

  // Esercizi personali non presenti nel catalogo (facoltativo)
  "exercises": [{ "name": "zercher squat", "category": "squat" }],
  // category: olympic | squat | pull | press | hinge | gymnastics | monostructural | accessory | other

  "maxes": [
    {
      "exercise": "snatch",
      "kg": 62,
      "reps": 1,                 // default 1 (massimale su 3 ripetizioni → 3)
      "date": "2026-10",         // anche approssimativa
      "confidence": "certain",   // certain | memory ("a memoria")
      "source": "tested",        // historical | tested | competition
      "note": "testo libero"     // facoltativo
    }
  ],

  "bodyWeights": [{ "date": "2026-11-01", "kg": 61.5 }],

  "goals": [
    { "kind": "kg", "exercise": "snatch", "label": "Snatch 70 kg", "target": 70, "deadline": "2027-06-30" },
    { "kind": "time", "label": "Fran sotto i 5 minuti", "target": 300 }  // tempo in secondi
  ],

  "sessions": [
    {
      "date": "2026-11-20",
      "start": "18:30",          // facoltativo
      "durationMin": 90,         // durata reale inizio-fine; se manca, la seduta non entra nel carico
      "type": "weightlifting",   // weightlifting | crossfit | other (se manca viene dedotto)
      "sessionRpe": 7,           // 0-10
      "notes": "testo libero",
      "didWod": true,            // facoltativo: quel giorno hai woddato
      "wodNote": "AMRAP 12' wall ball e burpee", // facoltativo, max 2000 caratteri
      "tags": ["dormito male", "spalla"],

      "lifts": [
        {
          "exercise": "snatch",
          "sets": [
            { "kg": 50, "reps": 2, "sets": 3, "rpe": 7 },        // 3 serie da 2 a 50 kg
            { "percent": 80, "reps": 1 },                        // kg calcolati dal massimale
            { "kg": 55, "reps": 1, "kgMore": 2 },                // "potevo fare +2 kg"
            { "kg": 58, "reps": 1, "successfulReps": 0 }         // alzata fallita
          ]
        },
        {
          "complex": [
            { "exercise": "snatch pull", "reps": 1 },
            { "exercise": "snatch", "reps": 1 },
            { "exercise": "overhead squat", "reps": 1 }
          ],
          "reference": "snatch",   // facoltativo: su quale massimale si calcola la %
          "sets": [{ "kg": 45, "reps": 1, "sets": 3 }]
        }
      ]
    },
    {
      "date": "2026-11-22",
      "durationMin": 60,
      "sessionRpe": 9,
      "wod": {
        "title": "Fran",
        "benchmark": "Fran",       // se è un benchmark o un test ripetuto
        "format": "for_time",      // amrap | emom | for_time | chipper | tabata | intervals | other
        "timeCapMin": 10,          // facoltativi: timeCapMin, durationMin, rounds, intervalSec
        "description": "21-15-9",
        "movements": [
          { "exercise": "thruster", "reps": 45, "kg": 30 },
          { "exercise": "pull-up", "reps": 45,
            "scaling": { "band": "green", "rx": false } }   // anche: kg, bandThicknessMm, variant
        ],
        "score": { "type": "time", "time": "6:12" },
        // type: time (time "m:ss") | rounds_reps (rounds, reps) | load (kg) | reps | calories | distance (value)
        "rx": false
      }
    }
  ],

  "skills": [
    { "track": "Bar muscle-up", "step": "strict pull-up", "unlockedAt": "2026-05" }
  ],
  "skillLogs": [
    { "track": "Bar muscle-up", "step": "butterfly", "date": "2026-11-10", "band": "red" }
  ]
}
```

Dettagli sulle serie (`sets`):

| Campo | Obbligatorio | Significato |
|---|---|---|
| `kg` oppure `percent` | uno dei due | con solo `percent`, i kg si calcolano dal massimale valido a quella data (serve un massimale) |
| `reps` | sì | ripetizioni per serie (per i complex: quante volte il complex) |
| `sets` | no | serie identiche ripetute (default 1) |
| `successfulReps` | no | ripetizioni riuscite (default: tutte). 0 = fallita |
| `rpe` | no | 0-10 |
| `kgMore` | no | alzate olimpiche: 0, 2, 5 o 10 kg in più possibili |
| `implement` | no | `barbell` (default), `dumbbell`, `kettlebell` |
| `implementCount` | no | solo manubri/kettlebell: 1 o 2. I `kg` sono **per singolo attrezzo** (2 manubri da 22,5 → `"kg": 22.5, "implementCount": 2`). Con manubri/kettlebell serve `kg`, non `percent` |
| `restSec` | no | recupero in secondi |
| `peakVelocity` | no | velocità di picco in m/s |

Bande elastiche (`band`): `none`, `yellow`, `red`, `black`, `purple`, `green`, `blue`, `orange`, `other`.

Linee di skill predefinite (`track` → `step`): *Bar muscle-up*, *Ring muscle-up*, *Toes-to-bar*,
*Handstand*, *Double under*, *Altre* (vedi `docs/SPEC.md`, sezione 5). Linee o passaggi con
altri nomi vengono creati come personali.

## Prompt da incollare nella chat che contiene i tuoi dati

Copia tutto il blocco qui sotto e incollalo **nella chat dove hai i dati** (o insieme ai tuoi
appunti). Poi salva la risposta come `dati.json` sul telefono.

````text
Devo importare i miei dati di allenamento in un'app. Riscrivi TUTTI i dati di allenamento
presenti in questa conversazione (massimali, peso corporeo, obiettivi, sedute di weightlifting,
WOD di CrossFit, progressi nelle skill di ginnastica) in un unico file JSON con ESATTAMENTE
questo formato. Rispondi solo con il JSON, in un unico blocco di codice, senza commenti.

Regole:
- "format": "training-app" e "version": 1 sono obbligatori.
- Nomi degli esercizi SEMPRE in inglese e minuscolo: "snatch", "clean", "clean & jerk", "jerk",
  "split jerk", "power snatch", "power clean", "hang snatch", "back squat", "front squat",
  "overhead squat", "snatch pull", "clean pull", "push press", "strict press", "deadlift",
  "pull-up", "toes-to-bar", "thruster", "wall ball", "double under", "row", "run"…
  Mai "strappo", "slancio" o "girata".
- "snatch" e "clean" = ricezione libera (o non specificata). Solo se è scritto esplicitamente
  "squat snatch" / "squat clean" (anche "ss" / "sc") usa "squat snatch" / "squat clean".
- Manubri o kettlebell: "implement": "dumbbell" o "kettlebell" e "implementCount": 1 o 2;
  "kg" è il peso di UN attrezzo.
- Date "aaaa-mm-gg". Solo per massimali e skill, se non conosci il giorno usa "aaaa-mm" o "aaaa".
- Non inventare nulla: se un dato non c'è, ometti il campo. Non aggiungere campi non previsti.
- Massimali: "confidence": "memory" se il dato era a memoria o incerto, altrimenti "certain";
  "source": "competition" se in gara, "tested" se testato, altrimenti "historical".
- Serie: usa "kg"; se nei dati c'è solo la percentuale usa "percent" (es. 80) al posto di "kg".
  Più serie uguali → un solo oggetto con "sets": N. Alzate fallite → "successfulReps": 0
  (o il numero di ripetizioni riuscite).
- Complex (es. 1 snatch pull + 1 snatch + 1 overhead squat) → "complex" con l'elenco dei
  componenti al posto di "exercise".
- WOD: "score.type": "time" con "time": "m:ss", oppure "rounds_reps" con "rounds" e "reps",
  oppure "load" con "kg". "rx": false se scalato. Scaling per movimento in "scaling"
  (band: none, yellow, red, black, purple, green, blue, orange, other; variant: esercizio usato al
  posto di quello previsto, es. "ring row").
- Se in una seduta c'erano sia pesi sia WOD, metti entrambi ("lifts" e "wod") nella stessa seduta.
- Se il JSON viene molto lungo, dividilo in più risposte complete e valide (ognuna con
  "format" e "version"), per esempio per anno: le importerò una alla volta.

Formato (esempio con dati inventati):
{
  "format": "training-app",
  "version": 1,
  "maxes": [
    { "exercise": "snatch", "kg": 62, "reps": 1, "date": "2026-10", "confidence": "certain", "source": "tested" }
  ],
  "bodyWeights": [{ "date": "2026-11-01", "kg": 61.5 }],
  "goals": [
    { "kind": "kg", "exercise": "snatch", "label": "Snatch 70 kg", "target": 70, "deadline": "2027-06-30" }
  ],
  "sessions": [
    {
      "date": "2026-11-20", "start": "18:30", "durationMin": 90, "type": "weightlifting",
      "sessionRpe": 7, "notes": "gambe pesanti", "tags": ["dormito male"],
      "lifts": [
        { "exercise": "snatch", "sets": [
          { "kg": 50, "reps": 2, "sets": 3, "rpe": 7 },
          { "kg": 55, "reps": 1, "kgMore": 2 },
          { "kg": 58, "reps": 1, "successfulReps": 0 }
        ] },
        { "complex": [ { "exercise": "snatch pull", "reps": 1 }, { "exercise": "snatch", "reps": 1 },
                       { "exercise": "overhead squat", "reps": 1 } ],
          "sets": [ { "kg": 45, "reps": 1, "sets": 3 } ] }
      ]
    },
    {
      "date": "2026-11-22", "durationMin": 60, "type": "crossfit", "sessionRpe": 9,
      "wod": {
        "title": "Fran", "benchmark": "Fran", "format": "for_time", "timeCapMin": 10,
        "movements": [
          { "exercise": "thruster", "reps": 45, "kg": 30 },
          { "exercise": "pull-up", "reps": 45, "scaling": { "band": "green", "rx": false } }
        ],
        "score": { "type": "time", "time": "6:12" },
        "rx": false
      }
    }
  ],
  "skills": [ { "track": "Bar muscle-up", "step": "strict pull-up", "unlockedAt": "2026-05" } ],
  "skillLogs": [ { "track": "Bar muscle-up", "step": "butterfly", "date": "2026-11-10", "band": "red" } ]
}

Campi ammessi per ogni elemento (nessun altro):
- maxes: exercise, kg, reps, date, confidence, source, note
- bodyWeights: date, kg
- goals: kind (kg | time | reps), exercise, label, target (kg, secondi o ripetizioni), deadline, achievedAt
- sessions: date, start, durationMin, type (weightlifting | crossfit | other), sessionRpe (0-10), notes, tags, didWod (true se quel giorno hai woddato), wodNote (max 2000 caratteri), lifts, wod
- lifts: exercise oppure complex [{exercise, reps}], reference, sets
- sets: kg oppure percent, reps, sets, successfulReps, rpe, kgMore (0 | 2 | 5 | 10), restSec, peakVelocity,
  implement (barbell | dumbbell | kettlebell), implementCount (1 | 2)
- wod: title, format (amrap | emom | for_time | chipper | tabata | intervals | other), description,
  timeCapMin, durationMin, rounds, intervalSec, benchmark, movements, score, rx
- movements: exercise, reps, kg, distanceM, calories, note, scaling {kg, band, bandThicknessMm, variant, rx}
- score: type (time | rounds_reps | load | reps | calories | distance), time, rounds, reps, kg, value, cappedOut
- skills: track, step, unlockedAt, note
- skillLogs: track, step, date, band, note
- skill predefinite (track → step): "Bar muscle-up" → hollow/arch hold, kipping swing,
  pull-up con elastico, strict pull-up, kipping pull-up, butterfly, chest-to-bar,
  hip-to-bar e transizioni, bar muscle-up; "Ring muscle-up" → ring row, false grip, ring dip,
  transizione bassa, ring muscle-up; "Toes-to-bar" → knee raise, kipping knee raise, toes-to-bar;
  "Handstand" → wall hold, wall walk, pike/abmat HSPU, HSPU, handstand walk;
  "Double under" → single, power single, DU singoli, DU unbroken;
  "Altre" → pistol squat, rope climb, legless rope climb.
````

Se l'app segnala errori, puoi incollare gli errori nella stessa chat chiedendo di correggere il JSON.
