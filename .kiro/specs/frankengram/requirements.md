# Requirements Document

## Introduction

FRANKENGRAM is a single-page web application styled as a Frankenstein laboratory that "stitches together" three incompatible telegraph technologies across nearly two centuries: Morse code (1844), Baudot ITA2 teleprinter code (1870s), and modern browser APIs (Web Audio, Speech Synthesis, Canvas). The user types a message and the app encodes it in both Morse and Baudot ITA2, displays paper-tape styled output panels, plays the Morse signal through a lamp and audio sounder, renders a Canvas waveform, enables live hand-keying via a telegraph key button, and lets the monster "speak" the message through the Speech Synthesis API. All logic lives in a UMD `core.js` module testable with plain Node.js.

## Glossary

- **App**: The FRANKENGRAM single-page web application running in a modern browser.
- **Core**: The `core.js` UMD module exposing `FrankenCore` in the browser and `module.exports` in Node.js.
- **Morse_Encoder**: The subsystem within Core responsible for text-to-Morse and Morse-to-text conversion.
- **Baudot_Encoder**: The subsystem within Core responsible for text-to-ITA2 and ITA2-to-text conversion including LTRS/FIGS shift planes.
- **Signal_Planner**: The subsystem within Core that converts a Morse string into a timed signal plan using PARIS timing.
- **Transmitter**: The browser-side subsystem that executes a signal plan through the lamp and audio sounder.
- **Key**: The hand-operated telegraph key implemented as a hold button (or SPACE key) that accepts manual Morse input and decodes it in real time.
- **Sounder**: The Web Audio API oscillator producing a 620 Hz sine tone during signal-on events.
- **Lamp**: The visual indicator element that illuminates during signal-on events.
- **Canvas**: The HTML `<canvas>` element that renders the signal waveform of the current message.
- **Speech_Synth**: The Web Speech API SpeechSynthesis subsystem that vocalises the message.
- **ITA2**: International Telegraph Alphabet No. 2 (Baudot code), the 5-bit character encoding with LTRS and FIGS shift planes.
- **LTRS**: The ITA2 letters-shift control code, codepoint 0x1F, switching the decoder to the letters plane.
- **FIGS**: The ITA2 figures-shift control code, codepoint 0x1B, switching the decoder to the figures plane.
- **SPACE**: The ITA2 space code, codepoint 0x04.
- **Unit**: The fundamental timing quantum in PARIS Morse timing; a dit is 1 unit, a dah is 3 units, the intra-character gap is 1 unit, the inter-letter gap is 3 units, the inter-word gap is 7 units.
- **Signal_Plan**: An array of `{type, durationMs}` objects produced by Signal_Planner describing the full on/off timing of a Morse transmission.
- **Paper_Tape_Panel**: A UI panel styled to resemble punched paper tape, displaying 5-bit Baudot groups.
- **Tape_Group**: A 5-character binary string matching `/^[01]{5}$/` representing one ITA2 codepoint.

---

## Requirements

### Requirement 1: Core Module Architecture

**User Story:** As a developer, I want Core to run in both the browser and Node.js without a build step, so that I can unit-test all pure logic with plain `node test.mjs`.

#### Acceptance Criteria

1. THE Core SHALL be authored as a single UMD file at `core.js` that exports its public API as `window.FrankenCore` when loaded in a browser `<script>` tag and as `module.exports` when loaded via Node.js `require`.
2. THE Core SHALL expose the following public functions: `textToMorse`, `morseToText`, `textToBaudotCodes`, `textToBaudotTape`, `baudotToText`, `signalPlan`, and `planDurationMs`.
3. THE Core SHALL contain no browser-only globals (such as `window`, `document`, or `AudioContext`) in any exported function, so that all exported functions execute successfully in a Node.js environment without errors.

---

### Requirement 2: Morse Encoding and Decoding

**User Story:** As a user, I want my typed message encoded into Morse code and decoded back, so that I can verify the encoding is correct and round-trippable.

#### Acceptance Criteria

