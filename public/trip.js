(function () {
  var FIRESTORE_BASE =
    'https://firestore.googleapis.com/v1/projects/orbit-hub-66a1c/databases/(default)/documents/sharedTrips/';
  var CURRENCY_SYM = { INR: '₹', USD: '$', EUR: '€', GBP: '£', AED: 'AED ', SGD: 'S$', JPY: '¥', CAD: 'C$', AUD: 'A$' };

  var titleEl = document.getElementById('trip-title');
  var destEl = document.getElementById('trip-dest');
  var syncDot = document.getElementById('sync-dot');
  var syncStatus = document.getElementById('sync-status');
  var waBtn = document.getElementById('wa-btn');
  var copyBtn = document.getElementById('copy-btn');
  var kpisEl = document.getElementById('kpis');
  var kpiDays = document.getElementById('kpi-days');
  var kpiPax = document.getElementById('kpi-pax');
  var kpiBudget = document.getElementById('kpi-budget');
  var itinRoot = document.getElementById('itinerary-root');
  var metaRoot = document.getElementById('meta-root');
  var chkRoot = document.getElementById('checklist-root');

  var hash = window.location.hash || '';
  var shortMatch = hash.match(/[#&?]s=([A-Za-z0-9_-]{8,16})/);
  var compMatch = hash.match(/[#&?]z=([A-Za-z0-9\-_]+)/);
  var rawMatch = hash.match(/[#&?]t=([A-Za-z0-9\-_]+)/);
  var shortId = shortMatch ? shortMatch[1] : '';
  var compToken = compMatch ? compMatch[1] : '';
  var rawToken = rawMatch ? rawMatch[1] : '';
  var localKey = shortId ? 'orbit_trip_s_' + shortId : 'orbit_trip_last';
  var syncTimer = null;

  var state = {
    title: 'Trip Plan',
    destination: '',
    startDate: '',
    endDate: '',
    numDays: 1,
    travelers: 2,
    budgetTarget: 0,
    currency: 'INR',
    stops: [],
    stays: [],
    transports: [],
    checklist: [],
  };

  function setStatus(kind, msg) {
    syncDot.className = 'dot ' + (kind || '');
    syncStatus.textContent = msg;
  }

  function money(n) {
    var s = CURRENCY_SYM[state.currency] || state.currency + ' ';
    return s + Math.round(Number(n) || 0).toLocaleString(state.currency === 'INR' ? 'en-IN' : 'en-US');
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

  function fsBool(o, k) {
    return Boolean(o && o[k] && o[k].booleanValue);
  }

  function fromFirestoreDoc(doc) {
    var f = doc.fields || {};
    var arr = function (k) {
      return (f[k] && f[k].arrayValue && f[k].arrayValue.values) || [];
    };
    return {
      title: fsStr(f, 'title') || 'Trip Plan',
      destination: fsStr(f, 'destination'),
      startDate: fsStr(f, 'startDate'),
      endDate: fsStr(f, 'endDate'),
      numDays: Math.max(1, fsNum(f, 'numDays') || 1),
      travelers: Math.max(1, fsNum(f, 'travelers') || 1),
      budgetTarget: fsNum(f, 'budgetTarget'),
      currency: fsStr(f, 'currency') || 'INR',
      stops: arr('stops').map(function (v) {
        var sf = (v.mapValue && v.mapValue.fields) || {};
        return { d: fsNum(sf, 'd') || 1, f: fsStr(sf, 'f'), p: fsStr(sf, 'p'), t: fsStr(sf, 't'), h: fsNum(sf, 'h'), km: fsNum(sf, 'km'), m: fsNum(sf, 'm'), c: fsNum(sf, 'c'), n: fsStr(sf, 'n') };
      }),
      stays: arr('stays').map(function (v) {
        var sf = (v.mapValue && v.mapValue.fields) || {};
        return { n: fsStr(sf, 'n'), ci: fsStr(sf, 'ci'), co: fsStr(sf, 'co'), c: fsNum(sf, 'c'), nt: fsStr(sf, 'nt') };
      }),
      transports: arr('transports').map(function (v) {
        var sf = (v.mapValue && v.mapValue.fields) || {};
        return { md: fsStr(sf, 'md'), t: fsStr(sf, 't'), f: fsStr(sf, 'f'), to: fsStr(sf, 'to'), dt: fsStr(sf, 'dt'), c: fsNum(sf, 'c') };
      }),
      checklist: arr('checklist').map(function (v) {
        var sf = (v.mapValue && v.mapValue.fields) || {};
        return { id: fsStr(sf, 'id'), t: fsStr(sf, 't'), p: fsBool(sf, 'p') };
      }),
    };
  }

  function saveLocal() {
    try { localStorage.setItem(localKey, JSON.stringify(state)); } catch {}
  }

  function scheduleChecklistPatch() {
    saveLocal();
    if (!shortId) return;
    if (syncTimer) clearTimeout(syncTimer);
    setStatus('busy', 'Syncing checklist...');
    syncTimer = setTimeout(function () {
      var body = {
        fields: {
          checklist: {
            arrayValue: {
              values: state.checklist.slice(0, 60).map(function (c) {
                return {
                  mapValue: {
                    fields: {
                      id: { stringValue: String(c.id || '') },
                      t: { stringValue: String(c.t || '').slice(0, 120) },
                      p: { booleanValue: Boolean(c.p) },
                    },
                  },
                };
              }),
            },
          },
          updatedAt: { stringValue: new Date().toISOString() },
        },
      };
      fetch(
        FIRESTORE_BASE + encodeURIComponent(shortId) + '?updateMask.fieldPaths=checklist&updateMask.fieldPaths=updatedAt',
        { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      )
        .then(function (r) {
          if (r.ok) setStatus('ok', 'Live checklist synced');
          else setStatus('err', 'Offline — saved locally');
        })
        .catch(function () {
          setStatus('err', 'Offline — saved locally');
        });
    }, 450);
  }

  function render() {
    document.title = state.title + ' — Orbit Hub';
    titleEl.textContent = state.title;
    if (state.destination) {
      destEl.textContent = state.destination;
      destEl.style.display = 'inline-block';
    }
    var waText =
      '🗺️ *' + state.title + '* (' + state.numDays + 'd in ' + (state.destination || 'Trip') + ')\n' +
      state.stops.length + ' timed stops with routes, open/close hours & live packing checklist:\n' +
      window.location.href;
    waBtn.href = 'https://wa.me/?text=' + encodeURIComponent(waText);

    if (state.stops.length === 0 && state.checklist.length === 0 && state.stays.length === 0) {
      kpisEl.style.display = 'none';
      itinRoot.innerHTML = '<div class="empty">No trip details found in this link yet.</div>';
      metaRoot.innerHTML = '';
      chkRoot.innerHTML = '';
      return;
    }

    kpisEl.style.display = 'grid';
    kpiDays.textContent = state.numDays + 'd / ' + Math.max(0, state.numDays - 1) + 'n';
    kpiPax.textContent = state.travelers + ' pax';
    kpiBudget.textContent = money(state.budgetTarget);

    // Day-by-Day Itinerary
    var dayNums = {};
    state.stops.forEach(function (s) { dayNums[s.d || 1] = true; });
    var sortedDays = Object.keys(dayNums).map(Number).sort(function (a, b) { return a - b; });
    itinRoot.innerHTML = '';

    sortedDays.forEach(function (day) {
      var card = document.createElement('div');
      card.className = 'day-card';
      var dt = document.createElement('div');
      dt.className = 'day-title';
      dt.textContent = 'Day ' + day;
      card.appendChild(dt);

      state.stops.filter(function (s) { return (s.d || 1) === day; }).forEach(function (s) {
        var row = document.createElement('div');
        row.className = 'stop';
        var head = document.createElement('div');
        head.className = 'stop-head';
        var left = document.createElement('div');
        var timeSpan = document.createElement('span');
        timeSpan.className = 'stop-time';
        timeSpan.textContent = (s.t || '') + (s.t ? '  ' : '');
        var nameSpan = document.createElement('span');
        nameSpan.className = 'stop-name';
        nameSpan.textContent = s.p;
        left.appendChild(timeSpan);
        left.appendChild(nameSpan);

        var mapsLink = document.createElement('a');
        mapsLink.className = 'stop-link';
        mapsLink.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.p + (state.destination ? ', ' + state.destination : ''));
        mapsLink.target = '_blank';
        mapsLink.rel = 'noreferrer';
        mapsLink.textContent = 'Maps ↗';
        head.appendChild(left);
        head.appendChild(mapsLink);
        row.appendChild(head);

        if (s.f || s.km > 0 || s.c > 0) {
          var route = document.createElement('div');
          route.className = 'stop-route';
          var parts = [];
          if (s.f) parts.push(s.f + ' → ' + s.p);
          if (s.km > 0) parts.push(s.km + ' km');
          if (s.m > 0) parts.push(s.m + ' min');
          if (s.c > 0) parts.push('Est ' + money(s.c));
          route.textContent = parts.join(' · ');
          row.appendChild(route);
        }
        if (s.n) {
          var hrs = document.createElement('div');
          hrs.className = 'stop-hours';
          hrs.textContent = s.n;
          row.appendChild(hrs);
        }
        card.appendChild(row);
      });
      itinRoot.appendChild(card);
    });

    // Stays & Transport
    metaRoot.innerHTML = '';
    if (state.stays.length > 0 || state.transports.length > 0) {
      var grid = document.createElement('div');
      grid.className = 'meta-grid';
      state.stays.forEach(function (st) {
        var box = document.createElement('div');
        box.className = 'meta-item';
        var b = document.createElement('strong');
        b.textContent = '🏨 ' + st.n;
        var sp = document.createElement('span');
        sp.textContent = (st.ci && st.co ? st.ci + ' → ' + st.co + ' · ' : '') + (st.c > 0 ? money(st.c) : '') + (st.nt ? ' · ' + st.nt : '');
        box.appendChild(b);
        box.appendChild(sp);
        grid.appendChild(box);
      });
      state.transports.forEach(function (tr) {
        var box = document.createElement('div');
        box.className = 'meta-item';
        var b = document.createElement('strong');
        b.textContent = '🚗 ' + (tr.t || tr.f + ' → ' + tr.to);
        var sp = document.createElement('span');
        sp.textContent = (tr.md ? tr.md.toUpperCase() + ' · ' : '') + (tr.dt ? tr.dt + ' · ' : '') + (tr.c > 0 ? money(tr.c) : '');
        box.appendChild(b);
        box.appendChild(sp);
        grid.appendChild(box);
      });
      metaRoot.appendChild(grid);
    }

    // Shared Packing Checklist
    chkRoot.innerHTML = '';
    if (state.checklist.length > 0) {
      var card = document.createElement('div');
      card.className = 'day-card';
      var packedCount = state.checklist.filter(function (c) { return c.p; }).length;
      var head = document.createElement('div');
      head.className = 'day-title';
      head.textContent = 'Shared Packing Checklist (' + packedCount + '/' + state.checklist.length + ')';
      card.appendChild(head);
      state.checklist.forEach(function (item, idx) {
        var row = document.createElement('div');
        row.className = 'chk-row' + (item.p ? ' done' : '');
        var box = document.createElement('div');
        box.className = 'chk-box';
        box.textContent = item.p ? '✓' : '';
        var txt = document.createElement('div');
        txt.className = 'chk-txt';
        txt.textContent = item.t;
        row.appendChild(box);
        row.appendChild(txt);
        row.addEventListener('click', function () {
          state.checklist[idx].p = !state.checklist[idx].p;
          scheduleChecklistPatch();
          render();
        });
        card.appendChild(row);
      });
      chkRoot.appendChild(card);
    }
  }

  copyBtn.addEventListener('click', function () {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(window.location.href).then(function () {
        copyBtn.textContent = 'Copied!';
        setTimeout(function () { copyBtn.textContent = 'Copy Link'; }, 1600);
      });
    }
  });

  function b64UrlToBytes(token) {
    var b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function loadInitial() {
    try {
      var cached = localStorage.getItem(localKey);
      if (cached) {
        var cp = JSON.parse(cached);
        if (cp && Array.isArray(cp.stops)) state = cp;
      }
    } catch {}

    if (shortId) {
      render();
      setStatus('busy', 'Loading live trip...');
      fetch(FIRESTORE_BASE + encodeURIComponent(shortId), { cache: 'no-store' })
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function (doc) {
          state = fromFirestoreDoc(doc);
          saveLocal();
          setStatus('ok', 'Live shared link');
          render();
        })
        .catch(function (err) {
          setStatus('err', state.stops.length > 0 ? 'Offline — cached copy' : 'Trip unavailable (' + (err.message || 'error') + ')');
          render();
        });
      return;
    }

    if (compToken && typeof DecompressionStream !== 'undefined') {
      try {
        var ds = new DecompressionStream('deflate-raw');
        var writer = ds.writable.getWriter();
        writer.write(b64UrlToBytes(compToken));
        writer.close();
        new Response(ds.readable).text().then(function (txt) {
          state = JSON.parse(txt);
          saveLocal();
          setStatus('ok', 'Offline share link');
          render();
        }).catch(function () {
          setStatus('err', 'Invalid trip link');
          render();
        });
        return;
      } catch {}
    }

    if (rawToken) {
      try {
        state = JSON.parse(new TextDecoder().decode(b64UrlToBytes(rawToken)));
        saveLocal();
        setStatus('ok', 'Offline share link');
      } catch {
        setStatus('err', 'Invalid trip link');
      }
    } else {
      setStatus('ok', 'Open a shared link from Orbit Hub');
    }
    render();
  }

  loadInitial();
})();
