# Design Document

## Overview

FRANKENGRAM is a single-page web application styled as a Frankenstein laboratory that "stitches together" three incompatible telegraph technologies across nearly two centuries: Morse code (1844), Baudot ITA2 teleprinter code (1870s), and modern browser APIs (Web Audio, Speech Synthesis, Canvas). The core logic is isolated in a single UMD JavaScript module (`core.js`) so that all pure functions can be tested in Node.js without a browser.

The application is fully static — no bundler, no npm, no server runtime. Opening `index.html` in a browser is all that is required.

---

## Architecture

FRANKENGRAM is split into two distinct layers: **Core** (pure, environment-agnostic logic) and **App** (browser-only UI glue). This separation is the key architectural decision, motivated by Requirement 1.3 (no browser globals in exported functions) and Requirement 12 (Node.js-runnable test suite).

```mermaid
graph TD
    subgraph Browser
        A[index.html] --> B[app.js]
        B --> C[core.js / FrankenCore]
        B --> D[Web Audio API]
        B --> E[Speech Synthesis API]
        B --> F[Canvas 2D API]
    end
    subgraph Node.js
        G[test.mjs] --> H[core.js / module.exports]
    end
```

**Core** (`core.js`) exposes:
- `textToMorse` / `morseToText` — Morse encoding/decoding
- `textToBaudotCodes` / `textToBaudotTape` / `baudotToText` — ITA2 encoding/decoding
- `signalPlan` / `planDurationMs` — PARIS timing engine

**App** (`app.js`) handles:
- DOM event wiring (input, button clicks, key events)
- Transmitter (scheduler that drives lamp + sounder)
- Canvas waveform renderer
- Hand-key decoder
- Speech synthesis wrapper

**UMD wrapper pattern** (applied to `core.js`):

```js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();         // Node.js
  } else {
    root.FrankenCore = factory();       // Browser
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // ... pure functions ...
  return { textToMorse, morseToText, textToBaudotCodes, textToBaudotTape,
           baudotToText, signalPlan, planDurationMs };
}));
```

---

## Components and Interfaces

### 1. Morse Encoder (`core.js`)

Maintains two lookup tables: `MORSE_TABLE` (character → Morse pattern) and `REVERSE_MORSE` (Morse pattern → character). Both are derived from the ITU international Morse alphabet covering A–Z, 0–9, and common punctuation.

```
textToMorse(text: string) → string
  - Uppercases input
  - Splits on spaces to get words
  - Maps each character through MORSE_TABLE, joining symbols with " " (space)
  - Joins words with " / "
  - Returns "" for empty input

morseToText(morse: string) → string
  - Splits on " / " to get words
  - Splits each word on " " to get patterns
  - Maps each pattern through REVERSE_MORSE
  - Returns "" for empty input
```

### 2. Baudot ITA2 Encoder (`core.js`)

Maintains two 32-entry arrays mirroring the ITA2 standard table:
- `ITA2_LTRS[0..31]` — letters plane (index = 5-bit codepoint)
- `ITA2_FIGS[0..31]` — figures plane

Control codepoints:
| Name  | Hex  | Dec | Purpose                       |
|-------|------|-----|-------------------------------|
| NULL  | 0x00 | 0   | Null / blank                  |
| SPACE | 0x04 | 4   | Space character               |
| FIGS  | 0x1B | 27  | Switch to figures plane       |
| LTRS  | 0x1F | 31  | Switch to letters plane       |

Full ITA2 codepoint table (LSB-first bit order, as per ITU S.1):

| Bits  | LTRS | FIGS | Hex |
|-------|------|------|-----|
| 00000 | —    | —    | 00  |
| 00001 | E    | 3    | 01  |
| 00010 | LF   | LF   | 02  |
| 00011 | A    | -    | 03  |
| 00100 | SP   | SP   | 04  |
| 00101 | S    | BELL | 05  |
| 00110 | I    | 8    | 06  |
| 00111 | U    | 7    | 07  |
| 01000 | CR   | CR   | 08  |
| 01001 | D    | $    | 09  |
| 01010 | R    | 4    | 0A  |
| 01011 | J    | '    | 0B  |
| 01100 | N    | ,    | 0C  |
| 01101 | F    | !    | 0D  |
| 01110 | C    | :    | 0E  |
| 01111 | K    | (    | 0F  |
| 10000 | T    | 5    | 10  |
| 10001 | Z    | "    | 11  |
| 10010 | L    | )    | 12  |
| 10011 | W    | 2    | 13  |
| 10100 | H    | STOP | 14  |
| 10101 | Y    | 6    | 15  |
| 10110 | P    | 0    | 16  |
| 10111 | Q    | 1    | 17  |
| 11000 | O    | 9    | 18  |
| 11001 | B    | ?    | 19  |
| 11010 | G    | &    | 1A  |
| 11011 | FIGS | FIGS | 1B  |
| 11100 | M    | .    | 1C  |
| 11101 | X    | /    | 1D  |
| 11110 | V    | ;    | 1E  |
| 11111 | LTRS | LTRS | 1F  |