1. WHEN `textToMorse` is called with an uppercase ASCII string, THE Morse_Encoder SHALL return a string of dots, dashes, spaces between letters, and slash-delimited word boundaries (e.g., `"SOS"` → `"... --- ..."`).
2. WHEN `morseToText` is called with a valid Morse string produced by `textToMorse`, THE Morse_Encoder SHALL return the original uppercase text such that `morseToText(textToMorse(input)) === input` for all inputs in the supported character set.
3. WHEN `textToMorse` is called with a lowercase string, THE Morse_Encoder SHALL normalise the input to uppercase before encoding.
4. WHEN `textToMorse` is called with an empty string, THE Morse_Encoder SHALL return an empty string.
5. WHEN `morseToText` is called with an empty string, THE Morse_Encoder SHALL return an empty string.
6. WHEN `textToMorse` is called with the string `"HELLO WORLD"`, THE Morse_Encoder SHALL return `".... . .-.. .-.. --- / .-- --- .-. .-.. -."`.
7. WHEN `textToMorse` is called with the string `"KIRO 2026"`, THE Morse_Encoder SHALL return a Morse string that `morseToText` decodes back to `"KIRO 2026"`.

---

### Requirement 3: Baudot ITA2 Encoding and Decoding

**User Story:** As a user, I want my message encoded into Baudot ITA2 paper-tape format with correct shift codes, so that the app faithfully represents 1870s teleprinter technology.

#### Acceptance Criteria

1. WHEN `textToBaudotCodes` is called with a string, THE Baudot_Encoder SHALL return an array of integer codepoints representing the ITA2 encoding, inserting LTRS (0x1F) shift codes before sequences of letters and FIGS (0x1B) shift codes before sequences of digits and symbols, with SPACE (0x04) for each space character.
2. WHEN `baudotToText` is called with the array produced by `textToBaudotCodes`, THE Baudot_Encoder SHALL return the original text such that `baudotToText(textToBaudotCodes(input)) === input` for the string `"SOS 123 SOS"`.
3. WHEN `baudotToText` is called with the array produced by `textToBaudotCodes`, THE Baudot_Encoder SHALL return the original text such that `baudotToText(textToBaudotCodes(input)) === input` for the string `"A1B2"`.
4. WHEN `textToBaudotTape` is called with a string, THE Baudot_Encoder SHALL return an array of Tape_Group strings, each matching the regular expression `/^[01]{5}$/`, with one entry per codepoint in the ITA2 encoding including shift codes.
5. WHEN `textToBaudotCodes` is called with an empty string, THE Baudot_Encoder SHALL return an empty array.
6. WHEN `textToBaudotTape` is called with an empty string, THE Baudot_Encoder SHALL return an empty array.
7. THE Baudot_Encoder SHALL map characters exclusively to their ITA2-defined codepoints; the letters plane SHALL cover A–Z and common punctuation defined in ITA2, and the figures plane SHALL cover 0–9 and their associated symbols.
8. WHERE a character is not representable in ITA2, THE Baudot_Encoder SHALL omit that character from the output without throwing an error.

---

### Requirement 4: Signal Planning (PARIS Timing)

**User Story:** As a developer, I want a deterministic signal plan from a Morse string, so that the Transmitter and Canvas can faithfully render the timing of each dit, dah, and gap.

#### Acceptance Criteria

1. WHEN `signalPlan` is called with a Morse string and a milliseconds-per-unit value, THE Signal_Planner SHALL return an array of `{type, durationMs}` objects where `type` is one of `"on"` or `"off"`.
2. THE Signal_Planner SHALL apply PARIS timing: a dit is 1 unit on, a dah is 3 units on, the intra-character gap between symbols is 1 unit off, the inter-letter gap between letters is 3 units off, and the inter-word gap between words is 7 units off.
3. WHEN `signalPlan` is called with the Morse string `"... --- ..."` (SOS) and a unit of 100 ms, THE Signal_Planner SHALL return a plan whose total duration equals exactly 2700 ms.
4. WHEN `planDurationMs` is called with a signal plan array, THE Signal_Planner SHALL return the sum of all `durationMs` values in the array.
5. WHEN `signalPlan` is called with an empty string, THE Signal_Planner SHALL return an empty array.

