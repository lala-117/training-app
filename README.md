# Training Log

PWA per tracciare allenamenti di weightlifting e CrossFit e analizzarne i progressi.
Interfaccia in italiano, funziona offline, dati salvati sul dispositivo.

- Specifica e decisioni: [`docs/SPEC.md`](docs/SPEC.md)
- Formato per importare i dati: [`docs/IMPORT.md`](docs/IMPORT.md)
- Miglioramenti richiesti: [`docs/BACKLOG.md`](docs/BACKLOG.md)
- Calcoli (formule documentate e testate): [`src/domain/`](src/domain)

## Sviluppo

```bash
npm ci
npm run dev      # server di sviluppo
npm test         # unit test
npm run build    # build di produzione in dist/
```

Deploy: Cloudflare Worker `training-app` (vedi `wrangler.jsonc`), automatico a ogni push su `main`.

## Dati personali

I dati veri **non vanno mai** messi nella cartella del repository (nemmeno temporaneamente).
I file di test contengono solo dati inventati.
