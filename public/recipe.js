(function () {
  var FIRESTORE_BASE =
    'https://firestore.googleapis.com/v1/projects/orbit-hub-66a1c/databases/(default)/documents/sharedRecipes/';

  var titleEl = document.getElementById('recipe-title');
  var syncDot = document.getElementById('sync-dot');
  var syncStatus = document.getElementById('sync-status');
  var heroEl = document.getElementById('recipe-hero');
  var metaRow = document.getElementById('meta-row');
  var creditRow = document.getElementById('credit-row');
  var tweakBox = document.getElementById('tweak-box');
  var ingCard = document.getElementById('ing-card');
  var ingHeading = document.getElementById('ing-heading');
  var scalerBar = document.getElementById('scaler-bar');
  var ingList = document.getElementById('ing-list');
  var stepCard = document.getElementById('step-card');
  var stepProgress = document.getElementById('step-progress');
  var stepList = document.getElementById('step-list');
  var emptyState = document.getElementById('empty-state');
  var wakeBtn = document.getElementById('wake-btn');
  var printBtn = document.getElementById('print-btn');
  var waBtn = document.getElementById('wa-btn');
  var copyBtn = document.getElementById('copy-btn');

  var hash = window.location.hash || '';
  var shortMatch = hash.match(/[#&?]s=([A-Za-z0-9_-]{8,16})/);
  var compMatch = hash.match(/[#&?]z=([A-Za-z0-9\-_]+)/);
  var jsonMatch = hash.match(/[#&?]j=([A-Za-z0-9\-_]+)/);
  var shortId = shortMatch ? shortMatch[1] : '';
  var compToken = compMatch ? compMatch[1] : '';
  var jsonToken = jsonMatch ? jsonMatch[1] : '';

  var recipe = null;
  var scale = 1;
  var checkedIngs = {};
  var doneSteps = {};
  var wakeLock = null;
  var timers = {};
  var tickId = null;

  function setStatus(kind, msg) {
    syncDot.className = 'dot ' + (kind || '');
    syncStatus.textContent = msg;
  }

  function fsStr(o, k) {
    return o && o[k] && o[k].stringValue !== undefined ? o[k].stringValue : '';
  }

  function fsNum(o, k) {
    if (!o || !o[k]) return 0;
    if (o[k].doubleValue !== undefined) return Number(o[k].doubleValue);
    if (o[k].integerValue !== undefined) return Number(o[k].integerValue);
    return 0;
  }

  function fsBool(o, k, fallback) {
    if (!o || !o[k] || o[k].booleanValue === undefined) return fallback;
    return Boolean(o[k].booleanValue);
  }

  function fromFirestoreDoc(doc) {
    var f = doc.fields || {};
    var arr = function (k) {
      return (f[k] && f[k].arrayValue && f[k].arrayValue.values) || [];
    };
    return {
      name: fsStr(f, 'name') || 'Untitled Recipe',
      mealType: fsStr(f, 'mealType') || 'Dinner',
      diet: fsStr(f, 'diet') || 'veg',
      cuisine: fsStr(f, 'cuisine'),
      prepMins: fsNum(f, 'prepMins'),
      cookMins: fsNum(f, 'cookMins'),
      servings: Math.max(1, fsNum(f, 'servings') || 2),
      rating: fsNum(f, 'rating'),
      ingredients: arr('ingredients').map(function (v) {
        var sf = (v.mapValue && v.mapValue.fields) || {};
        var qv = sf.qv ? fsNum(sf, 'qv') : undefined;
        return {
          n: fsStr(sf, 'n'),
          q: fsStr(sf, 'q'),
          qv: qv && qv > 0 ? qv : undefined,
          qu: fsStr(sf, 'qu') || undefined,
          sc: fsBool(sf, 'sc', true),
        };
      }),
      stepItems: arr('stepItems').map(function (v) {
        var sf = (v.mapValue && v.mapValue.fields) || {};
        var tm = fsNum(sf, 'timerMins');
        return {
          text: fsStr(sf, 'text'),
          timerMins: tm > 0 ? tm : undefined,
        };
      }),
      myTweaks: fsStr(f, 'myTweaks'),
      creatorHandle: fsStr(f, 'creatorHandle'),
      sharedByHandle: fsStr(f, 'sharedByHandle'),
      sourceUrl: fsStr(f, 'sourceUrl'),
      sourcePlatform: fsStr(f, 'sourcePlatform'),
      cookCount: fsNum(f, 'cookCount'),
      imageUrl: fsStr(f, 'imageUrl'),
    };
  }

  function base64UrlToBytes(b64u) {
    var b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function decodeOfflineToken() {
    if (compToken && typeof DecompressionStream !== 'undefined') {
      var bytes = base64UrlToBytes(compToken);
      var ds = new DecompressionStream('deflate-raw');
      var w = ds.writable.getWriter();
      w.write(bytes);
      w.close();
      return new Response(ds.readable).text().then(function (t) {
        return JSON.parse(t);
      });
    }
    if (jsonToken) {
      var jBytes = base64UrlToBytes(jsonToken);
      var txt = new TextDecoder().decode(jBytes);
      return Promise.resolve(JSON.parse(txt));
    }
    return Promise.resolve(null);
  }

  function fmtScaled(ing) {
    if (ing.sc === false || scale === 1) return ing.q || '';
    if (typeof ing.qv === 'number' && ing.qv > 0) {
      var v = ing.qv * scale;
      var txt = v >= 100 ? String(Math.round(v)) : String(Math.round(v * 100) / 100);
      return ing.qu ? txt + ' ' + ing.qu : txt;
    }
    var m = (ing.q || '').match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
    if (m) {
      var num = parseFloat(m[1]) * scale;
      var numTxt = num >= 100 ? String(Math.round(num)) : String(Math.round(num * 100) / 100);
      return (numTxt + ' ' + m[2]).trim();
    }
    return ing.q || '';
  }

  function fmtCountdown(ms) {
    var sec = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function playChime() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var notes = [660, 880, 1100];
      notes.forEach(function (freq, i) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.16 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.16);
        osc.stop(ctx.currentTime + i * 0.16 + 0.38);
      });
    } catch {}
  }

  function makeFssaiMark(diet) {
    var box = document.createElement('span');
    var cls = diet === 'non-veg' ? 'non-veg' : diet === 'egg' ? 'egg' : diet === 'vegan' ? 'vegan' : 'veg';
    box.className = 'fssai ' + cls;
    box.title = diet.toUpperCase();
    var inner = document.createElement('span');
    inner.className = diet === 'non-veg' ? 'fssai-tri' : 'fssai-dot';
    box.appendChild(inner);
    return box;
  }

  function makePill(text, prefixNode) {
    var el = document.createElement('span');
    el.className = 'pill';
    if (prefixNode) el.appendChild(prefixNode);
    el.appendChild(document.createTextNode(text));
    return el;
  }

  function renderMeta() {
    metaRow.innerHTML = '';
    var dietLabel = recipe.diet === 'non-veg' ? 'Non-Veg' : recipe.diet === 'egg' ? 'Egg' : recipe.diet === 'vegan' ? 'Vegan' : 'Veg';
    metaRow.appendChild(makePill(dietLabel, makeFssaiMark(recipe.diet)));
    metaRow.appendChild(makePill(recipe.mealType || 'Dinner'));
    if (recipe.cuisine) metaRow.appendChild(makePill(recipe.cuisine));
    var total = (recipe.prepMins || 0) + (recipe.cookMins || 0);
    if (total > 0) metaRow.appendChild(makePill(total + ' min (' + (recipe.prepMins || 0) + 'p + ' + (recipe.cookMins || 0) + 'c)'));
    metaRow.appendChild(makePill(Math.max(1, Math.round(recipe.servings * scale)) + ' servings'));
    if (recipe.rating > 0) metaRow.appendChild(makePill('★ ' + recipe.rating.toFixed(1)));
    if (recipe.cookCount > 0) metaRow.appendChild(makePill('Cooked ' + recipe.cookCount + '×'));

    creditRow.innerHTML = '';
    var bits = [];
    if (recipe.creatorHandle) bits.push('Inspired by ' + recipe.creatorHandle);
    if (recipe.sharedByHandle) bits.push('Shared by ' + recipe.sharedByHandle);
    if (bits.length > 0 || (recipe.sourceUrl && /^https?:\/\//i.test(recipe.sourceUrl))) {
      creditRow.style.display = 'block';
      if (bits.length > 0) creditRow.appendChild(document.createTextNode(bits.join(' · ')));
      if (recipe.sourceUrl && /^https?:\/\//i.test(recipe.sourceUrl)) {
        if (bits.length > 0) creditRow.appendChild(document.createTextNode(' · '));
        var a = document.createElement('a');
        a.href = recipe.sourceUrl;
        a.target = '_blank';
        a.rel = 'noreferrer';
        a.textContent = 'Source Reel / Link ↗';
        creditRow.appendChild(a);
      }
    } else {
      creditRow.style.display = 'none';
    }

    if (recipe.myTweaks) {
      tweakBox.style.display = 'block';
      tweakBox.textContent = 'My Tweak: ' + recipe.myTweaks;
    } else {
      tweakBox.style.display = 'none';
    }

    if (recipe.imageUrl && /^https?:\/\//i.test(recipe.imageUrl)) {
      heroEl.src = recipe.imageUrl;
      heroEl.alt = recipe.name;
      heroEl.style.display = 'block';
    } else {
      heroEl.style.display = 'none';
    }
  }

  function renderScaler() {
    scalerBar.innerHTML = '';
    [0.5, 1, 1.5, 2, 4].forEach(function (mult) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'scale-btn' + (scale === mult ? ' active' : '');
      b.textContent = mult + '×';
      b.addEventListener('click', function () {
        scale = mult;
        renderMeta();
        renderScaler();
        renderIngredients();
      });
      scalerBar.appendChild(b);
    });
  }

  function renderIngredients() {
    var ings = recipe.ingredients || [];
    if (ings.length === 0) {
      ingCard.classList.add('hidden');
      return;
    }
    ingCard.classList.remove('hidden');
    var doneCount = ings.filter(function (_, i) { return checkedIngs[i]; }).length;
    ingHeading.textContent = 'Ingredients (' + doneCount + '/' + ings.length + ')';
    ingList.innerHTML = '';
    ings.forEach(function (ing, idx) {
      var row = document.createElement('div');
      row.className = 'ing-row' + (checkedIngs[idx] ? ' done' : '');
      var left = document.createElement('div');
      left.className = 'ing-left';
      var box = document.createElement('span');
      box.className = 'chk-box';
      box.textContent = checkedIngs[idx] ? '✓' : '';
      var nm = document.createElement('span');
      nm.className = 'ing-name';
      nm.textContent = ing.n;
      left.appendChild(box);
      left.appendChild(nm);

      var qty = document.createElement('span');
      qty.className = 'ing-qty';
      qty.textContent = fmtScaled(ing);
      if (ing.sc === false && ing.q) {
        var lock = document.createElement('span');
        lock.className = 'ing-lock';
        lock.title = 'Not scaled automatically';
        lock.textContent = '(fixed)';
        qty.appendChild(lock);
      }
      row.appendChild(left);
      row.appendChild(qty);
      row.addEventListener('click', function () {
        checkedIngs[idx] = !checkedIngs[idx];
        renderIngredients();
      });
      ingList.appendChild(row);
    });
  }

  function ensureTicker() {
    if (tickId) return;
    tickId = window.setInterval(function () {
      var anyRunning = false;
      Object.keys(timers).forEach(function (k) {
        var t = timers[k];
        if (!t || !t.running) return;
        anyRunning = true;
        var left = t.endsAt - Date.now();
        if (left <= 0) {
          t.running = false;
          t.remainingMs = 0;
          t.endsAt = null;
          t.done = true;
          playChime();
          setStatus('ok', 'Step ' + (Number(k) + 1) + ' timer done!');
          renderSteps();
        }
      });
      if (anyRunning) {
        updateTimerDom();
      } else {
        window.clearInterval(tickId);
        tickId = null;
      }
    }, 250);
  }

  function updateTimerDom() {
    Object.keys(timers).forEach(function (k) {
      var t = timers[k];
      if (!t) return;
      var txtEl = document.getElementById('timer-txt-' + k);
      var arcEl = document.getElementById('timer-arc-' + k);
      var left = t.running && t.endsAt ? Math.max(0, t.endsAt - Date.now()) : t.remainingMs;
      if (txtEl) txtEl.textContent = t.done ? 'Done' : fmtCountdown(left);
      if (arcEl) {
        var frac = t.totalMs > 0 ? left / t.totalMs : 0;
        var circ = 2 * Math.PI * 19;
        arcEl.setAttribute('stroke-dashoffset', String(circ * (1 - Math.max(0, Math.min(1, frac)))));
      }
    });
  }

  function renderSteps() {
    var steps = recipe.stepItems || [];
    if (steps.length === 0) {
      stepCard.classList.add('hidden');
      return;
    }
    stepCard.classList.remove('hidden');
    var doneCount = steps.filter(function (_, i) { return doneSteps[i]; }).length;
    stepProgress.textContent = doneCount + '/' + steps.length + ' done';
    stepList.innerHTML = '';

    steps.forEach(function (st, idx) {
      var card = document.createElement('div');
      card.className = 'step-card' + (doneSteps[idx] ? ' done' : '');
      var top = document.createElement('div');
      top.className = 'step-top';

      var num = document.createElement('button');
      num.type = 'button';
      num.className = 'step-num';
      num.style.border = 'none';
      num.style.cursor = 'pointer';
      num.textContent = doneSteps[idx] ? '✓' : String(idx + 1);
      num.title = 'Toggle step complete';
      num.addEventListener('click', function () {
        doneSteps[idx] = !doneSteps[idx];
        renderSteps();
      });

      var txt = document.createElement('div');
      txt.className = 'step-txt';
      txt.textContent = st.text;

      top.appendChild(num);
      top.appendChild(txt);
      card.appendChild(top);

      if (st.timerMins && st.timerMins > 0) {
        if (!timers[idx]) {
          var totalMs = Math.round(st.timerMins * 60 * 1000);
          timers[idx] = { totalMs: totalMs, remainingMs: totalMs, running: false, endsAt: null, done: false };
        }
        var t = timers[idx];
        var left = t.running && t.endsAt ? Math.max(0, t.endsAt - Date.now()) : t.remainingMs;
        var circ = 2 * Math.PI * 19;
        var frac = t.totalMs > 0 ? left / t.totalMs : 0;

        var bar = document.createElement('div');
        bar.className = 'timer-bar';

        var ringWrap = document.createElement('div');
        ringWrap.className = 'ring-wrap';
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '46');
        svg.setAttribute('height', '46');
        svg.setAttribute('viewBox', '0 0 46 46');
        var bgC = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        bgC.setAttribute('cx', '23');
        bgC.setAttribute('cy', '23');
        bgC.setAttribute('r', '19');
        bgC.setAttribute('fill', 'none');
        bgC.setAttribute('stroke', 'rgba(255,255,255,0.12)');
        bgC.setAttribute('stroke-width', '3.5');
        var fgC = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        fgC.setAttribute('id', 'timer-arc-' + idx);
        fgC.setAttribute('cx', '23');
        fgC.setAttribute('cy', '23');
        fgC.setAttribute('r', '19');
        fgC.setAttribute('fill', 'none');
        fgC.setAttribute('stroke', t.done ? '#10b981' : t.running ? '#34d399' : '#f59e0b');
        fgC.setAttribute('stroke-width', '3.5');
        fgC.setAttribute('stroke-linecap', 'round');
        fgC.setAttribute('stroke-dasharray', String(circ));
        fgC.setAttribute('stroke-dashoffset', String(circ * (1 - Math.max(0, Math.min(1, frac)))));
        svg.appendChild(bgC);
        svg.appendChild(fgC);
        var txtSpan = document.createElement('span');
        txtSpan.className = 'ring-txt';
        txtSpan.id = 'timer-txt-' + idx;
        txtSpan.textContent = t.done ? 'Done' : fmtCountdown(left);
        ringWrap.appendChild(svg);
        ringWrap.appendChild(txtSpan);

        var startBtn = document.createElement('button');
        startBtn.type = 'button';
        startBtn.className = 'btn ' + (t.running ? 'active' : 'primary');
        startBtn.textContent = t.running ? 'Pause' : t.done ? 'Restart' : 'Start ' + st.timerMins + 'm';
        startBtn.addEventListener('click', function () {
          if (t.running) {
            t.remainingMs = Math.max(0, t.endsAt - Date.now());
            t.running = false;
            t.endsAt = null;
          } else {
            if (t.done || t.remainingMs <= 0) {
              t.remainingMs = t.totalMs;
              t.done = false;
            }
            t.running = true;
            t.endsAt = Date.now() + t.remainingMs;
            ensureTicker();
          }
          renderSteps();
        });

        var resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'btn';
        resetBtn.textContent = 'Reset';
        resetBtn.addEventListener('click', function () {
          t.running = false;
          t.done = false;
          t.endsAt = null;
          t.remainingMs = t.totalMs;
          renderSteps();
        });

        bar.appendChild(ringWrap);
        bar.appendChild(startBtn);
        bar.appendChild(resetBtn);
        card.appendChild(bar);
      }

      stepList.appendChild(card);
    });
  }

  function renderAll() {
    if (!recipe) {
      ingCard.classList.add('hidden');
      stepCard.classList.add('hidden');
      emptyState.classList.remove('hidden');
      return;
    }
    emptyState.classList.add('hidden');
    document.title = recipe.name + ' · Orbit Recipe';
    titleEl.textContent = recipe.name;
    var waText = '*' + recipe.name + '*\n' +
      (recipe.ingredients || []).map(function (i) { return '• ' + i.n + (i.q ? ' — ' + i.q : ''); }).join('\n') +
      '\n\nOpen interactive recipe:\n' + window.location.href;
    waBtn.href = 'https://wa.me/?text=' + encodeURIComponent(waText);
    renderMeta();
    renderScaler();
    renderIngredients();
    renderSteps();
  }

  copyBtn.addEventListener('click', function () {
    navigator.clipboard && navigator.clipboard.writeText(window.location.href).then(function () {
      var prev = copyBtn.textContent;
      copyBtn.textContent = 'Copied!';
      window.setTimeout(function () { copyBtn.textContent = prev; }, 1600);
    });
  });

  printBtn.addEventListener('click', function () {
    window.print();
  });

  wakeBtn.addEventListener('click', function () {
    if (!('wakeLock' in navigator)) {
      wakeBtn.textContent = 'Not supported';
      return;
    }
    if (wakeLock) {
      wakeLock.release().catch(function () {});
      wakeLock = null;
      wakeBtn.className = 'btn';
      wakeBtn.textContent = 'Keep Awake';
      return;
    }
    navigator.wakeLock.request('screen').then(function (lock) {
      wakeLock = lock;
      wakeBtn.className = 'btn active';
      wakeBtn.textContent = 'Awake On';
      lock.addEventListener('release', function () {
        wakeLock = null;
        wakeBtn.className = 'btn';
        wakeBtn.textContent = 'Keep Awake';
      });
    }).catch(function () {
      wakeBtn.textContent = 'Blocked';
    });
  });

  function showEmpty(msg) {
    emptyState.textContent = msg;
    emptyState.classList.remove('hidden');
    setStatus('err', 'No recipe loaded');
  }

  if (shortId) {
    setStatus('busy', 'Loading shared recipe...');
    fetch(FIRESTORE_BASE + encodeURIComponent(shortId))
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (doc) {
        recipe = fromFirestoreDoc(doc);
        setStatus('ok', 'Live shared card · zero login');
        renderAll();
      })
      .catch(function () {
        showEmpty('Could not load this shared recipe. Ask the sender for an updated link.');
      });
  } else if (compToken || jsonToken) {
    setStatus('busy', 'Opening offline recipe link...');
    decodeOfflineToken()
      .then(function (parsed) {
        if (!parsed || !parsed.name) throw new Error('Invalid recipe payload');
        recipe = parsed;
        setStatus('ok', 'Offline shared link');
        renderAll();
      })
      .catch(function () {
        showEmpty('This offline recipe link appears incomplete or damaged.');
      });
  } else {
    showEmpty('Open a shared Orbit Hub recipe link (#s=... or #z=...) to cook hands-free.');
  }
})();
