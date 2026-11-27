# FRANKENGRAM Project Rules

## 1. Vanilla JavaScript only
No npm dependencies, no frameworks, no bundlers, no build step. The project ships as plain `.html`, `.css`, and `.js` files that open directly in a browser. `fast-check` is the sole exception and is used only in `pbt.mjs` for property-based testing in Node — it must never be imported from browser-side code.

## 2. Pure logic belongs in core.js
All encoding/decoding and timing logic (Morse, Baudot ITA2, signal planner) lives in `core.js` as a UMD module. Functions must be side-effect free and have no dependency on browser globals. The test suite runs with `node test.mjs` and the property tests run with `node pbt.mjs` — both must pass at all times.

## 3. Frankenstein laboratory theme
- Background: near-black (`#0a0a0a` or `#111`)
- Primary text: acid green (`#39ff14`)
- Accent / signal lamp: amber (`#ffb300`)
- Font: monospace (`'Courier New'`, Courier, monospace)
- Animations: flickering lightning effects on title elements; amber pulse on the lamp when active
- Aesthetic: Victorian laboratory control panel — punched tape, oscilloscope waveform, telegraph sounder

## 4. 100% offline
The app must work with no network connection. No CDN links, no remote fonts, no external API calls. All assets are local files in the project directory.

## 5. Never add .kiro to .gitignore
The `.kiro` folder (specs, steering, hooks) is part of the project and must be committed to version control. Do not add `.kiro` or any path inside it to `.gitignore`.
