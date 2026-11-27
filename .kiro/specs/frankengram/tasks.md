# Implementation Plan: FRANKENGRAM — The Monster Telegraph

## Overview

Implement the FRANKENGRAM single-page web application in three layers: the pure UMD `core.js` module (Morse encoder, Baudot ITA2 encoder, Signal Planner), the browser-side `app.js` glue (Transmitter, Canvas renderer, Hand Key, Speech Synthesis), and the static shell (`index.html`, `style.css`). The `test.mjs` suite exercises every core function in Node.js with no dependencies.

## Tasks

- [x] 1. Create UMD core module skeleton and Morse encoder
  - [x] 1.1 Implement UMD wrapper and Morse encoding/decoding
    - Create `core.js` with the UMD wrapper pattern so it exports `window.FrankenCore` in the browser and `module.exports` in Node.js
    - Add `MORSE_TABLE` (character → pattern) and `REVERSE_MORSE` (pattern → character) covering A–Z, 0–9, and common punctuation per ITU international Morse
    - Implement `textToMorse(text)`: uppercase input, split on spaces, map characters through `MORSE_TABLE`, join letters with `" "`, join words with `" / "`, return `""` for empty input
    - Implement `morseToText(morse)`: split on `" / "`, then `" "`, map patterns through `REVERSE_MORSE`, return `""` for empty input
    - Ensure neither function references any browser global
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

  - [x] 1.2 Write property test for Morse round-trip (Property 1)
    - **Property 1: Morse round-trip** — `morseToText(textToMorse(s)) === s.toUpperCase()` for any string of supported characters
    - **Validates: Requirements 2.2, 2.3**

  - [x] 1.3 Write property test for whitespace-only Morse input (Property 2)
    - **Property 2: Whitespace-only Morse produces empty output** — `textToMorse(s)` returns `""` or decodes to `""` for any all-whitespace string
    - **Validates: Requirements 2.4, 2.5**

- [x] 2. Implement Baudot ITA2 encoder/decoder
  - [x] 2.1 Implement ITA2 tables and encoding/decoding functions
    - Add `ITA2_LTRS[0..31]` and `ITA2_FIGS[0..31]` arrays matching the full ITA2 codepoint table in the design (NULL=0x00, SPACE=0x04, FIGS=0x1B, LTRS=0x1F)
    - Build `LTRS_TO_CODE` and `FIGS_TO_CODE` inverse lookup maps from the same arrays
    - Implement `textToBaudotCodes(text)`: iterate characters, track current shift plane, emit LTRS/FIGS shift codes on plane transitions, emit SPACE (0x04) for `' '`, skip unsupported characters, return `[]` for empty input
    - Implement `textToBaudotTape(text)`: call `textToBaudotCodes`, map each integer `n` to `n.toString(2).padStart(5, '0')`; return `[]` for empty input
    - Implement `baudotToText(codes)`: iterate codepoints, switch plane on LTRS/FIGS control codes, skip NULL/CR/LF/BELL/STOP, reconstruct string from active plane
    - _Requirements: 1.2, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

  - [x] 2.2 Write property test for Baudot round-trip (Property 3)
    - **Property 3: Baudot round-trip** — `baudotToText(textToBaudotCodes(s)) === s` for any string of ITA2-representable characters
    - **Validates: Requirements 3.1, 3.2, 3.3**

  - [x] 2.3 Write property test for tape group format (Property 4)
    - **Property 4: Tape groups are valid 5-bit strings** — every element of `textToBaudotTape(s)` matches `/^[01]{5}$/` for any input string
    - **Validates: Requirements 3.4**

