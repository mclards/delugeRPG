# DelugeRPG Stealth Client v2.0

[![Version](https://img.shields.io/badge/version-v2.0.5-blue.svg)](https://github.com/mclards/delugeRPG/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-brightgreen.svg)](https://github.com/mclards/delugeRPG)
[![Engine](https://img.shields.io/badge/engine-Electron%2038%20%7C%20Chromium%20142-orange.svg)](https://github.com/mclards/delugeRPG)
[![License](https://img.shields.io/badge/license-MIT-lightgrey.svg)](LICENSE)

Standalone hardened desktop client for **DelugeRPG**. Version 2.0 introduces a unified 5-tab docked workspace rail (`Team | Evo | Catch | Safety | Ads`), a dedicated scrollable Safety & Anti-Ban Limits panel, clickable toolbar telemetry pills, 1-click dock collapse/restore, keyboard submission flows, and a compact navigation menu.

---

## What's New in v2.0.0

- **Unified 5-Tab Dock Rail:** Switch instantaneously between Team Builder, Evolution & Moves, Auto-Catch Log, Safety & Limits, and Ads Inspector from the top rail of any docked 1/4 panel.
- **Dedicated Safety & Anti-Ban Panel:** All 6 safety configuration cards (Session Auto-Stop with instant 24h disable toggle, `1 - 1440 mins` Run range & optional `1 - 1440 mins` Auto-resume cooldown across both Map Hunting and Battle `Auto + Loop` in `v2.0.5`, Movement Speed, Random Map Rotation, Forced Rest Breaks, Daily Safe Ceilings, Anti-Bot Emergency) now live inside a clean, scrollable 1/4 docked panel with a live 2x2 telemetry mirror and pinned footer.
- **Clickable Toolbar Telemetry Pills:** `AUTO-STOP`, `NEXT BREAK`, and `STEPS` pills toggle the Safety & Limits panel on click; `CATCHES / MB` toggles the Auto-Catch Log panel.
- **1-Click Dock Collapse:** Toolbar dock toggle button collapses or restores the last active side panel cleanly between 75/25 split view and 100% full game view.
- **Cleaner Panel Layouts:**
  - Compact 2-column `Candidate Pool` + `Maxed / Training` row inside Team Builder.
  - Pinned `Active Decision` card above the unified Box Explorer inside Evolution & Moves.
  - Streamlined navigation menu with 2-column quick dock launchers and an active preset chip (`#navPresetChip`).
- **Faster Keyboard Flows:** `Enter` submits Account Credentials, Proxy Configuration, and PvP Scout inputs; `Escape` clears non-empty Evolution search text before collapsing the panel.
- **Portable & Self-Healing Launcher:** `start_client.js` (wired to root and client `package.json` and `launch_desktop_client.bat`) strips `ELECTRON_RUN_AS_NODE`, resolves local or global Electron, validates all 11 client scripts, and auto-repairs corrupt files from verified cache.
- **Duplicates List GUI & Evolution Duplicate Firewall:** Dedicated `Dupes` tab in Evolution & Moves with canonical grouping (`KEEP` / `EXTRA`), `Locate` webview navigation, hidden `#DModal` / `poketoevolve` duplicate firewall, regional parity, Google Vignette bounce recovery, and 2,500-Pokemon box cap.
- **Unified Scan Box Hardening:** Full-box scan completeness guard with multi-page retries, CAPTCHA abort protection, 45s stall watchdog, non-blocking single-page `smartCheck`, immediate Play/Pause box-scan abort (`v2.0.2`), and unconditional full-app counter sync across Team Builder and all 5 Evolution tabs.
- **Per-Tier Elemental Types Filtering:** Independent 18-type filter grids for Legendaries & Special, Mega / G-Max / Starters, Pseudo-Legendaries, and Wild / Custom Species tiers.
- **Training Mode Trainee Lock & Event Partner Loop:** Right-side Lock toggle button on trainee cards, Training-only box Elemental Type picker (`#trainingLockBar`) with persistent locked chips (`#trainingLockedChipsRow`) supporting maxed Lv 100 partners, same-carry-species trainee retention, guaranteed locked-partner mandatory attack involvement (even when moves are ineffective / 0x) followed by trainee EXP and strict Slot 1 True Carry priority (`v2.0.4`, preventing maxed bench trainees from hijacking Carry sweeps or diluting EXP/coins), stale-target Play/Pause resume skip, decisive Stage 1 + Stage 2 fast-sweep Training battle handoffs (`v2.0.3` / `v2.0.4`), automatic Current Team loading on startup (`lastEquippedTeamIds` with `inTeam` fallback, `v2.0.1`), plus clean ANSI-stripped deduplicated logging.

---

## Core Modules

- **Team Builder (`team_engine.js`):** Counter-team optimization across 449 trainers (regional Gym Leagues, trainer tiers, Favorites, G-Max Challenge, Live PvP & Player Scout), Maxed and Training modes, Auto & Loop battle automation with forfeit confirmation stabilization, and CAPTCHA resume protection.
- **Evolution & Moves (`evolution_engine.js`, `evolution_ui.js`):** Box-wide evolution uniqueness tracking, Mega/G-Max detection, moveset analysis, and single-click Auto evolution cycles.
- **Auto-Catch & Smart Filters (`targets.js`, `game-preload.js`):** Presets, species tiers (Classic Legendary, Ultra Beast, Paradox, Pseudo-Legendary, Mega, G-Max, Starters), 10 sprite variants, 18 types, blacklist/whitelist, level filtering, duplicate avoidance, and Smart Ball routing.
- **Safety & Anti-Ban Engine (`app.js`):** Randomized session auto-stop, movement speed ranges, allowed-zone map rotation, forced rest breaks, daily step/catch ceilings, and continuous CAPTCHA alarm siren.
- **Ads Inspector & Updater (`app_updater.js`):** Cosmetic ad collapsing telemetry feed and in-app GitHub release update checker with progress modal.

---

## Quick Start

### Run from Source
```powershell
cd desktop-client
npm install
npm start
```

Or run `launch_desktop_client.bat` from the repository root on Windows.

### Keyboard Shortcuts
| Shortcut | Action |
| :--- | :--- |
| `Space` / `F2` | Start or Pause map hunting (ignored while typing) |
| `Ctrl` + `+` / `-` / `0` | Zoom in, zoom out, or reset zoom |
| `Enter` | Submit Account, Proxy, Wipe confirmation, or PvP Scout inputs |
| `Escape` | Clear Evolution search (when focused & non-empty), close modal, or collapse panel |

---

## Project Layout

```text
delugeRPG/
|-- databases/               # Reference move, trainer, and type chart databases
|-- desktop-client/          # Standalone Electron v2.0.3 desktop client
|   |-- main.js              # Main process, session hardening, IPC & updater hooks
|   |-- app.html             # Flat zero-glow v2.0.3 UI & unified 5-tab dock rail
|   |-- app.js               # Host controller, automation, safety & panel rail
|   |-- evolution_ui.js      # Evolution & Moves docked panel UI controller
|   |-- roaming_telemetry_ui.js # Roaming HUD telemetry bindings
|   |-- game-preload.js      # Isolated webview automation, scanner & ad hiding
|   |-- team_engine.js       # Counter-team & G-Max/Training optimizer
|   |-- evolution_engine.js  # Evolution & moveset recommendation engine
|   |-- ai_agent_bridge.js   # Live tactical combat bridge
|   |-- app_updater.js       # GitHub Release updater
|   |-- targets.js           # Species tier & variant definitions
|   |-- maps_catalog.js      # Official DelugeRPG map zones catalog
|   |-- config.json          # Local persistent settings
|   |-- start_client.js      # Self-healing launcher & 11-script integrity guard
|   |-- package.json         # Version 2.0.5 & electron-builder config
|   \-- test_*.js            # Automated verification suites
|-- docs/                    # Audits, release notes & reference assets
|-- tests/                   # Additional unit & integration tests
|-- package.json             # Root npm start/test wrapper
|-- pokefinder.user.js       # Standalone Tampermonkey userscript
\-- launch_desktop_client.bat # Portable Windows launcher
```

---

## Verification Suites

```powershell
cd desktop-client
node test_duplicate_and_catch.js
node test_deep_verification.js
```

All code, markup, JSON databases, and docs adhere to strict 7-bit clean ASCII encoding.

---

## License

Released under the [MIT License](LICENSE).
