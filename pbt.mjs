// Feature: frankengram, Property 1: morseToText(textToMorse(s)) === s.toUpperCase()

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as path from 'node:path';
import fc from 'fast-check';
import assert from 'node:assert';

const require = createRequire(import.meta.url);
const FrankenCore = require('./core.js');
const { textToMorse, morseToText } = FrankenCore;

// All uppercase characters supported by the Morse table in core.js
const SUPPORTED_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?\'!/()&:;=+-_"$@';

// Also include lowercase a-z so the encoder's toUpperCase normalisation is exercised
const SUPPORTED_LOWER = 'abcdefghijklmnopqrstuvwxyz';

const allSupported = (SUPPORTED_UPPER + SUPPORTED_LOWER).split('');

// Arbitrary for a single supported character
const supportedChar = fc.constantFrom(...allSupported);

// A word: 1–10 supported characters joined together
const wordArb = fc
  .array(supportedChar, { minLength: 1, maxLength: 10 })
  .map(chars => chars.join(''));

// A sentence: 1–5 words joined by single spaces
const sentenceArb = fc
  .array(wordArb, { minLength: 1, maxLength: 5 })
  .map(words => words.join(' '));

// ---------------------------------------------------------------------------
// Property 1 (Validates: Requirements 2.2, 2.3)
// For any string of supported characters, the round-trip must be lossless:
//   morseToText(textToMorse(s)) === s.toUpperCase()
// ---------------------------------------------------------------------------
fc.assert(
  fc.property(sentenceArb, (s) => {
    const encoded = textToMorse(s);
    const decoded = morseToText(encoded);
    assert.strictEqual(
      decoded,
      s.toUpperCase(),
      `Round-trip failed for input: ${JSON.stringify(s)}\n  encoded: ${encoded}\n  decoded: ${decoded}`
    );
  }),
  { numRuns: 100 }
);

console.log('Property 1 (Morse round-trip): PASSED');

// ---------------------------------------------------------------------------
// Property 2 (Validates: Requirements 2.4, 2.5)
// Feature: frankengram, Property 2: textToMorse(s) returns "" or decodes to "" for whitespace-only input
// For any string consisting entirely of whitespace characters,
// textToMorse(s) must return "" OR morseToText(textToMorse(s)) must return "".
// ---------------------------------------------------------------------------
fc.assert(
  fc.property(
    fc.stringMatching(/^[\s]+$/),
    (s) => {
      const encoded = textToMorse(s);
      return encoded === '' || morseToText(encoded) === '';
    }
  ),
  { numRuns: 100 }
);

console.log('Property 2 (whitespace-only → empty Morse): PASSED');

// Feature: frankengram, Property 4: every textToBaudotTape(s) element matches /^[01]{5}$/

const { textToBaudotTape } = FrankenCore;

// ---------------------------------------------------------------------------
// Property 4 (Validates: Requirements 3.4)
// For any input string, every element returned by textToBaudotTape must be
// a 5-character string containing only '0' and '1' characters.
// ---------------------------------------------------------------------------
fc.assert(
  fc.property(fc.string(), (s) => {
    const groups = textToBaudotTape(s);
    assert.ok(
      groups.every(g => /^[01]{5}$/.test(g)),
      `Tape group format failed for input: ${JSON.stringify(s)}\n  groups: ${JSON.stringify(groups)}`
    );
  }),
  { numRuns: 100 }
);

console.log('Property 4 (tape group format): PASSED');

// Feature: frankengram, Property 3: baudotToText(textToBaudotCodes(s)) === s

// ---------------------------------------------------------------------------
// Property 3 (Validates: Requirements 3.1, 3.2, 3.3)
// For any string of ITA2-representable characters, the round-trip must be
// lossless:  baudotToText(textToBaudotCodes(s)) === s
//
// Generator covers: A–Z, 0–9, space, and safe printable ITA2 punctuation:
//   - ' , ! : ( " ) . / ; & ? $ 3 4 5 6 7 8 9 0 1 2
// All characters are already uppercase / printable so no normalisation loss.
// ---------------------------------------------------------------------------

const ITA2_SAFE_CHARS = (
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ' +
  '0123456789 ' +
  "-',:!(\")/;&?$." 
).split('');

const ita2Char = fc.constantFrom(...ITA2_SAFE_CHARS);

// A string of 1–20 ITA2-representable characters
const ita2StringArb = fc
  .array(ita2Char, { minLength: 1, maxLength: 20 })
  .map(chars => chars.join(''));

fc.assert(
  fc.property(ita2StringArb, (s) => {
    const codes   = FrankenCore.textToBaudotCodes(s);
    const decoded = FrankenCore.baudotToText(codes);
    assert.strictEqual(
      decoded,
      s,
      `Baudot round-trip failed for input: ${JSON.stringify(s)}\n  codes:   [${codes}]\n  decoded: ${JSON.stringify(decoded)}`
    );
  }),
  { numRuns: 100 }
);

