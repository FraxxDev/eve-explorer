# EVE Explorer: guida alle modifiche

TypeScript + Svelte 5 (runes) + Vite. App statica, nessun server proprio. Testi dell'interfaccia in italiano e inglese.
Leggi solo i file della riga che ti serve.

| Per cambiare | Apri |
| --- | --- |
| Testi dell'interfaccia (ogni voce in entrambe le lingue) | `src/lib/i18n/it/<sezione>.ts` e `en/<sezione>.ts` |
| Suoni: note e volume, clic / preferenza | `src/lib/ui/sound.ts` / `settings.sounds`, pulsante in `TopBar.svelte` |
| Novità dopo un aggiornamento: testi / scheda | `src/app/news.ts` / `NewsCard.svelte` |
| Triangolo giallo sui comandi nuovi: elenco / segno | `MARKS` in `src/app/news.ts` / `src/app/NewMark.svelte`, accanto al comando |
| Overlay sopra al gioco: finestrella (Chromium, Firefox 151+) / blocchi e pagine affiancate / ordine, pagine, kill e salti / comando per Hyprland | `src/features/overlay/overlay.svelte.ts` / `Overlay.svelte` / `src/lib/domain/overlay.ts`, `settings.overlay` / `hyprland.ts` e i due README |
| Legenda della mappa (se cambi un simbolo o un colore, aggiornala) | `src/features/explore/MapLegend.svelte`, `SCALES` in `view.svelte.ts` |
| Testi dei "?" (voce nuova o ambigua: aggiungi qui e metti `<Help about="…" />`) | `src/lib/i18n/it/help.ts` e `en/help.ts` |
| Mappa interna del sistema | `src/features/explore/SystemMap.svelte`, `src/lib/domain/orbit.ts`, dati da `scripts/build-interiors.ts` |
| Guida al nullsec (testi / struttura e fonti / disegni) | `src/lib/i18n/it/guide.ts` e `en/guide.ts` / `src/features/guide/nullsec.ts` / `Drawing.svelte` |
| Scontri e battaglie: riconoscimento e peso / scheda nel sistema / vicino alla rotta e allarmi | `src/lib/domain/battles.ts` / `src/features/explore/FightNote.svelte` / `fights`, `camps` in `route.svelte.ts`, `src/app/alarms.svelte.ts` |
| Allarmi di pericolo (suoni più forti): note / chi li suona | `ALARMS` in `src/lib/ui/sound.ts` / `notify(testo, tipo, allarme)`, `watch-route.ts`, `alarms.svelte.ts` |
| Beta: scritta nell'angolo e avviso a ogni apertura (per toglierla vedi il commento in `Beta.svelte`) | `src/app/beta/`, testi in `src/lib/i18n/*/beta.ts` |
| Controllo dei gate in nullsec / smartbomb, dictor e HIC dalle kill | `src/features/explore/BubbleCheck.svelte`, `findLookout` in `src/lib/domain/orbit.ts` / `gearOf`, `campCause`, `gearAt` in `src/lib/domain/risk.ts` |
| Mappa per alleanza | `src/lib/domain/sovereignty.ts`, `holdings` in `intel.svelte.ts`, `view.svelte.ts` |
| Invio al gioco: waypoint, tratti da autopilota / deviazioni scelte dal gioco | `src/lib/state/courier.svelte.ts`, `nextLeg` e `onlyWay` in `src/lib/domain/homing.ts` / `detour` in `src/lib/state/route.svelte.ts` |
| Schede: posizioni, slot, misure / disegno e trascinamento / menu | `src/lib/domain/dock.ts` / `src/lib/ui/Dock.svelte` / `src/app/PanelMenu.svelte` |
| Punteggio di sicurezza (pirati NPC: elenco in `config.ts`) | `src/lib/domain/risk.ts` |
| Dati fissi del gioco, ricerca di oggetti e sistemi | `src/lib/domain/archive.ts`, caricati da `src/lib/state/game.svelte.ts` |
| Ritorno a casa e rotta che segue la posizione, ritorno in attesa (`waiting` in `route.svelte.ts`) | `src/lib/domain/homing.ts`, `src/app/follow-pilot.svelte.ts`, `src/features/explore/HomePanel.svelte` |
| Scelta del giro / varietà tra una ricerca e l'altra | `src/lib/domain/planner.ts` / `pickVaried` lì dentro, zone già proposte in `settings.seenTours` |
| Split e divario: conti / Mercato / riga "Tra giocatori" in Vendi | `src/lib/domain/appraisal.ts` / `HubPrices.svelte`, `SellCalculator.svelte` / `src/features/sell/TradeValue.svelte` |
| Siti: D-Scan incollato / classe ed effetto dei wormhole (dati da `scripts/build-wormholes.ts`) / link utili nella Guida | `src/lib/domain/dscan.ts` / `src/lib/domain/wormholes.ts`, `src/features/sites/WormholeInfo.svelte` / `src/features/guide/links.ts` |
| Elenco incollato in Vendi: lettura / cosa resta fuori | `parseCargo` in `src/lib/domain/market.ts` / `src/features/sell/LeftOut.svelte` |
| Dove e come vendere (Vendi e calcolatore del Mercato) | `src/features/sell/find-buyers.ts`, `src/lib/domain/selling.ts`, `market.ts`; cursori in `SaleOptions.svelte`; ultimo confronto in `sale.svelte.ts`, avviso se è vecchio in `StaleNote.svelte` |
| Mercato: disposizione / dati / hub / grafico / osservati | `src/features/market/MarketPage.svelte` / `market.svelte.ts`, `item.svelte.ts` / `HubPrices.svelte` / `PriceChart.svelte` / `WatchList.svelte` |
| Catalogo del Mercato: elenco / filtri / albero | `src/features/market/Catalogue.svelte` / `filters.svelte.ts` / `src/lib/domain/catalogue.ts` |
| Pianeti: conti e resa degli estrattori / calcolatore / colonie vere e avvisi | `src/lib/domain/planets.ts` / `src/features/production/planets/planner.svelte.ts` / `src/lib/state/colonies.svelte.ts` |
| Aprire un oggetto nel gioco: comando / icona / nome con i due collegamenti | `src/lib/state/game-window.ts` / `src/lib/ui/GameLink.svelte` / `src/features/market/ItemLink.svelte` |
| Salti nel Mercato: partenza / etichetta | `src/features/market/origin.svelte.ts` / `Jumps.svelte` |
| "Compra vicino": conti / scheda | `src/lib/domain/buying.ts` / `src/features/market/BuyNearby.svelte` |
| Carrello: conti / ricerca e piani / scheda; partenza e zona comuni con "Compra vicino" | `planCart` in `src/lib/domain/buying.ts` / `src/features/market/cart.svelte.ts` / `CartPanel.svelte`; `near.svelte.ts`, `NearOptions.svelte` |
| Peso della strada nel carrello / dal Fit al carrello | `STOP_JUMPS` e `MOST` in `src/lib/domain/buying.ts`, `settings.cartJumpCost` / `src/features/fit/FitPrices.svelte`, `shoppingList` in `src/lib/fitting/pricing.ts` |
| Hangar: conti / dati e ricerca / schede | `src/lib/domain/assets.ts` / `src/features/hangar/stock.svelte.ts` / `PlaceList.svelte`, `PlaceContents.svelte` |
| Portafoglio: categorie, ordini superati / dati e archivio dei movimenti / schede | `src/lib/domain/wallet.ts` / `src/features/wallet/sources.ts` / `*Panel.svelte` |
| Skill: conti (tempi, requisiti, ordine del piano) / livelli e coda veri, avvisi / obiettivo e piano salvato | `src/lib/domain/skills.ts` / `src/lib/state/training.svelte.ts` / `src/features/skills/goal.svelte.ts` |
| Skill consigliate per esplorare: elenco / effetti sul fit | `EXPLORATION_SKILLS`, `PILOT_SKILLS` in `src/lib/config.ts` / `src/features/skills/BoostPanel.svelte` |
| Dati personali letti da CCP con un permesso: caricamento / scheda "manca il permesso" | `src/lib/state/personal.svelte.ts` / `src/lib/ui/NeedsAccess.svelte` |
| Industria e mining: conti / schede | `src/lib/domain/industry.ts`, `mining.ts` / `src/features/production/industry/`, `mining/` |
| Dati di progetti, minerali, colonie e skill | `convertProduction` e `training` in `src/lib/data/convert.ts`, `loadProduction` e `loadTraining` in `static.ts` |
| Esplora: scheda Viaggio (vale per ogni rotta) / Giri in nullsec (attività a parte, chiusa o aperta con `settings.toursOpen`) | `src/features/explore/TripPanel.svelte` / `PlannerPanel.svelte` |
| Scelta della strada (più sicura, più rapida, solo highsec, sicurezza minima): costi e regole / preferenze con e senza carico / comando / ricalcolo | `src/lib/domain/roads.ts` / `src/lib/state/roads.ts` / `src/lib/ui/RoadChoice.svelte` / `changeRoads` in `src/lib/state/route.svelte.ts` |
| Strada migliore durante il viaggio: quando / proposta all'andata | `worthSwitching` in `src/lib/domain/roads.ts` / `review`, `suggest` in `route.svelte.ts`, riquadro in `RoutePanel.svelte` |
| Tempeste metaliminali: zone / effetto sui giri | `src/lib/domain/storms.ts` / `stormCost` in `src/lib/domain/planner.ts` |
| Login e permessi (un permesso nuovo: `SCOPES` e `renew.uses`) | `src/lib/auth/sso.ts`, guida in `src/features/profile/LoginGuide.svelte`, rinnovo in `RenewAccess.svelte` |
| Cosa finisce agli utenti, pubblicazione | `scripts/bundle.py`, `.github/workflows/publish.yml` |