---

### Requirement 5: Static Delivery and Zero Dependencies

**User Story:** As a user, I want to run the app by simply opening a static file or serving the folder, so that there is no build step or internet connection required.

#### Acceptance Criteria

1. THE App SHALL consist solely of static files (`index.html`, `core.js`, `app.js`, `style.css`) with no npm dependencies, no bundler configuration, and no server-side runtime requirement.
2. THE App SHALL function fully offline after the files are downloaded, with no external CDN, font, or asset requests.
3. WHEN a browser opens `index.html` directly from the filesystem or from a local static server, THE App SHALL load and display the UI without errors in the browser console.

---

### Requirement 6: Live Encoding Display

**User Story:** As a user, I want both the Morse and Baudot encodings to update as I type, so that I can see the encodings for any message in real time.

#### Acceptance Criteria

1. WHEN the user types in the message input field, THE App SHALL update the Morse encoding display within one event-loop tick.
2. WHEN the user types in the message input field, THE App SHALL update the Baudot Paper_Tape_Panel display within one event-loop tick.
3. WHEN the message input field contains the default text `"IT IS ALIVE"`, THE App SHALL display the correct Morse and Baudot encodings for that string on page load.
4. WHEN the user clears the message input field, THE App SHALL display empty encoding panels without errors.

---

### Requirement 7: Canvas Waveform Display

**User Story:** As a user, I want to see a signal waveform of the current message on a canvas, so that I can visually understand the Morse timing.

#### Acceptance Criteria

1. WHEN the message input field is updated, THE Canvas SHALL re-render a waveform representing the signal plan at the current speed setting.
2. THE Canvas SHALL draw signal-on segments as a raised line and signal-off segments as a lowered line, proportional to their durations.
3. WHEN the message input field is empty, THE Canvas SHALL render a flat baseline without errors.

---

### Requirement 8: Transmission Playback

**User Story:** As a user, I want to press TRANSMIT and have the lamp and sounder play the Morse message in rhythm, so that the app feels like a working telegraph.

#### Acceptance Criteria

1. WHEN the user activates the TRANSMIT button, THE Transmitter SHALL execute the signal plan for the current message sequentially from start to finish.
2. WHILE a transmission is in progress, THE Lamp SHALL be illuminated during every signal-on event and dark during every signal-off event.
3. WHILE a transmission is in progress, THE Sounder SHALL produce a 620 Hz sine tone during every signal-on event and be silent during every signal-off event.
4. WHILE a transmission is in progress, THE App SHALL display a STOP button that, when activated, cancels the transmission immediately and extinguishes the Lamp and Sounder.
5. WHEN the transmission completes naturally, THE App SHALL hide the STOP button and restore the TRANSMIT button.
6. THE App SHALL expose a speed slider that sets the milliseconds-per-unit value used by Signal_Planner for the next transmission.
7. WHEN the user moves the speed slider, THE Canvas SHALL re-render the waveform using the updated milliseconds-per-unit value.

---

### Requirement 9: Hand Telegraph Key

**User Story:** As a user, I want to operate a hand telegraph key (hold button or SPACE) and have the app decode my Morse keying in real time, so that I can experience manual telegraphy.

#### Acceptance Criteria

1. WHEN the user holds the Key button or holds the SPACE key, THE Key SHALL record a signal-on interval starting from the press moment.
2. WHEN the user releases the Key button or releases the SPACE key, THE Key SHALL record the signal-on interval as a dit if its duration is less than 2.5 units at the current speed, or as a dah otherwise.
3. WHEN the user pauses after releasing the Key for a duration equal to or greater than the inter-letter gap (3 units at current speed), THE Key SHALL treat the accumulated symbols as a completed letter and append the decoded letter to the key output display.
4. WHEN the user pauses after releasing the Key for a duration equal to or greater than the inter-word gap (7 units at current speed), THE Key SHALL append a space to the key output display.
5. THE Key SHALL display the accumulated decoded text in a dedicated output field on the page.
6. WHILE a transmission is in progress via the TRANSMIT button, THE Key SHALL remain operable and the Sounder and Lamp SHALL respond to key presses independently of the ongoing transmission.

