/* ============================================================
   FRANKENGRAM — The Monster Telegraph
   app.js — Browser glue (Tasks 8–11)
   Depends on core.js → window.FrankenCore
   ============================================================ */

(function () {
  'use strict';

  /* ------------------------------------------------------------------
     Destructure core functions from the UMD module
  ------------------------------------------------------------------ */
  var textToMorse      = window.FrankenCore.textToMorse;
  var morseToText      = window.FrankenCore.morseToText;
  var textToBaudotTape = window.FrankenCore.textToBaudotTape;
  var signalPlan       = window.FrankenCore.signalPlan;
  var planDurationMs   = window.FrankenCore.planDurationMs;

  /* ------------------------------------------------------------------
     Task 9 — Audio (lazy init)
  ------------------------------------------------------------------ */
  var audioCtx    = null;
  var oscillator  = null;
  var gainNode    = null;
  var audioReady  = false;

  function initAudio() {
    if (audioReady) return;
    audioCtx   = new (window.AudioContext || window.webkitAudioContext)();
    gainNode   = audioCtx.createGain();
    oscillator = audioCtx.createOscillator();
    oscillator.type      = 'sine';
    oscillator.frequency.value = 620;
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    gainNode.gain.value = 0;
    oscillator.start();
    audioReady = true;
  }

  function setSounder(on) {
    if (!audioReady) return;
    gainNode.gain.value = on ? 1.0 : 0;
  }

  /* ------------------------------------------------------------------
     Task 9 — Lamp helpers
  ------------------------------------------------------------------ */
  var lamp = null; // assigned after DOM ready

  function setLamp(on) {
    if (!lamp) return;
    if (on) {
      lamp.classList.add('active');
    } else {
      lamp.classList.remove('active');
    }
  }

  /* ------------------------------------------------------------------
     Task 8 — Canvas waveform renderer
  ------------------------------------------------------------------ */

  /**
   * Render the Morse signal waveform onto a canvas element.
   *
   * @param {HTMLCanvasElement} canvas
   * @param {Array<{type:string, durationMs:number}>} plan
   * @param {number} totalMs
   */
  function renderWaveform(canvas, plan, totalMs) {
    var ctx = canvas.getContext('2d');
    var W   = canvas.width;
    var H   = canvas.height;

    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#39ff14';
    ctx.lineWidth   = 2;

    // Flat baseline for empty plan
    if (!plan || plan.length === 0 || totalMs === 0) {
      var midY = H * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(W, midY);
      ctx.stroke();
      return;
    }

    var yOn  = H * 0.2;   // raised line
    var yOff = H * 0.8;   // lowered line
    var x    = 0;

    ctx.beginPath();

    // Set starting Y based on first event type
    var startY = plan[0].type === 'on' ? yOn : yOff;
    ctx.moveTo(0, startY);

    for (var i = 0; i < plan.length; i++) {
      var event  = plan[i];
      var segW   = (event.durationMs / totalMs) * W;
      var y      = event.type === 'on' ? yOn : yOff;
      var nextX  = x + segW;

      // Draw vertical transition if previous Y differed
      if (i > 0) {
        var prevY = plan[i - 1].type === 'on' ? yOn : yOff;
        if (prevY !== y) {
          ctx.lineTo(x, y);
        }
      }

      // Draw horizontal segment
      ctx.lineTo(nextX, y);
      x = nextX;
    }

    ctx.stroke();
  }

  /* ------------------------------------------------------------------
     Task 8 — Live encoding: Morse, Baudot tape, waveform
  ------------------------------------------------------------------ */

  function buildTapePanel(tapeEl, bits) {
    tapeEl.innerHTML = '';
    bits.forEach(function (bitStr) {
      var group = document.createElement('span');
      group.className = 'tape-group';

      // 5 hole rows
      var holesDiv = document.createElement('div');
      holesDiv.className = 'tape-holes';
      for (var i = 0; i < 5; i++) {
        var hole = document.createElement('div');
        hole.className = 'tape-hole' + (bitStr[i] === '1' ? ' punched' : '');
        holesDiv.appendChild(hole);
      }
      group.appendChild(holesDiv);

      // Bit string label
      var label = document.createElement('div');
      label.className = 'tape-bits';
      label.textContent = bitStr;
      group.appendChild(label);

      tapeEl.appendChild(group);
    });
  }

  function updateEncoding() {
    var messageEl  = document.getElementById('message');
    var morseEl    = document.getElementById('morse-output');
    var tapeEl     = document.getElementById('tape-panel');
    var canvas     = document.getElementById('waveform');
    var speedInput = document.getElementById('speed');

    var text       = messageEl.value;
    var msPerUnit  = parseInt(speedInput.value, 10) || 100;

    // Morse display
    var morse = textToMorse(text);
    morseEl.textContent = morse;

    // Baudot tape
    var bits = textToBaudotTape(text);
    buildTapePanel(tapeEl, bits);

    // Waveform
    var plan     = signalPlan(morse, msPerUnit);
    var totalMs  = planDurationMs(plan);
    renderWaveform(canvas, plan, totalMs);
  }

  /* ------------------------------------------------------------------
     Task 9 — Transmitter
  ------------------------------------------------------------------ */
  var cancelToken = null;

  function transmit(plan, onEvent, onComplete) {
    cancelToken = { cancelled: false };
    var token = cancelToken;

    function step(index) {
      if (token.cancelled) return;
      if (index >= plan.length) {
        onComplete();
        return;
      }
      var event = plan[index];
      onEvent(event);
      setTimeout(function () { step(index + 1); }, event.durationMs);
    }

    step(0);
  }

  function stopTransmit() {
    if (cancelToken) {
      cancelToken.cancelled = true;
    }
    setLamp(false);
    setSounder(false);
  }

  function onTransmitEvent(event) {
    var on = event.type === 'on';
    setLamp(on);
    setSounder(on);
  }

  function wireTransmitter() {
    var btnTransmit = document.getElementById('btn-transmit');
    var btnStop     = document.getElementById('btn-stop');
    var messageEl   = document.getElementById('message');
    var speedInput  = document.getElementById('speed');

    btnTransmit.addEventListener('click', function () {
      initAudio();

      var text      = messageEl.value;
      var msPerUnit = parseInt(speedInput.value, 10) || 100;
      var morse     = textToMorse(text);
      var plan      = signalPlan(morse, msPerUnit);

      if (plan.length === 0) return;

      btnTransmit.style.display = 'none';
      btnStop.style.display     = '';

      transmit(plan, onTransmitEvent, function () {
        setLamp(false);
        setSounder(false);
        btnStop.style.display     = 'none';
        btnTransmit.style.display = '';
      });
    });

    btnStop.addEventListener('click', function () {
      stopTransmit();
      btnStop.style.display     = 'none';
      btnTransmit.style.display = '';
    });
  }

  /* ------------------------------------------------------------------
     Task 10 — Hand Telegraph Key
  ------------------------------------------------------------------ */

  function wireHandKey() {
    var btnKey    = document.getElementById('btn-key');
    var keyOutput = document.getElementById('key-output');
    var speedInput = document.getElementById('speed');

    var keyDownAt    = null;
    var accumulated  = '';
    var letterTimer  = null;
    var wordTimer    = null;

    function onKeyDown() {
      if (keyDownAt !== null) return; // already down
      clearTimeout(letterTimer);
      clearTimeout(wordTimer);
      letterTimer = null;
      wordTimer   = null;
      keyDownAt   = Date.now();
      setLamp(true);
      setSounder(true);
    }

    function onKeyUp() {
      if (keyDownAt === null) return; // wasn't down
      var duration  = Date.now() - keyDownAt;
      var msPerUnit = parseInt(speedInput.value, 10) || 100;
      keyDownAt     = null;

      accumulated += (duration < 2.5 * msPerUnit) ? '.' : '-';

      setLamp(false);
      setSounder(false);

      letterTimer = setTimeout(function () {
        if (accumulated.length > 0) {
          var decoded = morseToText(accumulated);
          if (decoded.length > 0) {
            keyOutput.textContent += decoded;
          }
          accumulated = '';
        }
      }, 3 * msPerUnit);

      wordTimer = setTimeout(function () {
        keyOutput.textContent += ' ';
      }, 7 * msPerUnit);
    }

    // Mouse events on the button
    btnKey.addEventListener('mousedown', function (e) {
      e.preventDefault();
      onKeyDown();
    });
    btnKey.addEventListener('mouseup',   onKeyUp);
    btnKey.addEventListener('mouseleave', onKeyUp);  // release if cursor leaves

    // Space bar on document
    document.addEventListener('keydown', function (e) {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        onKeyDown();
      }
    });
    document.addEventListener('keyup', function (e) {
      if (e.code === 'Space' || e.key === ' ') {
        onKeyUp();
      }
    });
  }

  /* ------------------------------------------------------------------
     Task 11 — Speech Synthesis
  ------------------------------------------------------------------ */

  function speak(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    var utter   = new SpeechSynthesisUtterance(text);
    utter.pitch = 0.7;
    utter.rate  = 0.8;
    window.speechSynthesis.speak(utter);
  }

  function wireSpeech() {
    var btnSpeak = document.getElementById('btn-speak');
    if (!btnSpeak) return;

    if (!window.speechSynthesis) {
      btnSpeak.style.display = 'none';
      return;
    }

    btnSpeak.addEventListener('click', function () {
      speak(document.getElementById('message').value);
    });
  }

  /* ------------------------------------------------------------------
     DOMContentLoaded — wire everything up
  ------------------------------------------------------------------ */

  document.addEventListener('DOMContentLoaded', function () {
    lamp = document.getElementById('lamp');

    // Task 8 — live encoding
    var messageEl  = document.getElementById('message');
    var speedInput = document.getElementById('speed');
    var speedLabel = document.getElementById('speed-label');

    messageEl.addEventListener('input', updateEncoding);

    speedInput.addEventListener('input', function () {
      speedLabel.textContent = speedInput.value + ' ms/unit';
      updateEncoding();
    });

    // Task 9 — transmitter buttons
    wireTransmitter();

    // Task 10 — hand key
    wireHandKey();

    // Task 11 — speech synthesis
    wireSpeech();

    // Initial render with default value "IT IS ALIVE"
    updateEncoding();
  });

}());
