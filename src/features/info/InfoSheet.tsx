import type { ReactNode } from 'react'
import { Sheet } from '../../ui/components'

/** Glossario: spiega sigle e calcoli usati nell'app. Testi statici. */
const ITEMS: { title: string; body: ReactNode }[] = [
  {
    title: 'RPE e RIR',
    body: (
      <>
        <p><b>RPE</b> (Rate of Perceived Exertion) = quanto è stata dura una serie, da 1 a 10.</p>
        <p><b>RIR</b> = ripetizioni che avevi ancora in riserva. RIR = 10 − RPE.</p>
        <ul>
          <li>RPE 10: non potevi fare altro.</li>
          <li>RPE 9: ti restava 1 ripetizione.</li>
          <li>RPE 8: te ne restavano 2.</li>
          <li>RPE 8,5: forse 2, sicuramente 1.</li>
        </ul>
      </>
    ),
  },
  {
    title: 'e1RM — massimale stimato',
    body: (
      <>
        <p>
          <b>e1RM</b> (estimated 1 Repetition Maximum) è il massimale che probabilmente faresti oggi, calcolato da una serie non massimale.
          Serve a seguire i progressi senza testare il massimale.
        </p>
        <p>Si calcola solo dalle serie col bilanciere completamente riuscite. Ci sono tre metodi:</p>
        <ul>
          <li><b>Tabella RTS</b> (predefinito): vedi la voce sotto.</li>
          <li><b>Epley + RIR</b>: e1RM = kg × (1 + (ripetizioni + RIR) / 30).</li>
          <li><b>Kg in più</b>, per snatch, clean, jerk e varianti: e1RM = kg + i kg in più che dichiari (0, +2, +5, +10).</li>
        </ul>
        <p>Il metodo per le serie con RPE si sceglie nel Profilo.</p>
      </>
    ),
  },
  {
    title: 'Tabella RTS',
    body: (
      <>
        <p>La tabella di Reactive Training Systems dice a che % del massimale corrisponde una serie, date ripetizioni e RPE.</p>
        <p>Conta la somma di ripetizioni fatte e ripetizioni in riserva:</p>
        <ul>
          <li>3 rip @ RPE 8 vale come 5 ripetizioni a cedimento, cioè circa l'86% del massimale;</li>
          <li>quindi e1RM = kg / 0,86.</li>
        </ul>
        <p>Esempi con 100 kg × 1:</p>
        <ul>
          <li>@ RPE 9 → e1RM ≈ 105 kg;</li>
          <li>@ RPE 8 → e1RM ≈ 108 kg.</li>
        </ul>
      </>
    ),
  },
  {
    title: 'Massimale attuale',
    body: (
      <>
        <p>Il massimale attuale è il <b>1RM più recente</b> che hai registrato: non il più alto di sempre, ma l'ultimo.</p>
        <p>Se per un esercizio hai solo massimali su più ripetizioni (es. 3RM), l'app stima l'1RM con la tabella RTS e lo indica con ≈.</p>
        <p>
          Squat snatch e squat clean, se non hanno un massimale proprio, usano quello di snatch e clean.
          In quel caso accanto al massimale compare «rif. Snatch» o «rif. Clean».
        </p>
      </>
    ),
  },
  {
    title: 'Snatch e squat snatch',
    body: (
      <>
        <p><b>Snatch</b> / <b>Clean</b> senza altro: nei grafici contano come <b>squat snatch</b> / <b>squat clean</b>.</p>
        <p><b>Squat snatch</b> / <b>Squat clean</b>: ricezione in squat completo.</p>
        <p>Power e hang sono esercizi separati.</p>
      </>
    ),
  },
  {
    title: 'Percentuali',
    body: (
      <>
        <p>
          Se scrivi una % nella seduta, l'app calcola i kg sul massimale attuale e arrotonda
          al passo scelto nel Profilo (es. 0,5 kg).
        </p>
        <p>
          Se scrivi i kg, ti mostra la % corrispondente.
          Le % valgono solo col bilanciere.
        </p>
      </>
    ),
  },
  {
    title: 'Attrezzo: BB, DB, KB',
    body: (
      <>
        <p><b>BB</b> = bilanciere · <b>DB</b> = manubrio · <b>KB</b> = kettlebell.</p>
        <p>Con manubri e kettlebell i kg si riferiscono al <b>singolo attrezzo</b>:</p>
        <ul>
          <li>«2 DB, 22,5 kg» = due manubri da 22,5 kg;</li>
          <li>nel volume conta 45 kg per ripetizione.</li>
        </ul>
        <p>Le serie con manubri o kettlebell non entrano nel massimale stimato e non propongono nuovi massimali.</p>
      </>
    ),
  },
  {
    title: 'Volume e tonnellaggio',
    body: (
      <>
        <p><b>Serie × ripetizioni</b> = quante ripetizioni riuscite hai fatto.</p>
        <p><b>Tonnellaggio</b> = la somma di kg × ripetizioni riuscite. Esempio:</p>
        <ul>
          <li>5 × 3 a 80 kg = 15 ripetizioni;</li>
          <li>15 × 80 = 1.200 kg.</li>
        </ul>
        <p>Le ripetizioni fallite non contano. Nei complex conta ogni movimento: 1 clean + 2 jerk a 70 kg = 3 alzate, 210 kg.</p>
      </>
    ),
  },
  {
    title: 'Alzate per fascia di carico',
    body: (
      <>
        <p>Conta le alzate col bilanciere per fascia di % del massimale (70–75%, 75–80%, 80–85%…), riuscite e fallite, e come cambiano mese per mese.</p>
        <ul>
          <li>Ogni ripetizione è un'alzata; nei complex conta ogni movimento.</li>
          <li>La % usa il massimale valido <b>in quel giorno</b>, non quello di oggi.</li>
          <li>Per le varianti (power, squat, hang… snatch) la % è sul massimale di snatch; lo stesso per clean e jerk.</li>
          <li>Il pulsante <b>Snatch</b> somma tutte le varianti; sotto puoi sceglierne una sola.</li>
          <li>Le linee tratteggiate segnano i mesi in cui è cambiato il massimale: da lì le stesse % corrispondono a kg diversi.</li>
        </ul>
      </>
    ),
  },
  {
    title: 'sRPE e carico della seduta',
    body: (
      <>
        <p>
          <b>sRPE</b> (session RPE) = quanto è stata dura la <b>seduta intera</b>, da 0 a 10.
          Si indica alla fine, meglio una ventina di minuti dopo.
        </p>
        <p>
          <b>Carico</b> = sRPE × minuti. Esempio: 60 minuti a sRPE 7 = 420.
          Permette di confrontare sedute diverse (pesi, WOD, cardio) sulla stessa scala.
        </p>
      </>
    ),
  },
  {
    title: 'Carico acuto e cronico',
    body: (
      <>
        <p><b>Acuto</b> = carico totale della settimana in corso (lunedì–domenica).</p>
        <p><b>Cronico</b> = media delle 4 settimane precedenti.</p>
        <p>Il <b>rapporto</b> acuto/cronico dice quanto questa settimana si discosta dal solito:</p>
        <ul>
          <li>attorno a 1: settimana in linea con le precedenti;</li>
          <li>molto sopra 1 (es. 1,5): aumento brusco del carico.</li>
        </ul>
        <p>È un'indicazione, non una regola.</p>
      </>
    ),
  },
  {
    title: 'Timer: EMOM, AMRAP, Tabata…',
    body: (
      <>
        <ul>
          <li><b>EMOM</b> (Every Minute On the Minute): a ogni minuto riparti; il tempo che avanza è recupero.</li>
          <li><b>E2MOM</b>: lo stesso, ogni 2 minuti. Con <b>Ogni…</b> scegli tu l'intervallo (es. ogni 1:30).</li>
          <li><b>AMRAP</b> (As Many Rounds/Reps As Possible): più round possibili nel tempo dato; il timer conta alla rovescia.</li>
          <li><b>Tabata</b>: 20 secondi di lavoro e 10 di recupero, di solito 8 round.</li>
          <li><b>Lavoro / recupero</b>: intervalli con tempi a scelta (es. 40″ / 20″).</li>
          <li><b>Cronometro</b>: per i For Time, con time cap facoltativo e i giri.</li>
        </ul>
        <p>Suona 3-2-1 prima di ogni cambio, vibra e tiene lo schermo acceso. Se chiudi il pannello il timer continua: lo ritrovi nel pulsante in basso a destra.</p>
        <p>Con lo schermo spento il telefono può sospendere l'app e i suoni: meglio lasciarlo acceso.</p>
      </>
    ),
  },
  {
    title: 'Obiettivi',
    body: (
      <>
        <p>
          Un obiettivo di carico si segna come raggiunto da solo quando registri un massimale uguale o superiore,
          con la data di quel massimale.
        </p>
        <p>A fine seduta, se una serie riuscita supera il tuo massimo di sempre, l'app ti propone di salvarla come nuovo massimale.</p>
      </>
    ),
  },
  {
    title: 'Dove sono i miei dati',
    body: (
      <>
        <p>Tutto resta <b>solo su questo telefono</b>, nel browser: nessun server, nessun account.</p>
        <p>
          Se cancelli i dati del sito o disinstalli il browser li perdi.
          Per questo conviene usare ogni tanto <b>Profilo → Esporta dati</b> e conservare il file fuori dal telefono.
        </p>
      </>
    ),
  },
]

export function InfoSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Info">
      <div className="space-y-2">
        {ITEMS.map((it) => (
          <details key={it.title} className="group rounded-xl bg-zinc-800/60 px-3 py-2">
            <summary className="cursor-pointer list-none py-1 font-medium marker:hidden">
              <span className="mr-2 inline-block text-accent-400 transition-transform group-open:rotate-90">›</span>
              {it.title}
            </summary>
            <div className="space-y-2 pb-2 pt-1 text-sm text-zinc-300 [&_li]:ml-4 [&_li]:list-disc">{it.body}</div>
          </details>
        ))}
      </div>
    </Sheet>
  )
}