Inverse lookup maps are built from the same arrays:
- `LTRS_TO_CODE`: `{ 'A': 0x03, 'E': 0x01, ... }`
- `FIGS_TO_CODE`: `{ '3': 0x01, '-': 0x03, ... }`

```
textToBaudotCodes(text: string) → number[]
  - Returns [] for empty string
  - Iterates characters, tracking current shift plane
  - Emits LTRS (0x1F) shift code when transitioning from FIGS to LTRS context
  - Emits FIGS (0x1B) shift code when transitioning from LTRS to FIGS context
  - Emits SPACE (0x04) for ' '
  - Skips characters not representable in ITA2 (no error thrown)

textToBaudotTape(text: string) → string[]
  - Calls textToBaudotCodes, maps each integer n to n.toString(2).padStart(5,'0')

baudotToText(codes: number[]) → string
  - Iterates codepoints, maintaining current plane state
  - Switches plane on LTRS or FIGS control codes
  - Looks up each other codepoint in the active plane array
  - Skips control characters (NULL, CR, LF, BELL, STOP)
  - Returns reconstructed string
```

### 3. Signal Planner (`core.js`)

Converts a Morse string into a timed `Signal_Plan` using PARIS timing.

```
Unit multipliers (relative to 1 unit):
  dit            : 1 unit on
  dah            : 3 units on
  intra-char gap : 1 unit off
  inter-letter gap: 3 units off
  inter-word gap : 7 units off
```

```
signalPlan(morseString: string, msPerUnit: number) → Array<{type: 'on'|'off', durationMs: number}>
  - Returns [] for empty string
  - Splits on " / " to get words
  - Within each word, splits on " " to get letter patterns
  - Within each letter, iterates characters:
      '.' → push {type:'on', durationMs: 1*msPerUnit}; push intra-char gap unless last symbol
      '-' → push {type:'on', durationMs: 3*msPerUnit}; push intra-char gap unless last symbol
  - After each letter (not last in word): push inter-letter gap {type:'off', durationMs: 3*msPerUnit}
  - After each word (not last): push inter-word gap {type:'off', durationMs: 7*msPerUnit}

planDurationMs(plan: Array<{durationMs: number}>) → number
  - Returns plan.reduce((sum, s) => sum + s.durationMs, 0)
```

**Verification of SOS at 100 ms/unit** (Requirement 4.3):

| Segment              | Type | Units | ms   |
|----------------------|------|-------|------|
| S dit 1              | on   | 1     | 100  |
| intra gap            | off  | 1     | 100  |
| S dit 2              | on   | 1     | 100  |
| intra gap            | off  | 1     | 100  |
| S dit 3              | on   | 1     | 100  |
| inter-letter gap     | off  | 3     | 300  |
| O dah 1              | on   | 3     | 300  |
| intra gap            | off  | 1     | 100  |
| O dah 2              | on   | 3     | 300  |
| intra gap            | off  | 1     | 100  |
| O dah 3              | on   | 3     | 300  |
| inter-letter gap     | off  | 3     | 300  |
| S dit 1              | on   | 1     | 100  |
| intra gap            | off  | 1     | 100  |
| S dit 2              | on   | 1     | 100  |
| intra gap            | off  | 1     | 100  |
| S dit 3              | on   | 1     | 100  |
| **Total**            |      | **27**| **2700** |

### 4. Transmitter (`app.js`)

The Transmitter executes a Signal_Plan sequentially using `setTimeout` chaining (not `setInterval`). Using chained `setTimeout` calls gives precise per-event control and makes cancellation trivial.

```
State:
  transmitting: boolean
  cancelToken: { cancelled: boolean }

transmit(plan, onEvent, onComplete):
  - Sets transmitting = true
  - Creates a fresh cancelToken
  - Chains plan events via recursive setTimeout
  - onEvent({type, durationMs}) called at start of each event → lamp/sounder react
  - onComplete() called after last event → restores UI

stop():
  - Sets cancelToken.cancelled = true
  - Calls onEvent({type:'off'}) immediately to extinguish lamp/sounder
  - Sets transmitting = false
```

