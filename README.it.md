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

## Overlay su Hyprland

L'overlay (il pulsante nella barra in alto dell'app) è una finestrella che resta sopra al gioco. Funziona con Chrome, Edge, Brave, Opera e Firefox dalla versione 151, con EVE in "Windowed" o "Fixed Window". Su Windows e su Linux con X11 basta aprirla.

Su Wayland un programma non può decidere da solo di restare sopra agli altri: lo decide il compositor. Su Hyprland con la configurazione in Lua aggiungi questo blocco a `~/.config/hypr/hyprland.lua`, o a un file che carica (con dots-hyprland, `~/.config/hypr/custom/rules.lua`):

```lua
-- EVE Explorer: l'overlay si apre come una finestra qualsiasi del browser e prende il titolo subito dopo,
-- quindi una window_rule non lo riconosce. Appena cambia titolo diventa mobile e piccolo.
hl.on("window.title", function(w)
    if w.floating or not tostring(w.title):find("^EVE Explorer, overlay") then return end
    local target = "address:" .. w.address
    hl.dispatch(hl.dsp.window.float({ action = "enable", window = target }))
    hl.dispatch(hl.dsp.window.resize({ x = 380, y = 420, relative = false, window = target }))
end)
```

Salva: Hyprland ricarica la configurazione da solo, altrimenti lancia `hyprctl reload`. Poi riapri l'overlay: si apre piccolo e mobile, sopra alle altre finestre dello spazio di lavoro in cui compare. Si sposta come le altre finestre mobili, di solito tenendo premuto SUPER e trascinando.

Serve un comando e non una `window_rule` perché la finestrella nasce col nome generico del browser e prende il titolo "EVE Explorer, overlay" subito dopo. Le regole come `float` invece si applicano solo all'apertura. Non è fissata con `pin`, perché su Hyprland comparirebbe in ogni spazio di lavoro. Provato su Hyprland 0.57. Non è ancora verificato se resta sopra a EVE quando il gioco è a schermo intero in Hyprland.

## Note

Strumento gratuito non ufficiale. EVE Online e i relativi marchi e dati sono di proprietà di CCP hf. Calcolo dei fit: [EVEShip.fit](https://eveship.fit) (MIT). Dati: CCP ESI e SDE, zKillboard, EVE-Scout.