- [x] 3. Implement Signal Planner and planDurationMs
  - [x] 3.1 Implement signalPlan and planDurationMs
    - Implement `signalPlan(morseString, msPerUnit)`: split on `" / "` for words, `" "` for letters, iterate characters; `'.'` → 1 unit on + intra-char gap unless last; `'-'` → 3 units on + intra-char gap unless last; inter-letter gap (3 units off) after each non-last letter; inter-word gap (7 units off) after each non-last word; return `[]` for empty string
    - Implement `planDurationMs(plan)`: `plan.reduce((sum, s) => sum + s.durationMs, 0)`
    - Verify SOS at 100 ms/unit produces exactly 2700 ms (trace in design table)
    - _Requirements: 1.2, 4.1, 4.2, 4.3, 4.4, 4.5_

  - [x] 3.2 Write property test for plan duration equals sum (Property 5)
    - **Property 5: Signal plan duration equals sum of event durations** — `planDurationMs(signalPlan(s, u))` equals `plan.reduce((a,e) => a+e.durationMs, 0)` for any Morse string and positive `u`
    - **Validates: Requirements 4.4**

  - [x] 3.3 Write property test for duration linear scaling (Property 6)
    - **Property 6: Duration scales linearly with msPerUnit** — `planDurationMs(signalPlan(s,u1)) / planDurationMs(signalPlan(s,u2)) === u1/u2` (tolerance 1e-9) for any non-empty Morse string and positive `u1`, `u2`
    - **Validates: Requirements 4.1, 4.2**

  - [x] 3.4 Write property test for valid event types (Property 7)
    - **Property 7: Signal plan contains only valid event types** — every event has `type` ∈ `{'on','off'}`, `durationMs > 0`, and `durationMs % msPerUnit === 0` for any Morse string and positive integer `u`
    - **Validates: Requirements 4.1, 4.2**

- [x] 4. Checkpoint — Verify core logic
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Write test suite (test.mjs)
  - [x] 5.1 Create `test.mjs` at workspace root with the custom runner
    - Implement test runner that iterates `{name, fn}` array, prints `PASS <name>` or `FAIL <name>: <error>`, exits with code 0/1 using only `node:assert`
    - Import `core.js` via `require` (dynamic `createRequire` from `node:module`)
    - _Requirements: 12.1, 12.2, 12.3_

  - [x] 5.2 Add all required assertion tests
    - Morse round-trip `"HELLO WORLD"` → specific expected string per Req 2.6, then `morseToText` back
    - Morse round-trip `"KIRO 2026"` using `morseToText(textToMorse(input)) === input`
    - Baudot round-trip `"SOS 123 SOS"` and `"A1B2"`
    - All tape groups for `"SOS 123 SOS"` match `/^[01]{5}$/`
    - `planDurationMs(signalPlan("... --- ...", 100)) === 2700`
    - `textToMorse("") === ""` and `morseToText("") === ""`
    - `textToBaudotCodes("")` deep-equals `[]` and `textToBaudotTape("")` deep-equals `[]`
    - Lowercase normalisation: `textToMorse("sos") === textToMorse("SOS")`
    - _Requirements: 12.4, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10, 12.11_

- [x] 6. Checkpoint — Run test suite
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Create static HTML shell and CSS theme
  - Create `index.html` with: message `<input>`, Morse display `<pre>`, Paper Tape Panel `<div>`, `<canvas>` waveform, speed `<input type="range">`, TRANSMIT/STOP buttons, SPEAK button, Lamp `<div>`, Key button, key output `<div>`, and all required `<script>` and `<link>` tags
  - Create `style.css` with near-black background (`#111`), acid-green (`#39ff14`) and amber (`#ffb300`) accents, monospace typeface for all text, Paper Tape Panel blocks, Lamp glow effect (amber/green `box-shadow`/`text-shadow`), and CSS flickering lightning animations
  - Set default input value to `"IT IS ALIVE"`
  - _Requirements: 5.1, 5.2, 5.3, 6.3, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

- [x] 8. Implement app.js — live encoding display and canvas waveform
  - Create `app.js`; wire `input` event on message field to call `textToMorse` and update Morse display, and to call `textToBaudotTape` and update Paper Tape Panel, both within one event-loop tick
  - Implement `renderWaveform(canvas, plan, totalDurationMs)`: clear canvas, draw flat baseline for empty plan, map each event's `durationMs` to x-width proportional to `totalDurationMs`, raised line (20% from top) for `'on'`, lowered line (80% from top) for `'off'`, vertical transition lines, stroke in acid-green
  - Call `renderWaveform` on each input event using `signalPlan` at current speed slider value
  - Wire speed slider `input` event to also re-render canvas
  - Trigger the `input` event (or equivalent) on page load so default text is encoded and rendered
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 7.1, 7.2, 7.3, 8.6, 8.7_

