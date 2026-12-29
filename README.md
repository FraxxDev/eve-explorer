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

## Overlay on Hyprland

The overlay (the button in the app's top bar) is a small window that stays above the game. It works with Chrome, Edge, Brave, Opera and Firefox from version 151, with EVE in "Windowed" or "Fixed Window" mode. On Windows and on Linux with X11 you just open it.

On Wayland a program cannot decide by itself to stay above the others: the compositor decides. On Hyprland with the Lua config, add this block to `~/.config/hypr/hyprland.lua`, or to a file it loads (with dots-hyprland, `~/.config/hypr/custom/rules.lua`):

```lua
-- EVE Explorer: the overlay opens like any other browser window and gets its title right after,
-- so a window_rule cannot recognise it. As soon as the title changes it becomes floating and small.
hl.on("window.title", function(w)
    if w.floating or not tostring(w.title):find("^EVE Explorer, overlay") then return end
    local target = "address:" .. w.address
    hl.dispatch(hl.dsp.window.float({ action = "enable", window = target }))
    hl.dispatch(hl.dsp.window.resize({ x = 380, y = 420, relative = false, window = target }))
end)
```

Save: Hyprland reloads the config by itself, otherwise run `hyprctl reload`. Then reopen the overlay: it opens small and floating, above the other windows of the workspace it opens in. It moves like any other floating window, usually by holding SUPER and dragging.

It takes a hook rather than a `window_rule` because the window is born with the browser's generic name and gets the title "EVE Explorer, overlay" right after, while rules like `float` only apply when a window opens. It is not pinned (`pin`), because on Hyprland that would show it on every workspace. Tested on Hyprland 0.57. It is not yet verified whether it stays above EVE when the game is fullscreen in Hyprland.

## Notes

Free, unofficial tool. EVE Online and its trademarks and data belong to CCP hf. Fit calculations: [EVEShip.fit](https://eveship.fit) (MIT). Data: CCP ESI and SDE, zKillboard, EVE-Scout.
