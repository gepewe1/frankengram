import assert from 'node:assert';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const FrankenCore = require('./core.js');
const {
  textToMorse,
  morseToText,
  textToBaudotCodes,
  textToBaudotTape,
  baudotToText,
  signalPlan,
  planDurationMs,
} = FrankenCore;

const tests = [
  {
    name: 'Morse round-trip HELLO WORLD — encode',
    fn() {
      const result = textToMorse('HELLO WORLD');
      assert.strictEqual(result, '.... . .-.. .-.. --- / .-- --- .-. .-.. -..');
    }
  },
  {
    name: 'Morse round-trip HELLO WORLD — decode back',
    fn() {
      assert.strictEqual(morseToText(textToMorse('HELLO WORLD')), 'HELLO WORLD');
    }
  },
  {
    name: 'Morse round-trip KIRO 2026',
    fn() {
      assert.strictEqual(morseToText(textToMorse('KIRO 2026')), 'KIRO 2026');
    }
  },
  {
    name: 'Baudot round-trip SOS 123 SOS',
    fn() {
      assert.strictEqual(baudotToText(textToBaudotCodes('SOS 123 SOS')), 'SOS 123 SOS');
    }
  },
  {
    name: 'Baudot round-trip A1B2',
    fn() {
      assert.strictEqual(baudotToText(textToBaudotCodes('A1B2')), 'A1B2');
    }
  },
  {
    name: 'Tape groups are 5-bit binary',
    fn() {
      const tape = textToBaudotTape('SOS 123 SOS');
      for (const group of tape) {
        assert.match(group, /^[01]{5}$/);
      }
    }
  },
  {
    name: 'SOS plan duration = 2700ms',
    fn() {
      assert.strictEqual(planDurationMs(signalPlan('... --- ...', 100)), 2700);
    }
  },
  {
    name: 'Empty Morse',
    fn() {
      assert.strictEqual(textToMorse(''), '');
      assert.strictEqual(morseToText(''), '');
    }
  },
  {
    name: 'Empty Baudot',
    fn() {
      assert.deepStrictEqual(textToBaudotCodes(''), []);
      assert.deepStrictEqual(textToBaudotTape(''), []);
    }
  },
  {
    name: 'Lowercase normalisation',
    fn() {
      assert.strictEqual(textToMorse('sos'), textToMorse('SOS'));
    }
  },
];

let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    console.log(`FAIL ${name}: ${err.message}`);
    failed++;
  }
}
process.exit(failed > 0 ? 1 : 0);
