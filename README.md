# FRANKENGRAM — The Monster Telegraph

> *"It's alive!"*

FRANKENGRAM stitches together three telegraph technologies that span nearly two centuries and were never meant to coexist:

| Technology | Year | Medium |
|---|---|---|
| **Morse code** | 1844 | Dots and dashes over wire |
| **Baudot ITA2 teleprinter code** | 1870s | 5-bit punched paper tape |
| **Web Audio, Speech Synthesis, Canvas 2D** | 2011–present | Modern browser APIs |

## Why They Don't Belong Together

Samuel Morse's code predates electricity-powered teleprinters by decades — he was tapping keys before Émile Baudot was born. Baudot's 5-bit ITA2 encoding became the global standard for mechanical teleprinters through most of the 20th century, long after Morse had been relegated to amateur radio. Web Audio didn't exist until 2011, arriving roughly 167 years after the first Morse transmission and long after the last commercial teleprinter had gone to the scrapyard.

These three systems evolved independently, used incompatible hardware, and were separated by generations of engineers. Combining them in a single-page web app is exactly the kind of unnecessary monstrosity that Frankenstein would approve of.

## How to Run

No build step required. Open `index.html` directly in any modern browser:

```
# Option 1 — just open the file
open index.html   # macOS
start index.html  # Windows

# Option 2 — serve the folder (avoids browser file:// quirks)
npx serve .

# Option 3 — VS Code Live Server
# Right-click index.html → "Open with Live Server"
```

## Features

- **Live encoding** — type a message and see Morse code and Baudot ITA2 paper tape update instantly
- **Waveform display** — Canvas 2D renders the signal plan as a telegraph waveform in acid green
- **Transmit playback** — plays the Morse pattern as a 620 Hz tone through Web Audio
- **Hand key** — tap or hold SPACE (or click the key button) to key your own Morse; decoded text appears in real time
- **Speech synthesis** — the SPEAK button reads the message aloud using the browser's Speech Synthesis API at a suitably ominous pitch and rate

## Running Tests

```bash
# Unit tests
node test.mjs

# Property-based tests (requires fast-check)
node pbt.mjs
```

## Attribution

This app was built with [Kiro](https://kiro.dev) using a Kiro spec.