**Web Audio integration:**
- A single `AudioContext` is created lazily on first user gesture (browser autoplay policy).
- During signal-on: `OscillatorNode` at 620 Hz connected to `GainNode(1.0)`.
- During signal-off: `GainNode` gain set to 0 (oscillator keeps running to avoid click artefacts).

### 5. Canvas Waveform Renderer (`app.js`)

```
renderWaveform(canvas, plan, totalDurationMs):
  - Clears canvas
  - If plan is empty, draws flat baseline at mid-height
  - Iterates plan entries, mapping durationMs to x-width proportional to totalDurationMs
  - signal-on  → line at 20% height from top (raised)
  - signal-off → line at 80% height from top (lowered)
  - Draws vertical transition lines between segments
  - Stroke colour: acid-green (#39ff14)
```

### 6. Hand Telegraph Key (`app.js`)

```
State:
  keyDownAt: number | null   (timestamp of press start)
  accumulated: string        (symbols decoded so far for current letter)
  letterTimer: TimeoutId     (fires after inter-letter gap to flush letter)
  wordTimer: TimeoutId       (fires after inter-word gap to append space)
  output: string             (full decoded text)

onKeyDown():
  - Clears letterTimer and wordTimer
  - Records keyDownAt = Date.now()

onKeyUp():
  - duration = Date.now() - keyDownAt
  - symbol = duration < 2.5 * msPerUnit ? '.' : '-'
  - Appends symbol to accumulated
  - lamp/sounder ON briefly for tactile feedback (plays back the dit/dah)
  - Sets letterTimer: after 3*msPerUnit, flush accumulated as decoded letter
  - Sets wordTimer: after 7*msPerUnit, append ' ' to output
```

### 7. Speech Synthesis Wrapper (`app.js`)

```
speak(text):
  - Guard: if (!window.speechSynthesis) return (button already hidden)
  - Calls window.speechSynthesis.cancel() to interrupt any ongoing speech
  - Creates SpeechSynthesisUtterance with pitch=0.7, rate=0.8
  - Calls window.speechSynthesis.speak(utterance)
```

---

## Data Models

### SignalEvent

```ts
interface SignalEvent {
  type: 'on' | 'off';
  durationMs: number;      // must be > 0
}
```

### TapeGroup

A five-character binary string matching `/^[01]{5}$/`. Each represents one ITA2 codepoint in MSB-first order. Example: `"00011"` = 0x03 = 'A'.

### CoreAPI

```ts
interface CoreAPI {
  textToMorse(text: string): string;
  morseToText(morse: string): string;
  textToBaudotCodes(text: string): number[];
  textToBaudotTape(text: string): string[];
  baudotToText(codes: number[]): string;
  signalPlan(morseString: string, msPerUnit: number): SignalEvent[];
  planDurationMs(plan: SignalEvent[]): number;
}
```

### AppState (runtime, not persisted)

