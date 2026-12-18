(() => {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  const rawIntervalSec = Number(params.get('intervalSec'));
  const rawDurationMin = Number(params.get('durationMin'));

  const intervalSec = Number.isFinite(rawIntervalSec)
    ? Math.min(3600, Math.max(10, Math.round(rawIntervalSec)))
    : 30;
  const durationMin = Number.isFinite(rawDurationMin)
    ? Math.min(1440, Math.max(0, Math.round(rawDurationMin)))
    : 60;

  const intervalMs = intervalSec * 1000;
  const stopMs = durationMin > 0 ? durationMin * 60 * 1000 : 0;

  let wakeLock = null;
  let audioCtx = null;
  let osc = null;
  let timer = null;
  let stopTimer = null;
  let running = false;
  let count = 0;

  const logEl = document.getElementById('log');
  const statusEl = document.getElementById('status');
  const pulsesEl = document.getElementById('pulses');
  const badgeEl = document.getElementById('badge');
  const btn = document.getElementById('toggleBtn');

  if (!logEl || !statusEl || !pulsesEl || !badgeEl || !btn) return;

  function addLog(msg) {
    const t = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const div = document.createElement('div');
    div.textContent = `${t} · ${msg}`;
    logEl.prepend(div);
    while (logEl.children.length > 20) {
      logEl.removeChild(logEl.lastChild);
    }
  }

  async function reqLock() {
    try {
      if (navigator.wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        statusEl.textContent = 'Screen Awake ON';
        wakeLock.addEventListener('release', () => {
          wakeLock = null;
          if (running) statusEl.textContent = 'Re-acquiring...';
        });
        return true;
      }
    } catch {
      // Fallback to silent audio keep-alive below
    }
    statusEl.textContent = 'Audio Hold ON';
    return false;
  }

  function startAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 20;
      gain.gain.value = 0.00001;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
    } catch {
      // Browser may defer audio context until user gesture
    }
  }

  async function start() {
    if (running) return;
    running = true;
    count = 0;
    badgeEl.textContent = 'Active';
    badgeEl.className = 'badge';
    btn.textContent = 'Stop & Release';
    btn.className = '';
    startAudio();
    const ok = await reqLock();
    addLog(
      ok
        ? `Screen Wake Lock + Silent Audio active (${intervalSec}s interval)`
        : `Silent Audio keep-alive active (${intervalSec}s interval)`
    );

    const pulse = async () => {
      if (!running) return;
      if (!wakeLock) await reqLock();
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      count += 1;
      pulsesEl.textContent = `Pulses: ${count}`;
      addLog(`Keep-Awake Pulse #${count}`);
    };

    pulse();
    timer = window.setInterval(pulse, intervalMs);
    if (stopMs > 0) {
      stopTimer = window.setTimeout(() => {
        stop();
        addLog(`Auto-stop timer reached (${durationMin} min).`);
      }, stopMs);
    }
  }

  async function stop() {
    running = false;
    if (timer) window.clearInterval(timer);
    if (stopTimer) window.clearTimeout(stopTimer);
    timer = null;
    stopTimer = null;
    try {
      if (wakeLock) await wakeLock.release();
    } catch {
      // Ignore already released lock
    }
    wakeLock = null;
    try {
      if (osc) osc.stop();
      if (audioCtx) await audioCtx.close();
    } catch {
      // Ignore closed audio context
    }
    osc = null;
    audioCtx = null;
    badgeEl.textContent = 'Stopped';
    badgeEl.className = 'badge stopped';
    statusEl.textContent = 'Idle';
    btn.textContent = 'Start Keep-Awake';
    btn.className = 'start';
    addLog('Stopped Keep-Awake.');
  }

  document.addEventListener('visibilitychange', () => {
    if (running && document.visibilityState === 'visible') {
      reqLock();
      addLog('Mini window visible — Wake Lock verified.');
    }
  });

  btn.addEventListener('click', () => {
    if (running) stop();
    else start();
  });

  window.addEventListener('beforeunload', () => {
    stop();
  });

  start();
})();
