# EVE Explorer

[Italiano](README.it.md)

A local app for exploring New Eden at low risk: trips through quiet nullsec systems, a map with your route in real time, cheap fits with real prices, and help selling your loot. In English and Italian.

## Install

You need a single file. Put it in any folder: the first run installs everything next to it, then it updates itself every time you open it.

**Windows:** download [avvia.bat](https://github.com/FraxxDev/eve-explorer/releases/latest/download/avvia.bat) and double-click it. If a warning appears: "More info", then "Run anyway".

**Linux and Mac:** open a terminal in the folder you chose and paste:

```sh
curl -fsSLO https://github.com/FraxxDev/eve-explorer/releases/latest/download/avvia.sh && sh avvia.sh
```

After that, `sh avvia.sh` is enough. To uninstall, delete the `EVE-Explorer` folder.

Login, presets and preferences stay in your browser.

## Development

You need Node 26 and [uv](https://docs.astral.sh/uv/).

| Command | What it does |
| --- | --- |
| `npm ci` | Installs the dependencies |
| `npm run dev` | Development app at http://localhost:8377/ |
| `npm run check` / `npm test` | Type check / logic tests |
| `uv run python -m unittest discover tests` | Update tests |
| `npm run bundle` | Checks, build and files to publish in `bundle/` |
| `npm run data -- <SDE folder>` | Regenerates `public/data` from CCP's extracted JSONL archive |

A push to `main` publishes: GitHub builds the app, tries the start file on Windows and Linux and, if it works, updates the `stable` branch that users receive. The Mac test runs afterwards and does not block.

Texts live in `src/lib/i18n`, one folder per language. Code comments are in Italian.

## Notes

Free, unofficial tool. EVE Online and its trademarks and data belong to CCP hf. Fit calculations: [EVEShip.fit](https://eveship.fit) (MIT). Data: CCP ESI and SDE, zKillboard, EVE-Scout.