---

### Requirement 10: Monster Voice (Speech Synthesis)

**User Story:** As a user, I want a button that makes the monster speak the current message, so that the app has a theatrical Frankenstein character.

#### Acceptance Criteria

1. WHEN the user activates the SPEAK button, THE Speech_Synth SHALL speak the current message text using the browser's SpeechSynthesis API.
2. THE Speech_Synth SHALL use a pitch value below the browser default (target: 0.7) and a rate value below the browser default (target: 0.8) to produce a low, slow "monster voice" effect.
3. IF SpeechSynthesis is not available in the browser, THEN THE App SHALL hide the SPEAK button without throwing an error.
4. WHEN the SPEAK button is activated while speech is already in progress, THE Speech_Synth SHALL cancel the current speech and begin speaking the current message from the start.

---

### Requirement 11: Frankenstein Laboratory UI Theme

**User Story:** As a user, I want the app to look like a Frankenstein laboratory, so that the Kiroween 2026 theme is visually present.

#### Acceptance Criteria

1. THE App SHALL use a near-black background colour (no lighter than `#111`).
2. THE App SHALL use acid green (approximately `#39ff14`) and amber (approximately `#ffb300`) as the primary text and accent colours.
3. THE App SHALL use a monospace typeface for all displayed text.
4. THE Paper_Tape_Panel SHALL be styled to resemble punched paper tape, displaying Baudot Tape_Groups in visually distinct blocks.
5. THE App SHALL include flickering lightning accent animations in the UI using CSS or JS.
6. THE Lamp SHALL be visually prominent and use a bright amber or green glow effect when illuminated.

---

### Requirement 12: Tests

**User Story:** As a developer, I want a `test.mjs` file I can run with `node test.mjs` and no dependencies, so that I can verify all core logic is correct.

#### Acceptance Criteria

1. THE test suite SHALL be a single file `test.mjs` at the workspace root that imports Core and runs all assertions using only Node.js built-in `assert`.
2. WHEN `node test.mjs` is executed, THE test suite SHALL print a `PASS` line for each passing test and exit with code 0 if all tests pass.
3. WHEN any assertion fails, THE test suite SHALL print a `FAIL` line with the test name and the error, then exit with code 1.
4. THE test suite SHALL include a Morse round-trip test for the string `"HELLO WORLD"`.
5. THE test suite SHALL include a Morse round-trip test for the string `"KIRO 2026"`.
6. THE test suite SHALL include a Baudot round-trip test for the string `"SOS 123 SOS"`.
7. THE test suite SHALL include a Baudot round-trip test for the string `"A1B2"`.
8. THE test suite SHALL verify that every Tape_Group in `textToBaudotTape("SOS 123 SOS")` matches `/^[01]{5}$/`.
9. THE test suite SHALL verify that `planDurationMs(signalPlan("... --- ...", 100))` equals exactly `2700`.
10. THE test suite SHALL verify that `textToMorse("")` returns `""` and `morseToText("")` returns `""`.
11. THE test suite SHALL verify that `textToBaudotCodes("")` returns an empty array and `textToBaudotTape("")` returns an empty array.

---

### Requirement 13: Documentation and Licensing

**User Story:** As a visitor, I want a README explaining the concept and a LICENSE file, so that I understand what was built and how I may use it.

#### Acceptance Criteria

1. THE App SHALL include a `README.md` at the workspace root explaining which three technologies were stitched together (Morse 1844, Baudot ITA2 1870s, modern browser APIs), why they "don't belong together", and how to run the app.
2. THE README SHALL include an honest note stating that the app was built with Kiro using this specification.
3. THE App SHALL include a `LICENSE` file at the workspace root containing the MIT License text with the current year and the author listed as "FRANKENGRAM Contributors".
