(function () {
  var FIRESTORE_DOC_BASE =
    'https://firestore.googleapis.com/v1/projects/orbit-hub-66a1c/databases/(default)/documents/sharedShopLists/';
  var UNITS = [
    ['', 'Unit'],
    ['kg', 'kg'],
    ['g', 'g'],
    ['L', 'L'],
    ['ml', 'ml'],
    ['nos', 'nos'],
    ['pkt', 'pkt'],
    ['doz', 'doz'],
    ['btl', 'btl'],
    ['box', 'box'],
    ['bag', 'bag'],
  ];
  var CURRENCY_SYM = {
    INR: '₹',
    USD: '$',
    EUR: '€',
    GBP: '£',
    AED: 'AED ',
    SGD: 'S$',
    JPY: '¥',
    CAD: 'C$',
    AUD: 'A$',
  };

  function hashKey(str) {
    // Dual FNV-1a 32-bit hash over the ENTIRE token so two lists never collide!
    var h1 = 2166136261;
    var h2 = 16777619;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 16777619);
      h2 ^= c + i;
      h2 = Math.imul(h2, 2246822519);
    }
    return ((h1 >>> 0).toString(36) + '_' + (h2 >>> 0).toString(36) + '_' + str.length);
  }

  var shortId = '';
  var compToken = '';
  var rawToken = '';
  var storageKey = 'orbit_shop_empty';

  function refreshHashContext() {
    var hash = window.location.hash || '';
    var shortMatch = hash.match(/[#&?]s=([A-Za-z0-9_-]{8,16})/);
    var compMatch = hash.match(/[#&?]z=([A-Za-z0-9\-_]+)/);
    var rawMatch = hash.match(/[#&?]list=([A-Za-z0-9\-_]+)/);
    shortId = shortMatch ? shortMatch[1] : '';
    compToken = compMatch ? compMatch[1] : '';
    rawToken = rawMatch ? rawMatch[1] : '';
    storageKey = shortId
      ? 'orbit_shop_s_' + shortId
      : compToken
      ? 'orbit_shop_z_' + hashKey(compToken)
      : rawToken
      ? 'orbit_shop_l_' + hashKey(rawToken)
      : 'orbit_shop_empty';
  }
  refreshHashContext();

  var titleEl = document.getElementById('list-title');
  var syncDot = document.getElementById('sync-dot');
  var syncStatus = document.getElementById('sync-status');
  var progressLabel = document.getElementById('progress-label');
  var remainingLabel = document.getElementById('remaining-label');
  var spentTotalEl = document.getElementById('spent-total');
  var estTotalEl = document.getElementById('est-total');
  var progressBar = document.getElementById('progress-bar');
  var searchEl = document.getElementById('search-in');
  var catEl = document.getElementById('cat-filter');
  var resetBtn = document.getElementById('reset-checks-btn');
  var refreshBtn = document.getElementById('refresh-btn');
  var waBtn = document.getElementById('wa-btn');
  var copyBtn = document.getElementById('copy-btn');
  var addForm = document.getElementById('add-form');
  var newNameEl = document.getElementById('new-name');
  var newQtyEl = document.getElementById('new-qty');
  var newUnitEl = document.getElementById('new-unit');
  var newCatEl = document.getElementById('new-cat');
  var newPriceEl = document.getElementById('new-price');
  var newBoughtEl = document.getElementById('new-bought');
  var toBuyHead = document.getElementById('to-buy-head');
  var toBuyListEl = document.getElementById('to-buy-list');
  var purchasedSec = document.getElementById('purchased-section');
  var purchasedHead = document.getElementById('purchased-head');
  var purchasedListEl = document.getElementById('purchased-list');
  var togglePurchasedBtn = document.getElementById('toggle-purchased-btn');
  var privacyNote = document.getElementById('privacy-note');

  var state = {
    title: 'Shopping List',
    currency: 'INR',
    createdAt: '',
    items: [],
    cat: 'ALL',
    search: '',
    hidePurchased: false,
  };
  var syncTimer = null;

  function sym() {
    return CURRENCY_SYM[state.currency] || state.currency + ' ';
  }

  function formatAmt(n) {
    var val = Number(n) || 0;
    return sym() + val.toLocaleString(state.currency === 'INR' ? 'en-IN' : 'en-US', { maximumFractionDigits: 2 });
  }

  function setSyncUi(kind, msg) {
    syncDot.className = 'dot ' + (kind || '');
    syncStatus.textContent = msg;
  }

  function parseQtyFallback(raw) {
    var t = String(raw || '').trim();
    if (!t) return { qv: undefined, qu: '' };
    var m = t.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?$/);
    if (!m) return { qv: undefined, qu: '' };
    var u = (m[2] || '').toLowerCase();
    var map = { kg: 'kg', kgs: 'kg', g: 'g', gm: 'g', grm: 'g', l: 'L', ltr: 'L', ml: 'ml', nos: 'nos', no: 'nos', number: 'nos', pkt: 'pkt', pck: 'pkt', packet: 'pkt', doz: 'doz', dozen: 'doz', btl: 'btl', box: 'box', bag: 'bag' };
    return { qv: Number(m[1]), qu: map[u] || '' };
  }

  function fmtQty(qv, qu, fallback) {
    if (qv !== undefined && isFinite(qv) && qv > 0) {
      var s = Math.floor(qv) === qv ? String(qv) : String(Number(qv.toFixed(3)));
      return qu ? s + ' ' + qu : s;
    }
    return fallback || '';
  }

  function fromFirestoreItem(fv) {
    var f = (fv && fv.mapValue && fv.mapValue.fields) || {};
    var str = function (k) { return f[k] && f[k].stringValue !== undefined ? f[k].stringValue : ''; };
    var num = function (k) {
      if (!f[k]) return undefined;
      if (f[k].doubleValue !== undefined) return Number(f[k].doubleValue);
      if (f[k].integerValue !== undefined) return Number(f[k].integerValue);
      return undefined;
    };
    var bool = function (k) { return Boolean(f[k] && f[k].booleanValue); };
    var q = str('q');
    var qv = num('qv');
    var qu = str('qu');
    if (qv === undefined && q) {
      var pq = parseQtyFallback(q);
      qv = pq.qv;
      if (!qu) qu = pq.qu;
    }
    return {
      id: str('id') || 'it_' + Math.random().toString(36).slice(2, 8),
      n: str('n'),
      q: q,
      qv: qv,
      qu: qu,
      c: str('c') || 'Food',
      p: num('p'),
      d: bool('d'),
    };
  }

  function toFirestoreItem(it) {
    var fields = {
      id: { stringValue: String(it.id || '') },
      n: { stringValue: String(it.n || '').slice(0, 120) },
      q: { stringValue: fmtQty(it.qv, it.qu, it.q).slice(0, 40) },
      c: { stringValue: String(it.c || 'Food').slice(0, 40) },
      d: { booleanValue: Boolean(it.d) },
    };
    if (it.qv !== undefined && isFinite(it.qv) && it.qv >= 0) {
      fields.qv = { doubleValue: Number(it.qv) };
    }
    if (it.qu) {
      fields.qu = { stringValue: String(it.qu).slice(0, 12) };
    }
    if (it.p !== undefined && isFinite(it.p) && it.p > 0) {
      fields.p = { doubleValue: Number(it.p) };
    }
    return { mapValue: { fields: fields } };
  }

  function saveLocal() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ title: state.title, currency: state.currency, createdAt: state.createdAt, items: state.items })
      );
    } catch {}
  }

  function scheduleCloudPatch() {
    saveLocal();
    if (!shortId) return;
    if (syncTimer) clearTimeout(syncTimer);
    setSyncUi('busy', 'Syncing...');
    syncTimer = setTimeout(function () {
      var body = {
        fields: {
          items: { arrayValue: { values: state.items.slice(0, 250).map(toFirestoreItem) } },
          updatedAt: { stringValue: new Date().toISOString() },
        },
      };
      fetch(
        FIRESTORE_DOC_BASE + encodeURIComponent(shortId) + '?updateMask.fieldPaths=items&updateMask.fieldPaths=updatedAt',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      )
        .then(function (res) {
          if (res.ok) setSyncUi('ok', 'Synced live to Orbit Hub');
          else setSyncUi('err', 'Sync error (' + res.status + ') — saved locally');
        })
        .catch(function () {
          setSyncUi('err', 'Offline — saved on phone');
        });
    }, 650);
  }

  function b64UrlToBytes(token) {
    var b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function normalizeDecodedItems(arr) {
    return (arr || []).map(function (it, idx) {
      var q = String(it.q || '');
      var pq = parseQtyFallback(q);
      return {
        id: it.id || 'u_' + idx + '_' + hashKey(String(it.n || '')).slice(0, 6),
        n: String(it.n || ''),
        q: q,
        qv: pq.qv,
        qu: pq.qu,
        c: String(it.c || 'Food'),
        p: it.p !== undefined ? Number(it.p) : undefined,
        d: Boolean(it.d),
      };
    });
  }

  function loadInitial() {
    // 1) Try localStorage cache first for instant paint
    try {
      var cached = localStorage.getItem(storageKey);
      if (cached) {
        var cp = JSON.parse(cached);
        if (cp && Array.isArray(cp.items)) {
          state.title = cp.title || state.title;
          state.currency = cp.currency || 'INR';
          state.createdAt = cp.createdAt || '';
          state.items = cp.items;
        }
      }
    } catch {}

    // 2) Short-link mode: pull live state from Firestore REST
    if (shortId) {
      if (refreshBtn) refreshBtn.style.display = 'inline-block';
      rebuildCategories();
      render();
      fetchLiveList(false);
      return;
    }

    if (refreshBtn) refreshBtn.style.display = 'none';

    privacyNote.textContent = 'Offline link — all changes stay private on this phone.';
    setSyncUi('ok', 'Saved on this phone (offline link)');

    if (state.items.length > 0) {
      rebuildCategories();
      render();
      return;
    }

    // 3) Compressed hash mode (#z=)
    if (compToken && typeof DecompressionStream !== 'undefined') {
      try {
        var bytes = b64UrlToBytes(compToken);
        var ds = new DecompressionStream('deflate-raw');
        var writer = ds.writable.getWriter();
        writer.write(bytes);
        writer.close();
        new Response(ds.readable)
          .text()
          .then(function (txt) {
            var p = JSON.parse(txt);
            state.title = p.title || 'Shopping List';
            state.currency = p.currency || 'INR';
            state.createdAt = p.createdAt || '';
            state.items = normalizeDecodedItems(p.items);
            saveLocal();
            rebuildCategories();
            render();
          })
          .catch(function (err) {
            setSyncUi('err', 'Could not decode compact link (' + (err && err.message ? err.message : 'invalid') + ')');
            render();
          });
        return;
      } catch {}
    }

    // 4) Legacy raw base64url mode (#list=)
    if (rawToken) {
      try {
        var json = new TextDecoder().decode(b64UrlToBytes(rawToken));
        var lp = JSON.parse(json);
        if (lp && Array.isArray(lp.items)) {
          state.title = lp.title || 'Shopping List';
          state.currency = lp.currency || 'INR';
          state.createdAt = lp.createdAt || '';
          state.items = normalizeDecodedItems(lp.items);
          saveLocal();
        }
      } catch {}
    }

    rebuildCategories();
    render();
  }

  function rebuildCategories() {
    var cats = {};
    state.items.forEach(function (it) { if (it.c) cats[it.c] = true; });
    var curr = state.cat;
    catEl.innerHTML = '<option value="ALL">All Categories</option>';
    Object.keys(cats).sort().forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      catEl.appendChild(opt);
    });
    catEl.value = cats[curr] ? curr : 'ALL';
    state.cat = catEl.value;
  }

  function buildRow(item, idx) {
    var row = document.createElement('div');
    row.className = 'row' + (item.d ? ' done' : '');

    var top = document.createElement('div');
    top.className = 'row-top';

    var chk = document.createElement('button');
    chk.type = 'button';
    chk.className = 'check';
    chk.setAttribute('aria-label', item.d ? 'Mark unpurchased' : 'Mark purchased');
    chk.textContent = item.d ? '✓' : '';

    var info = document.createElement('div');
    info.className = 'info';
    var name = document.createElement('div');
    name.className = 'name';
    name.textContent = item.n;
    var cat = document.createElement('div');
    cat.className = 'cat';
    cat.textContent = item.c || 'Food';
    info.appendChild(name);
    info.appendChild(cat);

    var toggleDone = function () {
      state.items[idx].d = !state.items[idx].d;
      scheduleCloudPatch();
      render();
    };
    chk.addEventListener('click', toggleDone);
    info.addEventListener('click', toggleDone);

    top.appendChild(chk);
    top.appendChild(info);
    row.appendChild(top);

    // Inline Quantity + Unit + Price row
    var edits = document.createElement('div');
    edits.className = 'row-edits';

    var qtyIn = document.createElement('input');
    qtyIn.type = 'number';
    qtyIn.min = '0';
    qtyIn.step = 'any';
    qtyIn.placeholder = 'Qty';
    qtyIn.value = item.qv !== undefined && isFinite(item.qv) ? String(item.qv) : '';
    qtyIn.addEventListener('input', function () {
      var val = qtyIn.value === '' ? undefined : Number(qtyIn.value);
      state.items[idx].qv = val;
      state.items[idx].q = fmtQty(val, state.items[idx].qu || '');
      scheduleCloudPatch();
    });

    var unitSel = document.createElement('select');
    UNITS.forEach(function (u) {
      var opt = document.createElement('option');
      opt.value = u[0];
      opt.textContent = u[1];
      unitSel.appendChild(opt);
    });
    unitSel.value = item.qu || '';
    unitSel.addEventListener('change', function () {
      state.items[idx].qu = unitSel.value;
      state.items[idx].q = fmtQty(state.items[idx].qv, unitSel.value);
      scheduleCloudPatch();
    });

    var priceWrap = document.createElement('div');
    priceWrap.className = 'price-wrap';
    var symSpan = document.createElement('span');
    symSpan.textContent = sym();
    var priceIn = document.createElement('input');
    priceIn.type = 'number';
    priceIn.min = '0';
    priceIn.step = 'any';
    priceIn.placeholder = 'Price';
    priceIn.value = item.p !== undefined && item.p > 0 ? String(item.p) : '';
    priceIn.addEventListener('input', function () {
      var pVal = priceIn.value === '' ? undefined : Number(priceIn.value);
      state.items[idx].p = pVal && pVal > 0 ? pVal : undefined;
      updateStatsOnly();
      scheduleCloudPatch();
    });
    priceWrap.appendChild(symSpan);
    priceWrap.appendChild(priceIn);

    edits.appendChild(qtyIn);
    edits.appendChild(unitSel);
    edits.appendChild(priceWrap);
    row.appendChild(edits);
    return row;
  }

  function updateStatsOnly() {
    var total = state.items.length;
    var doneCount = 0;
    var spent = 0;
    var pricedAll = 0;
    state.items.forEach(function (it) {
      if (it.p && it.p > 0) pricedAll += Number(it.p);
      if (it.d) {
        doneCount++;
        if (it.p && it.p > 0) spent += Number(it.p);
      }
    });
    var pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
    progressLabel.textContent = doneCount + ' / ' + total;
    remainingLabel.textContent = Math.max(0, total - doneCount) + ' left to buy';
    spentTotalEl.textContent = formatAmt(spent);
    estTotalEl.textContent = 'Priced list: ' + formatAmt(pricedAll);
    progressBar.style.width = pct + '%';
  }

  function render() {
    titleEl.textContent = state.title;
    if (waBtn) {
      var remaining = state.items.filter(function (i) { return !i.d; }).length;
      waBtn.href =
        'https://wa.me/?text=' +
        encodeURIComponent(
          '🛒 *' + state.title + '* (' + remaining + ' items left to buy) — tick items live with no signup:\n' + window.location.href
        );
    }
    updateStatsOnly();

    var q = (state.search || '').trim().toLowerCase();
    var toBuy = [];
    var purchased = [];

    state.items.forEach(function (item, idx) {
      if (state.cat !== 'ALL' && item.c !== state.cat) return;
      if (q && (item.n + ' ' + item.c).toLowerCase().indexOf(q) === -1) return;
      if (item.d) purchased.push({ item: item, idx: idx });
      else toBuy.push({ item: item, idx: idx });
    });

    toBuyHead.textContent = 'To Buy (' + toBuy.length + ')';
    toBuyListEl.innerHTML = '';
    if (toBuy.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = state.items.length === 0 ? 'List is empty — add an item above!' : 'All caught up! Everything is purchased.';
      toBuyListEl.appendChild(empty);
    } else {
      toBuy.forEach(function (e) { toBuyListEl.appendChild(buildRow(e.item, e.idx)); });
    }

    if (purchased.length > 0) {
      purchasedSec.style.display = 'block';
      purchasedHead.textContent = 'Purchased (' + purchased.length + ')';
      togglePurchasedBtn.textContent = state.hidePurchased ? 'Show' : 'Hide';
      purchasedListEl.style.display = state.hidePurchased ? 'none' : 'block';
      purchasedListEl.innerHTML = '';
      purchased.forEach(function (e) { purchasedListEl.appendChild(buildRow(e.item, e.idx)); });
    } else {
      purchasedSec.style.display = 'none';
    }
  }

  searchEl.addEventListener('input', function () {
    state.search = searchEl.value;
    render();
  });

  catEl.addEventListener('change', function () {
    state.cat = catEl.value;
    render();
  });

  togglePurchasedBtn.addEventListener('click', function () {
    state.hidePurchased = !state.hidePurchased;
    render();
  });

  resetBtn.addEventListener('click', function () {
    state.items.forEach(function (it) { it.d = false; });
    scheduleCloudPatch();
    render();
  });

  copyBtn.addEventListener('click', function () {
    var spent = 0;
    var lines = ['🛒 ' + state.title];
    state.items.forEach(function (i) {
      if (i.d && i.p) spent += Number(i.p);
      lines.push(
        (i.d ? '☑ ' : '☐ ') +
          i.n +
          (i.q ? ' (' + i.q + ')' : '') +
          (i.p ? ' — ' + formatAmt(i.p) : '')
      );
    });
    if (spent > 0) lines.push('', 'Total Spent: ' + formatAmt(spent));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lines.join('\n')).then(function () {
        copyBtn.textContent = 'Copied!';
        setTimeout(function () { copyBtn.textContent = 'Copy'; }, 1600);
      });
    }
  });

  addForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var n = (newNameEl.value || '').trim();
    if (!n) return;
    var qv = newQtyEl.value === '' ? undefined : Number(newQtyEl.value);
    var qu = newUnitEl.value || '';
    var p = newPriceEl.value === '' ? undefined : Number(newPriceEl.value);
    state.items.unshift({
      id: 'new_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
      n: n,
      qv: qv,
      qu: qu,
      q: fmtQty(qv, qu),
      c: newCatEl.value || 'Food',
      p: p && p > 0 ? p : undefined,
      d: Boolean(newBoughtEl.checked),
    });
    newNameEl.value = '';
    newQtyEl.value = '';
    newUnitEl.value = '';
    newPriceEl.value = '';
    newBoughtEl.checked = false;
    scheduleCloudPatch();
    rebuildCategories();
    render();
  });

  function fetchLiveList(isManual) {
    if (!shortId) return;
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = '...';
    }
    setSyncUi('busy', isManual ? 'Refreshing list...' : 'Loading live list...');
    fetch(FIRESTORE_DOC_BASE + encodeURIComponent(shortId), { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (doc) {
        var f = doc.fields || {};
        state.title = (f.title && f.title.stringValue) || 'Shopping List';
        state.currency = (f.currency && f.currency.stringValue) || 'INR';
        state.createdAt = (f.createdAt && f.createdAt.stringValue) || '';
        var vals = (f.items && f.items.arrayValue && f.items.arrayValue.values) || [];
        state.items = vals.map(fromFirestoreItem);
        saveLocal();
        setSyncUi('ok', isManual ? 'Refreshed just now' : 'Live sync connected');
        rebuildCategories();
        render();
      })
      .catch(function (err) {
        var reason = err && err.message ? ' (' + err.message + ')' : '';
        setSyncUi('err', state.items.length > 0 ? 'Offline — showing saved list' : 'List unavailable' + reason);
        rebuildCategories();
        render();
      })
      .finally(function () {
        if (refreshBtn) {
          refreshBtn.disabled = false;
          refreshBtn.textContent = 'Refresh';
        }
      });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', function () {
      if (syncTimer) {
        clearTimeout(syncTimer);
        syncTimer = null;
      }
      fetchLiveList(true);
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && shortId && !syncTimer) {
      fetchLiveList(false);
    }
  });

  window.addEventListener('hashchange', function () {
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    state.items = [];
    state.cat = 'ALL';
    state.search = '';
    searchEl.value = '';
    refreshHashContext();
    loadInitial();
  });

  loadInitial();
})();