- [x] 9. Implement Transmitter (lamp, sounder, TRANSMIT/STOP)
  - Lazily create `AudioContext` and `OscillatorNode` (620 Hz, sine) connected through a `GainNode` on first user gesture to comply with autoplay policy
  - Implement `transmit(plan, onEvent, onComplete)`: chain `setTimeout` calls through the plan, call `onEvent` at each step, call `onComplete` after the last event; store a `cancelToken`
  - Implement `stop()`: set `cancelToken.cancelled = true`, immediately call `onEvent({type:'off'})`, restore UI
  - Wire TRANSMIT button: generate plan from current message and speed, call `transmit`, show STOP button
  - Wire STOP button: call `stop()`; on `onComplete`: hide STOP, restore TRANSMIT button
  - `onEvent`: for `'on'` set lamp class active + gain to 1.0; for `'off'` remove lamp class + gain to 0
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [x] 10. Implement Hand Telegraph Key
  - Wire `mousedown`/`mouseup` and `keydown`/`keyup` (SPACE, prevent scroll) on the Key button
  - `onKeyDown`: clear `letterTimer` and `wordTimer`, record `keyDownAt = Date.now()`, set lamp + sounder on
  - `onKeyUp`: compute `duration`; append `'.'` if `duration < 2.5 * msPerUnit`, else `'-'`; set sounder/lamp off; set `letterTimer` (3 × msPerUnit) to flush `accumulated` through `morseToText` and append to output; set `wordTimer` (7 × msPerUnit) to append `' '`
  - Display decoded output in the key output field
  - Ensure key remains operable during TRANSMIT playback per Req 9.6
  - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

- [x] 11. Implement Speech Synthesis wrapper and SPEAK button
  - On page load, check `window.speechSynthesis`; if absent, hide SPEAK button without throwing
  - Implement `speak(text)`: guard on `window.speechSynthesis`, call `cancel()`, create `SpeechSynthesisUtterance` with `pitch = 0.7` and `rate = 0.8`, call `speak(utterance)`
  - Wire SPEAK button click to `speak` with current message field value
  - _Requirements: 10.1, 10.2, 10.3, 10.4_

- [x] 12. Add README.md and LICENSE
  - Create `README.md` explaining the three stitched technologies (Morse 1844, Baudot ITA2 1870s, modern browser APIs), why they don't belong together, and how to run the app (open `index.html` or serve the folder)
  - Include the honest note that the app was built with Kiro using this specification
  - Create `LICENSE` containing the MIT License text with the current year and author `"FRANKENGRAM Contributors"`
  - _Requirements: 13.1, 13.2, 13.3_

- [x] 13. Final checkpoint — Full integration check
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP; all property tests use **fast-check** as recommended in the design
- Each task references specific requirements for traceability
- `core.js` must remain free of browser globals so `node test.mjs` works without any polyfills
- The `AudioContext` must be created lazily (inside a user-gesture handler) to satisfy browser autoplay policies
- Chained `setTimeout` (not `setInterval`) is the correct pattern for the Transmitter so individual events can be cancelled cleanly
- Property tests use the tag format: `// Feature: frankengram, Property N: <property_text>`

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "3.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "3.4"] },
    { "id": 4, "tasks": ["4"] },
    { "id": 5, "tasks": ["5.1"] },
    { "id": 6, "tasks": ["5.2"] },
    { "id": 7, "tasks": ["6"] },
    { "id": 8, "tasks": ["7"] },
    { "id": 9, "tasks": ["8", "9", "10", "11"] },
    { "id": 10, "tasks": ["12"] },
    { "id": 11, "tasks": ["13"] }
  ]
}
```
