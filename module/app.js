(function () {
  'use strict';
  var call = window.SchoolTools.call;
  var $ = function (id) {
    return document.getElementById(id);
  };
  var display = $('display');
  var startButton = $('start');
  var minutesInput = $('minutes');
  var soundBox = $('sound');
  var lapsList = $('laps');

  var mode = 'countdown'; // 'countdown' | 'stopwatch'
  var running = false;
  var startedAt = 0; // performance.now() beim letzten Start
  var elapsedBefore = 0; // ms aus früheren Läufen (Pause)
  var countdownMs = 5 * 60 * 1000;
  var finished = false;
  var timer = null;

  // Verbindung zum Hauptprogramm ist optional: ohne Host (z. B. Datei direkt
  // im Browser geöffnet) läuft die Uhr trotzdem.
  var hostReady = false;

  function format(ms, withTenths) {
    var total = Math.max(0, ms);
    var tenths = Math.floor(total / 100) % 10;
    var seconds = Math.floor(total / 1000);
    var h = Math.floor(seconds / 3600);
    var m = Math.floor(seconds / 60) % 60;
    var s = seconds % 60;
    var text = (h ? h + ':' + pad(m) : pad(m)) + ':' + pad(s);
    return withTenths ? text + ',' + tenths : text;
  }
  function pad(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function elapsed() {
    return elapsedBefore + (running ? performance.now() - startedAt : 0);
  }

  function render() {
    if (mode === 'stopwatch') {
      display.textContent = format(elapsed(), true);
      display.className = 'display';
      return;
    }
    var left = countdownMs - elapsed();
    // Aufrunden, damit „00:01“ eine volle Sekunde sichtbar bleibt.
    display.textContent = format(Math.ceil(left / 1000) * 1000, false);
    display.className = 'display' + (finished ? ' done' : left <= 10000 && running ? ' warn' : '');
    if (running && left <= 0) finish();
  }

  function setRunning(value) {
    running = value;
    startButton.textContent = running ? 'Pause' : elapsedBefore > 0 ? 'Weiter' : 'Start';
    clearInterval(timer);
    timer = running ? setInterval(render, 100) : null;
  }

  function start() {
    if (mode === 'countdown' && finished) reset();
    startedAt = performance.now();
    setRunning(true);
    render();
  }

  function pause() {
    elapsedBefore = elapsed();
    setRunning(false);
    render();
  }

  function reset() {
    elapsedBefore = 0;
    finished = false;
    setRunning(false);
    lapsList.replaceChildren();
    lapsList.hidden = true;
    render();
  }

  function finish() {
    elapsedBefore = countdownMs;
    finished = true;
    setRunning(false);
    startButton.textContent = 'Start';
    render();
    if (soundBox.checked) beep();
    if (hostReady) {
      call('toast.show', { message: 'Die Zeit ist um!', kind: 'info' }).catch(function () {});
    }
  }

  function beep() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      [0, 0.35, 0.7].forEach(function (offset) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.25);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.3);
      });
      setTimeout(function () {
        ctx.close();
      }, 1500);
    } catch (error) {
      // Kein Ton möglich – Hinweis und Blinken reichen.
    }
  }

  function setMinutes(minutes, remember) {
    var value = Math.min(180, Math.max(1, Math.round(Number(minutes) || 5)));
    minutesInput.value = String(value);
    countdownMs = value * 60 * 1000;
    reset();
    if (remember && hostReady) {
      call('storage.set', { key: 'minutes', value: value }).catch(function () {});
    }
  }

  function setMode(next) {
    mode = next;
    $('tab-countdown').setAttribute('aria-selected', String(mode === 'countdown'));
    $('tab-stopwatch').setAttribute('aria-selected', String(mode === 'stopwatch'));
    $('presets').hidden = mode !== 'countdown';
    $('lap').hidden = mode !== 'stopwatch';
    reset();
  }

  startButton.addEventListener('click', function () {
    if (running) pause();
    else start();
  });
  $('reset').addEventListener('click', reset);
  $('lap').addEventListener('click', function () {
    if (!running) return;
    var item = document.createElement('li');
    item.textContent = format(elapsed(), true);
    lapsList.append(item);
    lapsList.hidden = false;
  });
  $('tab-countdown').addEventListener('click', function () {
    setMode('countdown');
  });
  $('tab-stopwatch').addEventListener('click', function () {
    setMode('stopwatch');
  });
  $('presets').addEventListener('click', function (event) {
    var minutes = event.target && event.target.getAttribute('data-minutes');
    if (minutes) setMinutes(minutes, true);
  });
  minutesInput.addEventListener('change', function () {
    setMinutes(minutesInput.value, true);
  });
  soundBox.addEventListener('change', function () {
    if (hostReady)
      call('storage.set', { key: 'sound', value: soundBox.checked }).catch(function () {});
  });
  document.addEventListener('keydown', function (event) {
    if (event.target && event.target.tagName === 'INPUT') return;
    if (event.code === 'Space') {
      event.preventDefault();
      startButton.click();
    } else if (event.key === 'r' || event.key === 'R') {
      reset();
    }
  });

  async function connect() {
    var info = await Promise.race([
      call('host.info'),
      new Promise(function (_, reject) {
        setTimeout(function () {
          reject(new Error('Keine Antwort vom Hauptprogramm.'));
        }, 3000);
      }),
    ]);
    hostReady = true;
    window.SchoolTools.applyTheme(info.theme);
    $('info').textContent =
      'Leertaste: Start/Pause · R: Zurücksetzen · Modul ' + info.moduleId + ' ' + info.version;
    var minutes = await call('storage.get', { key: 'minutes' });
    if (typeof minutes === 'number') setMinutes(minutes, false);
    var sound = await call('storage.get', { key: 'sound' });
    if (typeof sound === 'boolean') soundBox.checked = sound;
  }

  setMinutes(minutesInput.value, false);
  connect().catch(function () {
    $('info').textContent = 'Ohne School-Tools geöffnet – Einstellungen werden nicht gespeichert.';
  });
})();