console.log('Property 3 (Baudot round-trip): PASSED');

// Feature: frankengram, Property 6: planDurationMs scales linearly with msPerUnit

const { signalPlan, planDurationMs } = FrankenCore;

// ---------------------------------------------------------------------------
// Property 6 (Validates: Requirements 4.1, 4.2)
// For any non-empty Morse string and two positive unit durations u1, u2:
//   planDurationMs(signalPlan(s, u1)) / planDurationMs(signalPlan(s, u2)) === u1 / u2
// (tolerance 1e-9)
// ---------------------------------------------------------------------------

// Generate a valid non-empty Morse string by encoding a random supported-char sentence
fc.assert(
  fc.property(
    sentenceArb,
    fc.integer({ min: 1, max: 1000 }),
    fc.integer({ min: 1, max: 1000 }),
    (text, u1, u2) => {
      const morse = textToMorse(text);
      const plan1 = signalPlan(morse, u1);
      const plan2 = signalPlan(morse, u2);

      // Skip if either plan is empty (shouldn't happen for supported chars, but guard anyway)
      if (plan1.length === 0 || plan2.length === 0) return true;

      const dur1 = planDurationMs(plan1);
      const dur2 = planDurationMs(plan2);

      const ratio = dur1 / dur2;
      const expected = u1 / u2;

      assert.ok(
        Math.abs(ratio - expected) < 1e-9,
        `Linear scaling failed for morse: ${JSON.stringify(morse)}, u1=${u1}, u2=${u2}\n` +
        `  dur1=${dur1}, dur2=${dur2}, ratio=${ratio}, expected=${expected}, diff=${Math.abs(ratio - expected)}`
      );
    }
  ),
  { numRuns: 100 }
);

console.log('Property 6 (duration linear scaling): PASSED');

// Feature: frankengram, Property 5: planDurationMs equals sum of event durations

// Characters that textToMorse can encode (A-Z, 0-9)
const MORSE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');

const morseChar = fc.constantFrom(...MORSE_CHARS);

// A word of 1–8 Morse-encodable characters
const morseWordArb = fc
  .array(morseChar, { minLength: 1, maxLength: 8 })
  .map(chars => chars.join(''));

// A sentence of 1–4 words (produces a valid Morse string via textToMorse)
const morseInputArb = fc
  .array(morseWordArb, { minLength: 1, maxLength: 4 })
  .map(words => words.join(' '));

// ---------------------------------------------------------------------------
// Property 5 (Validates: Requirements 4.4)
// For any Morse string and positive unit duration u,
// planDurationMs(plan) must equal plan.reduce((a,e) => a+e.durationMs, 0).
// ---------------------------------------------------------------------------
fc.assert(
  fc.property(
    morseInputArb,
    fc.integer({ min: 1, max: 1000 }),
    (text, u) => {
      const morse = textToMorse(text);
      const plan = signalPlan(morse, u);
      const viaHelper = planDurationMs(plan);
      const viaReduce = plan.reduce((a, e) => a + e.durationMs, 0);
      assert.strictEqual(
        viaHelper,
        viaReduce,
        `planDurationMs mismatch for morse=${JSON.stringify(morse)} u=${u}: helper=${viaHelper} reduce=${viaReduce}`
      );
    }
  ),
  { numRuns: 100 }
);

console.log('Property 5 (planDurationMs equals sum of event durations): PASSED');

// Feature: frankengram, Property 7: all events have valid type and durationMs divisible by msPerUnit
// (signalPlan already imported above)

// ---------------------------------------------------------------------------
// Property 7 (Validates: Requirements 4.1, 4.2)
// For any valid Morse string and positive integer u, every event in the
// signal plan must satisfy:
//   1. event.type is 'on' or 'off'
//   2. event.durationMs > 0
//   3. event.durationMs % u === 0
// ---------------------------------------------------------------------------

// Build a Morse string by encoding a random sentence of supported characters
const morseStringArb = sentenceArb.map(s => textToMorse(s)).filter(m => m.length > 0);

fc.assert(
  fc.property(
    morseStringArb,
    fc.integer({ min: 1, max: 1000 }),
    (morseStr, u) => {
      const plan = signalPlan(morseStr, u);
      assert.ok(plan.length > 0, `Expected non-empty plan for Morse: ${JSON.stringify(morseStr)}`);
      for (const event of plan) {
        assert.ok(
          event.type === 'on' || event.type === 'off',
          `Invalid event type: ${JSON.stringify(event.type)}`
        );
        assert.ok(
          event.durationMs > 0,
          `Non-positive durationMs: ${event.durationMs}`
        );
        assert.strictEqual(
          event.durationMs % u,
          0,
          `durationMs ${event.durationMs} not divisible by u=${u}`
        );
      }
    }
  ),
  { numRuns: 100 }
);

console.log('Property 7 (valid event types and durations): PASSED');