## Regole
- Ogni strada si calcola con `waysFrom(da, carico)` di `lib/state/roads.ts`: `empty` per Viaggio e giri, `cargo` per ritorno, Vendi, Compra vicino e carrello. Una strada nuova va mostrata solo dopo aver caricato le kill delle regioni che attraversa.
- Esplora serve a molte attività: ciò che vale per ogni viaggio sta in Viaggio, ciò che serve a una sola attività in una scheda sua, richiudibile.
- `lib/domain` è logica pura, senza rete né Svelte: ogni modifica ha un test in `tests/`.
- Le chiamate di rete stanno solo in `lib/api`, `lib/auth`, `lib/data`. Un nuovo dominio va aggiunto anche a `POLICY` in `vite.config.ts`.
- Nessun testo visibile scritto nei componenti o nella logica: si usa `t.<sezione>.<voce>`, con italiano e inglese insieme. Frasi con numeri o plurali sono funzioni. Un test cerca l'italiano rimasto fuori da `src/lib/i18n`.
- Un file CSS per sezione, dentro `@layer features`; valori ripetuti solo in `tokens.css`.
- Ogni pagina con schede usa `<Dock>`: una scheda nuova è uno snippet, una voce in `panels` e un posto in `columns`.
- Nuova sezione: cartella in `features/`, voce in `router.svelte.ts`, `Neocom.svelte`, `App.svelte`.
- I dati dell'utente stanno solo in IndexedDB (`lib/db.ts`), mai nei file del progetto.
- Rispetta i limiti: zKillboard cache di 1 ora, R2Z2 almeno 6 s dopo un 404 (i 404 in console sono normali). `sequence.json` si chiede solo senza una posizione salvata, o zKillboard blocca l'indirizzo: regole in `src/lib/domain/live-feed.ts`.
- `public/data` è generato: non modificarlo a mano.
- Python passa sempre da uv (`pyproject.toml`, `uv.lock`, `.venv`). Le dipendenze di `update.py` stanno anche nella sua intestazione, usata alla prima installazione: un test controlla che coincidano.
- `avvia.bat` e `avvia.sh` non si aggiornano da soli sui PC degli utenti: tienili minimi, la logica va in `update.py`. `avvia.bat` solo ASCII.
- Ogni pubblicazione che cambia qualcosa per gli utenti aggiunge una voce, nelle due lingue, in cima a `src/app/news.ts` (`id` più alto): senza, la scheda delle novità non si apre.
- Prima di cambiare uno stato o una funzione usata da più sezioni: `graphify callers <nome>` / `graphify importers <file>`. `graphify query` solo con nomi di simboli esatti e `--budget` sotto 800. Se il grafo è più vecchio dell'ultimo commit, `/graphify --update`.
- Prima di chiudere: `npm run bundle` e `uv run python -m unittest discover tests`. Un push su `main` arriva agli utenti se le prove su GitHub passano.