```ts
interface AppState {
  message: string;          // current input field text
  msPerUnit: number;        // speed slider value (ms per timing unit)
  transmitting: boolean;
  keyOutput: string;        // text decoded from hand key
  speechAvailable: boolean; // false if SpeechSynthesis API absent
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Morse round-trip

*For any* string composed of characters in the supported Morse character set (A–Z, 0–9, common punctuation), encoding and then decoding must recover the original uppercase text: `morseToText(textToMorse(input)) === input.toUpperCase()`.

**Validates: Requirements 2.2, 2.3**

### Property 2: Whitespace-only Morse input produces empty output

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines), `textToMorse` must return an empty string or a string of only word-separator tokens that `morseToText` decodes back to an empty string.

**Validates: Requirements 2.4, 2.5**

### Property 3: Baudot round-trip

*For any* string composed of characters representable in ITA2 (A–Z, 0–9, and ITA2-defined punctuation), encoding and then decoding must recover the original text: `baudotToText(textToBaudotCodes(input)) === input`.

**Validates: Requirements 3.1, 3.2, 3.3**

### Property 4: Tape groups are valid 5-bit strings

*For any* input string, every element in `textToBaudotTape(input)` must match the regular expression `/^[01]{5}$/`.

**Validates: Requirements 3.4**

### Property 5: Signal plan duration equals sum of event durations

*For any* Morse string and any positive `msPerUnit`, `planDurationMs(signalPlan(morse, msPerUnit))` must equal the sum of all `durationMs` values in the plan returned by `signalPlan`.

**Validates: Requirements 4.4**

### Property 6: Signal plan duration scales linearly with msPerUnit

*For any* Morse string `s` and any two positive unit values `u1` and `u2`, the ratio `planDurationMs(signalPlan(s, u1)) / planDurationMs(signalPlan(s, u2))` must equal `u1 / u2`.

**Validates: Requirements 4.1, 4.2**

### Property 7: Signal plan contains only valid event types

*For any* Morse string and any positive `msPerUnit`, every element in the returned plan must have `type` equal to `"on"` or `"off"`, and every `durationMs` must be a positive integer multiple of `msPerUnit`.

**Validates: Requirements 4.1, 4.2**

---

## Error Handling

| Scenario | Behaviour |
|----------|-----------|
| Character not in Morse table | Character silently skipped (not encoded) |
| Character not in ITA2 | Character silently omitted per Requirement 3.8 |
| `textToMorse("")` | Returns `""` |
| `morseToText("")` | Returns `""` |
| `textToBaudotCodes("")` | Returns `[]` |
| `textToBaudotTape("")` | Returns `[]` |
| `signalPlan("", n)` | Returns `[]` |
| `SpeechSynthesis` unavailable | SPEAK button hidden; no error thrown |
| `AudioContext` blocked (autoplay policy) | Context created on first user gesture; no error before that |
| `signalPlan` called with negative/zero `msPerUnit` | Treated as programmer error; behaviour is undefined (no requirement to handle) |

---

## Testing Strategy

### Unit Tests (test.mjs)

All tests use Node.js built-in `assert` with no additional dependencies. The test runner iterates an array of `{name, fn}` test cases, prints `PASS <name>` or `FAIL <name>: <error>`, and exits with code 0 or 1.

Required test cases per Requirement 12:

| Test | Covers |
|------|--------|
| Morse round-trip `"HELLO WORLD"` | Req 2.6, 12.4 |
| Morse round-trip `"KIRO 2026"` | Req 2.7, 12.5 |
| Baudot round-trip `"SOS 123 SOS"` | Req 3.2, 12.6 |
| Baudot round-trip `"A1B2"` | Req 3.3, 12.7 |
| All tape groups match `/^[01]{5}$/` for `"SOS 123 SOS"` | Req 3.4, 12.8 |
| `planDurationMs(signalPlan("... --- ...", 100)) === 2700` | Req 4.3, 12.9 |
| `textToMorse("") === ""` and `morseToText("") === ""` | Req 2.4–2.5, 12.10 |
| `textToBaudotCodes("") deepEqual []` and `textToBaudotTape("") deepEqual []` | Req 3.5–3.6, 12.11 |
| Specific Morse encoding: `textToMorse("HELLO WORLD")` matches expected string | Req 2.6 |
| Lowercase normalisation: `textToMorse("sos") === textToMorse("SOS")` | Req 2.3 |

### Property-Based Tests

Property-based testing (PBT) is well-suited to FRANKENGRAM's core logic because it deals with pure encoding functions over large input spaces where round-trip invariants, structural invariants, and ratio invariants can be expressed universally. Each property should be run with a minimum of 100 generated inputs.

Recommended library: **[fast-check](https://github.com/dubzzz/fast-check)** (JavaScript, Node.js-compatible, no browser dependency).

Tag format for each test: `// Feature: frankengram, Property N: <property_text>`

| Property | Generator | Assertion |
|----------|-----------|-----------|
| P1: Morse round-trip | `fc.string` filtered to Morse character set, uppercased | `morseToText(textToMorse(s)) === s.toUpperCase()` |
| P2: Whitespace Morse | `fc.string` from `[' ','\t','\n']` | `textToMorse(s) === ''` or decodes to `''` |
| P3: Baudot round-trip | `fc.string` filtered to ITA2 character set | `baudotToText(textToBaudotCodes(s)) === s` |
| P4: Tape group format | Any string | `textToBaudotTape(s).every(g => /^[01]{5}$/.test(g))` |
| P5: Plan duration = sum | Morse string + positive integer `u` | `planDurationMs(plan) === plan.reduce((a,e) => a+e.durationMs, 0)` |
| P6: Duration scales linearly | Morse string + two positive integers `u1`, `u2` | `planDurationMs(signalPlan(s,u1)) / planDurationMs(signalPlan(s,u2)) === u1/u2` (tolerance 1e-9) |
| P7: Valid event types | Morse string + positive integer `u` | All `type` ∈ `{'on','off'}`, all `durationMs > 0`, all `durationMs % u === 0` |

> Note: Properties P5–P7 test core timing logic. Web Audio, Canvas, Speech Synthesis, and DOM interactions are tested via manual browser smoke tests only, as they depend on browser APIs not available in Node.js.
