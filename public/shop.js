(function () {
  var hash = window.location.hash || '';
  var match = hash.match(/list=([A-Za-z0-9\-_]+)/);
  var rawToken = match ? match[1] : '';
  var storageKey = rawToken ? 'orbit_shop_' + rawToken.slice(0, 32) : 'orbit_shop_empty';

  var titleEl = document.getElementById('list-title');
  var dateEl = document.getElementById('list-date');
  var listEl = document.getElementById('items-list');
  var catEl = document.getElementById('cat-filter');
  var hideBtn = document.getElementById('hide-done-btn');
  var resetBtn = document.getElementById('reset-checks-btn');
  var copyBtn = document.getElementById('copy-btn');
  var addForm = document.getElementById('add-form');
  var newNameEl = document.getElementById('new-name');
  var newQtyEl = document.getElementById('new-qty');
  var progressLabel = document.getElementById('progress-label');
  var progressPct = document.getElementById('progress-pct');
  var progressBar = document.getElementById('progress-bar');

  var state = { title: 'Shopping Checklist', createdAt: '', items: [], hideDone: false, cat: 'ALL' };

  function decodePayload(token) {
    if (!token) return null;
    try {
      var b64 = token.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var json = new TextDecoder().decode(bytes);
      var parsed = JSON.parse(json);
      if (!parsed || !Array.isArray(parsed.items)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function loadState() {
    try {
      var saved = localStorage.getItem(storageKey);
      if (saved) {
        var parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.items)) {
          state.title = parsed.title || state.title;
          state.createdAt = parsed.createdAt || '';
          state.items = parsed.items;
          return;
        }
      }
    } catch {}
    var decoded = decodePayload(rawToken);
    if (decoded) {
      state.title = decoded.title || 'Shopping Checklist';
      state.createdAt = decoded.createdAt || '';
      state.items = decoded.items.map(function (it) {
        return { n: String(it.n || ''), q: String(it.q || ''), c: String(it.c || 'Food'), d: it.d ? 1 : 0 };
      });
      saveState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ title: state.title, createdAt: state.createdAt, items: state.items })
      );
    } catch {}
  }

  function rebuildCategories() {
    var cats = {};
    state.items.forEach(function (it) {
      if (it.c) cats[it.c] = true;
    });
    var curr = state.cat;
    catEl.innerHTML = '<option value="ALL">All Categories</option>';
    Object.keys(cats)
      .sort()
      .forEach(function (c) {
        var opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        catEl.appendChild(opt);
      });
    catEl.value = cats[curr] ? curr : 'ALL';
    state.cat = catEl.value;
  }

  function render() {
    titleEl.textContent = state.title;
    dateEl.textContent = state.createdAt
      ? 'Created ' + state.createdAt + ' · Saved privately on this device'
      : 'Saved privately on this device';

    var total = state.items.length;
    var doneCount = state.items.filter(function (i) { return Boolean(i.d); }).length;
    var pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
    progressLabel.textContent = doneCount + ' / ' + total + ' purchased';
    progressPct.textContent = pct + '%';
    progressBar.style.width = pct + '%';

    hideBtn.classList.toggle('active', state.hideDone);
    hideBtn.textContent = state.hideDone ? 'Show All' : 'Hide Purchased';

    var visible = state.items
      .map(function (item, idx) { return { item: item, idx: idx }; })
      .filter(function (entry) {
        if (state.hideDone && entry.item.d) return false;
        if (state.cat !== 'ALL' && entry.item.c !== state.cat) return false;
        return true;
      });

    listEl.innerHTML = '';
    if (visible.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = total === 0
        ? 'No items in this link yet. Add one above or generate a fresh link from Orbit Hub.'
        : 'All visible items are checked off!';
      listEl.appendChild(empty);
      return;
    }

    visible.forEach(function (entry) {
      var it = entry.item;
      var row = document.createElement('div');
      row.className = 'row' + (it.d ? ' done' : '');
      row.setAttribute('role', 'checkbox');
      row.setAttribute('aria-checked', it.d ? 'true' : 'false');

      var check = document.createElement('div');
      check.className = 'check';
      check.textContent = it.d ? '✓' : '';

      var info = document.createElement('div');
      info.className = 'info';

      var name = document.createElement('div');
      name.className = 'name';
      name.textContent = it.n;

      var meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = it.c || 'Food';

      info.appendChild(name);
      info.appendChild(meta);
      row.appendChild(check);
      row.appendChild(info);

      if (it.q) {
        var pill = document.createElement('div');
        pill.className = 'qty-pill';
        pill.textContent = it.q;
        row.appendChild(pill);
      }

      row.addEventListener('click', function () {
        state.items[entry.idx].d = state.items[entry.idx].d ? 0 : 1;
        saveState();
        render();
      });

      listEl.appendChild(row);
    });
  }

  catEl.addEventListener('change', function () {
    state.cat = catEl.value;
    render();
  });

  hideBtn.addEventListener('click', function () {
    state.hideDone = !state.hideDone;
    render();
  });

  resetBtn.addEventListener('click', function () {
    state.items.forEach(function (i) { i.d = 0; });
    saveState();
    render();
  });

  copyBtn.addEventListener('click', function () {
    var lines = ['🛒 ' + state.title];
    state.items.forEach(function (i) {
      lines.push((i.d ? '☑ ' : '☐ ') + i.n + (i.q ? ' (' + i.q + ')' : ''));
    });
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lines.join('\n')).then(function () {
        copyBtn.textContent = 'Copied!';
        setTimeout(function () { copyBtn.textContent = 'Copy'; }, 1800);
      });
    }
  });

  addForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var n = (newNameEl.value || '').trim();
    if (!n) return;
    state.items.unshift({ n: n, q: (newQtyEl.value || '').trim(), c: state.cat !== 'ALL' ? state.cat : 'Food', d: 0 });
    newNameEl.value = '';
    newQtyEl.value = '';
    saveState();
    rebuildCategories();
    render();
  });

  loadState();
  rebuildCategories();
  render();
})();
