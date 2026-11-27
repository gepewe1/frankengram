(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();         // Node.js
  } else {
    root.FrankenCore = factory();       // Browser
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  // ---------------------------------------------------------------------------
  // Morse Encoder / Decoder
  // ---------------------------------------------------------------------------

  // ITU international Morse — A–Z, 0–9, common punctuation
  var MORSE_TABLE = {
    'A': '.-',    'B': '-...', 'C': '-.-.', 'D': '-..',
    'E': '.',     'F': '..-.', 'G': '--.',  'H': '....',
    'I': '..',    'J': '.---', 'K': '-.-',  'L': '.-..',
    'M': '--',    'N': '-.',   'O': '---',  'P': '.--.',
    'Q': '--.-',  'R': '.-.',  'S': '...',  'T': '-',
    'U': '..-',   'V': '...-', 'W': '.--',  'X': '-..-',
    'Y': '-.--',  'Z': '--..',
    '0': '-----', '1': '.----', '2': '..---', '3': '...--',
    '4': '....-', '5': '.....', '6': '-....', '7': '--...',
    '8': '---..', '9': '----.',
    '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.',
    '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-',
    '&': '.-...',  ':': '---...', ';': '-.-.-.', '=': '-...-',
    '+': '.-.-.',  '-': '-....-', '_': '..--.-', '"': '.-..-.',
    '$': '...-..-', '@': '.--.-.'
  };

  // Build reverse table once at module load
  var REVERSE_MORSE = {};
  for (var ch in MORSE_TABLE) {
    if (Object.prototype.hasOwnProperty.call(MORSE_TABLE, ch)) {
      REVERSE_MORSE[MORSE_TABLE[ch]] = ch;
    }
  }

  /**
   * Encode plain text to Morse code.
   * Letters within a word are joined with " " (one space).
   * Words are joined with " / " (space-slash-space).
   * Returns "" for empty / whitespace-only input.
   *
   * @param {string} text
   * @returns {string}
   */
  function textToMorse(text) {
    if (typeof text !== 'string' || text.length === 0) return '';
    var upper = text.toUpperCase();
    var words = upper.split(' ');
    var encodedWords = [];
    for (var w = 0; w < words.length; w++) {
      var word = words[w];
      var encodedLetters = [];
      for (var c = 0; c < word.length; c++) {
        var pattern = MORSE_TABLE[word[c]];
        if (pattern !== undefined) {
          encodedLetters.push(pattern);
        }
      }
      if (encodedLetters.length > 0) {
        encodedWords.push(encodedLetters.join(' '));
      }
    }
    return encodedWords.join(' / ');
  }

  /**
   * Decode Morse code back to plain text.
   * Words are separated by " / " and letters by " ".
   * Returns "" for empty input.
   *
   * @param {string} morse
   * @returns {string}
   */
  function morseToText(morse) {
    if (typeof morse !== 'string' || morse.length === 0) return '';
    var wordTokens = morse.split(' / ');
    var decodedWords = [];
    for (var w = 0; w < wordTokens.length; w++) {
      var letterTokens = wordTokens[w].split(' ');
      var decodedLetters = [];
      for (var l = 0; l < letterTokens.length; l++) {
        var token = letterTokens[l];
        if (token.length === 0) continue;
        var ch = REVERSE_MORSE[token];
        if (ch !== undefined) {
          decodedLetters.push(ch);
        }
      }
      if (decodedLetters.length > 0) {
        decodedWords.push(decodedLetters.join(''));
      }
    }
    return decodedWords.join(' ');
  }

  // ---------------------------------------------------------------------------
  // Baudot ITA2 Encoder / Decoder
  // ---------------------------------------------------------------------------

  // ITA2 codepoint table — index is 5-bit codepoint value (0–31)
  // null = control or undefined position (not a printable character)
  var ITA2_LTRS = [
    null,  // 0x00 NULL
    'E',   // 0x01
    null,  // 0x02 LF (control)
    'A',   // 0x03
    ' ',   // 0x04 SPACE
    'S',   // 0x05
    'I',   // 0x06
    'U',   // 0x07
    null,  // 0x08 CR (control)
    'D',   // 0x09
    'R',   // 0x0A
    'J',   // 0x0B
    'N',   // 0x0C
    'F',   // 0x0D
    'C',   // 0x0E
    'K',   // 0x0F
    'T',   // 0x10
    'Z',   // 0x11
    'L',   // 0x12
    'W',   // 0x13
    'H',   // 0x14
    'Y',   // 0x15
    'P',   // 0x16
    'Q',   // 0x17
    'O',   // 0x18
    'B',   // 0x19
    'G',   // 0x1A
    null,  // 0x1B FIGS (control shift)
    'M',   // 0x1C
    'X',   // 0x1D
    'V',   // 0x1E
    null   // 0x1F LTRS (control shift)
  ];

  var ITA2_FIGS = [
    null,  // 0x00 NULL
    '3',   // 0x01
    null,  // 0x02 LF (control)
    '-',   // 0x03
    ' ',   // 0x04 SPACE
    null,  // 0x05 BELL (control)
    '8',   // 0x06
    '7',   // 0x07
    null,  // 0x08 CR (control)
    '$',   // 0x09
    '4',   // 0x0A
    "'",   // 0x0B
    ',',   // 0x0C
    '!',   // 0x0D
    ':',   // 0x0E
    '(',   // 0x0F
    '5',   // 0x10
    '"',   // 0x11
    ')',   // 0x12
    '2',   // 0x13
    null,  // 0x14 STOP (control)
    '6',   // 0x15
    '0',   // 0x16
    '1',   // 0x17
    '9',   // 0x18
    '?',   // 0x19
    '&',   // 0x1A
    null,  // 0x1B FIGS (control shift)
    '.',   // 0x1C
    '/',   // 0x1D
    ';',   // 0x1E
    null   // 0x1F LTRS (control shift)
  ];

  // Build inverse lookup maps
  var LTRS_TO_CODE = {};
  var FIGS_TO_CODE = {};
  for (var i = 0; i < 32; i++) {
    if (ITA2_LTRS[i] !== null) {
      LTRS_TO_CODE[ITA2_LTRS[i]] = i;
    }
    if (ITA2_FIGS[i] !== null) {
      FIGS_TO_CODE[ITA2_FIGS[i]] = i;
    }
  }

  // Control codepoints
  var ITA2_NULL  = 0x00;
  var ITA2_LF    = 0x02;
  var ITA2_SPACE = 0x04;
  var ITA2_CR    = 0x08;
  var ITA2_FIGS_CODE = 0x1B;
  var ITA2_LTRS_CODE = 0x1F;

  /**
   * Encode plain text to an array of ITA2 5-bit codepoints.
   * Returns [] for empty / whitespace-only input (if no encodable chars).
   *
   * @param {string} text
   * @returns {number[]}
   */
  function textToBaudotCodes(text) {
    if (typeof text !== 'string' || text.length === 0) return [];
    var codes = [];
    // Start in LTRS plane (true = letters, false = figures)
    var inLetters = true;

    for (var i = 0; i < text.length; i++) {
      var ch = text[i].toUpperCase();

      // Space is the same in both planes — emit directly
      if (ch === ' ') {
        codes.push(ITA2_SPACE);
        continue;
      }

      // Try LTRS plane first
      if (Object.prototype.hasOwnProperty.call(LTRS_TO_CODE, ch)) {
        if (!inLetters) {
          codes.push(ITA2_LTRS_CODE); // shift to LTRS
          inLetters = true;
        }
        codes.push(LTRS_TO_CODE[ch]);
        continue;
      }

      // Try FIGS plane
      if (Object.prototype.hasOwnProperty.call(FIGS_TO_CODE, ch)) {
        if (inLetters) {
          codes.push(ITA2_FIGS_CODE); // shift to FIGS
          inLetters = false;
        }
        codes.push(FIGS_TO_CODE[ch]);
        continue;
      }

      // Character not representable in ITA2 — skip silently
    }

    return codes;
  }

  /**
   * Encode plain text to ITA2 paper-tape strings.
   * Each element is a 5-character binary string, e.g. "00011".
   * Returns [] for empty input.
   *
   * @param {string} text
   * @returns {string[]}
   */
  function textToBaudotTape(text) {
    var codes = textToBaudotCodes(text);
    return codes.map(function (n) {
      return n.toString(2).padStart(5, '0');
    });
  }

  /**
   * Decode an array of ITA2 codepoints back to plain text.
   * Returns the reconstructed string.
   *
   * @param {number[]} codes
   * @returns {string}
   */
  function baudotToText(codes) {
    if (!Array.isArray(codes) || codes.length === 0) return '';
    var result = '';
    var inLetters = true; // start in LTRS plane

    for (var i = 0; i < codes.length; i++) {
      var code = codes[i];

      if (code === ITA2_LTRS_CODE) { inLetters = true;  continue; }
      if (code === ITA2_FIGS_CODE) { inLetters = false; continue; }

      // Skip pure control codes
      if (code === ITA2_NULL || code === ITA2_LF || code === ITA2_CR) continue;
      // BELL is FIGS[0x05], STOP is FIGS[0x14] — skip them
      if (!inLetters && (code === 0x05 || code === 0x14)) continue;

      var ch = inLetters ? ITA2_LTRS[code] : ITA2_FIGS[code];
      if (ch !== null && ch !== undefined) {
        result += ch;
      }
    }

    return result;
  }

  // ---------------------------------------------------------------------------
  // Signal Planner (PARIS timing)
  // ---------------------------------------------------------------------------

  /**
   * Convert a Morse string into a timed signal plan using PARIS timing rules.
   *
   * Unit multipliers:
   *   dit              : 1 unit on
   *   dah              : 3 units on
   *   intra-char gap   : 1 unit off  (between symbols in same letter)
   *   inter-letter gap : 3 units off (between letters in same word)
   *   inter-word gap   : 7 units off (between words)
   *
   * @param {string} morseString  - Morse code string (e.g. "... --- ...")
   * @param {number} msPerUnit    - Duration of one timing unit in milliseconds
   * @returns {Array<{type: 'on'|'off', durationMs: number}>}
   */
  function signalPlan(morseString, msPerUnit) {
    if (typeof morseString !== 'string' || morseString.length === 0) return [];

    var plan = [];
    var words = morseString.split(' / ');

    for (var w = 0; w < words.length; w++) {
      var letters = words[w].split(' ');

      for (var l = 0; l < letters.length; l++) {
        var pattern = letters[l];
        if (pattern.length === 0) continue;

        // Emit symbols within this letter
        for (var s = 0; s < pattern.length; s++) {
          var sym = pattern[s];
          var onDuration = sym === '-' ? 3 * msPerUnit : 1 * msPerUnit;
          plan.push({ type: 'on', durationMs: onDuration });

          // Intra-character gap after each symbol except the last in the letter
          if (s < pattern.length - 1) {
            plan.push({ type: 'off', durationMs: 1 * msPerUnit });
          }
        }

        // Inter-letter gap after each letter except the last in the word
        if (l < letters.length - 1) {
          plan.push({ type: 'off', durationMs: 3 * msPerUnit });
        }
      }

      // Inter-word gap after each word except the last
      if (w < words.length - 1) {
        plan.push({ type: 'off', durationMs: 7 * msPerUnit });
      }
    }

    return plan;
  }

  /**
   * Sum the durations of all events in a signal plan.
   *
   * @param {Array<{durationMs: number}>} plan
   * @returns {number}
   */
  function planDurationMs(plan) {
    return plan.reduce(function (sum, s) { return sum + s.durationMs; }, 0);
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  return {
    MORSE_TABLE: MORSE_TABLE,
    REVERSE_MORSE: REVERSE_MORSE,
    textToMorse: textToMorse,
    morseToText: morseToText,
    ITA2_LTRS: ITA2_LTRS,
    ITA2_FIGS: ITA2_FIGS,
    LTRS_TO_CODE: LTRS_TO_CODE,
    FIGS_TO_CODE: FIGS_TO_CODE,
    textToBaudotCodes: textToBaudotCodes,
    textToBaudotTape: textToBaudotTape,
    baudotToText: baudotToText,
    signalPlan: signalPlan,
    planDurationMs: planDurationMs
  };

}));
