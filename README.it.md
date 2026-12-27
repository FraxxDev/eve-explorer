# EVE Explorer

[English](README.md)

App locale per esplorare New Eden a basso rischio: giro di sistemi nullsec sicuri, mappa con rotta in tempo reale, fit economici con prezzi veri, vendita del bottino.

## Installazione

Serve un solo file. Mettilo nella cartella che preferisci: al primo avvio installa tutto lì accanto, poi si aggiorna da solo a ogni apertura.

**Windows:** scarica [avvia.bat](https://github.com/FraxxDev/eve-explorer/releases/latest/download/avvia.bat) e fai doppio clic. Se compare un avviso: "Ulteriori informazioni", poi "Esegui comunque".

**Linux e Mac:** apri il terminale nella cartella scelta e incolla:

```sh
curl -fsSLO https://github.com/FraxxDev/eve-explorer/releases/latest/download/avvia.sh && sh avvia.sh
```

Le volte dopo basta `sh avvia.sh`. Per disinstallare, cancella la cartella `EVE-Explorer`.

Login, preset e preferenze restano nel tuo browser.

## Sviluppo

Servono Node 26 e [uv](https://docs.astral.sh/uv/).

| Comando | Cosa fa |
| --- | --- |
| `npm ci` | Installa le dipendenze |
| `npm run dev` | App in sviluppo su http://localhost:8377/ |
| `npm run check` / `npm test` | Controllo dei tipi / test della logica |
| `uv run python -m unittest discover tests` | Test dell'aggiornamento |
| `npm run bundle` | Controlli, build e file da pubblicare in `bundle/` |
| `npm run data -- <cartella SDE>` | Rigenera `public/data` dall'archivio JSONL di CCP estratto |

Un push su `main` pubblica: GitHub compila, prova il file di avvio su Windows e Linux e, se funziona, aggiorna il ramo `stable` che ricevono gli utenti. La prova su Mac parte dopo e non blocca.

## Note

Strumento gratuito non ufficiale. EVE Online e i relativi marchi e dati sono di proprietà di CCP hf. Calcolo dei fit: [EVEShip.fit](https://eveship.fit) (MIT). Dati: CCP ESI e SDE, zKillboard, EVE-Scout.
