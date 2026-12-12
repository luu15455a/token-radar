/* Token Radar's page: board, detail view, live tokens, method and a model sandbox.
   All data comes from data.js (window.RADAR). No fetch, no network, no framework.
   Hash routing, so a view can be opened directly: #detail=<slug> opens a protocol,
   #cat=<category> filters the board to that category. */
(function () {
  'use strict';
  var D = window.RADAR;
  var panel = document.getElementById('panel');
  var detailEl = document.getElementById('detail');
  var methodEl = document.getElementById('method');
  var controlsEl = document.getElementById('controls');
  var countEl = document.getElementById('count');
  var qEl = document.getElementById('q');
  var catEl = document.getElementById('cat');
  var chainEl = document.getElementById('chain');
  var sortEl = document.getElementById('sort');
  var watchEl = document.getElementById('watch');
  var growingEl = document.getElementById('growing');
  var minTvlEl = document.getElementById('mintvl');

  if (!D || !Array.isArray(D.rows)) {
    panel.innerHTML = '<div class="empty"><h2>No data</h2><p>The dashboard needs data.js beside it.</p></div>';
    return;
  }

  var watchlist = {};
  (D.watchlist_slugs || []).forEach(function (s) { watchlist[s] = true; });

  var state = { tab: 'board', q: '', cat: '', chain: '', watch: false, growing: false, minTvl: 0, sort: 'implied', detail: null, gw: 0.5, scale: 1 };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function moneyFull(n) {
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function pct(n) {
    if (n == null) return '—';
    var s = (n > 0 ? '+' : '') + n.toFixed(2) + '%';
    return '<span class="' + (n >= 0 ? 'pos' : 'neg') + '">' + s + '</span>';
  }
  function ageLabel(days) {
    if (days == null) return 'unknown';
    if (days < 30) return days + 'd';
    if (days < 365) return Math.round(days / 30) + 'mo';
    return (days / 365).toFixed(1) + 'y';
  }
  function growthPctOf(r) {
    return ((r.growth_multiplier - 1) / 0.5) * 100;
  }
  function impliedOf(r, gw, scale) {
    var mult = Math.min(1.5, Math.max(0.03, r.comparable_multiple * scale));
    var growth = 1 + (growthPctOf(r) / 100) * gw;
    return Math.max(1, Math.round(r.tvl_usd * mult * growth * r.maturity_multiplier * r.breadth_multiplier));
  }
  function signalBand(s) { return s >= 60 ? 'strong' : s >= 40 ? 'fair' : 'weak'; }

  // ---- header facts -------------------------------------------------------
  document.getElementById('snapshot-meta').textContent =
    D.source_label + ' · ' + D.rows.length + ' rows · as of ' + D.as_of;
  var stats = document.getElementById('stats');
  stats.innerHTML = [
    ['Tracked protocols', String(D.protocols_tracked)],
    ['Record no token', String(D.pretoken_size) + ' · ' + D.excluded_size + ' products set aside'],
    ['Ranked on this board', String(D.board_size) + ' · ' + D.watchlist_size + ' watchlist'],
    ['Total implied value', money(D.total_implied_usd)],
  ].map(function (s) {
    return '<div class="stat"><b>' + esc(s[1]) + '</b><span>' + esc(s[0]) + '</span></div>';
  }).join('');

  // ---- filter options ------------------------------------------------------
  var cats = {}, chains = {};
  D.rows.forEach(function (r) {
    if (r.category) cats[r.category] = true;
    r.chains.forEach(function (c) { chains[c] = true; });
  });
  Object.keys(cats).sort().forEach(function (c) {
    var o = document.createElement('option'); o.value = c; o.textContent = c; catEl.appendChild(o);
  });
  Object.keys(chains).sort().forEach(function (c) {
    var o = document.createElement('option'); o.value = c; o.textContent = c; chainEl.appendChild(o);
  });

  // ---- filtering and sorting ----------------------------------------------
  function filtered() {
    var q = state.q.trim().toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) === -1) return false;
      if (state.watch && !watchlist[r.slug]) return false;
      if (state.growing && !(r.change_7d > 0)) return false;
      if (r.tvl_usd < state.minTvl) return false;
      if (q && r.name.toLowerCase().indexOf(q) === -1 && r.slug.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var gw = state.gw, scale = state.scale;
    var scored = rows.map(function (r) { return { r: r, v: impliedOf(r, gw, scale) }; });
    if (state.sort === 'tvl') scored.sort(function (a, b) { return b.r.tvl_usd - a.r.tvl_usd; });
    else if (state.sort === 'signal') scored.sort(function (a, b) { return b.r.signal_score - a.r.signal_score || b.v - a.v; });
    else if (state.sort === 'efficiency') scored.sort(function (a, b) { return (b.v / b.r.farm_capital_usd) - (a.v / a.r.farm_capital_usd); });
    else if (state.sort === 'growth') scored.sort(function (a, b) { return growthPctOf(b.r) - growthPctOf(a.r); });
    else if (state.sort === 'age') scored.sort(function (a, b) { return (a.r.age_days == null ? 1e9 : a.r.age_days) - (b.r.age_days == null ? 1e9 : b.r.age_days); });
    else scored.sort(function (a, b) { return b.v - a.v; });
    return scored;
  }

  function rowHtml(item, maxV) {
    var r = item.r;
    var badge = watchlist[r.slug]
      ? '<span class="badge">Watchlist</span>'
      : '<span class="badge early">Off-watchlist find</span>';
    var bar = Math.max(2, Math.round((item.v / maxV) * 100));
    return '<tr data-slug="' + esc(r.slug) + '" data-open="' + (state.detail === r.slug) + '">' +
      '<td class="rank">' + r.rank + '</td>' +
      '<td class="pname"><b>' + esc(r.name) + badge + '</b><span>' + esc(r.slug) + ' · ' + esc(r.category || 'Uncategorised') + '</span></td>' +
      '<td class="chains">' + esc(r.chains.slice(0, 3).join(', ')) + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + '</td>' +
      '<td class="num">' + money(r.tvl_usd) + '</td>' +
      '<td class="num">' + pct(r.change_7d) + '</td>' +
      '<td class="num">' + ageLabel(r.age_days) + '</td>' +
      '<td><div class="implied-cell"><span class="num">' + money(item.v) + '</span><span class="bar"><i style="width:' + bar + '%"></i></span></div></td>' +
      '<td class="num">' + r.comparable_multiple.toFixed(2) + '×</td>' +
      '<td><span class="signal ' + signalBand(r.signal_score) + '">' + r.signal_score + '</span></td></tr>';
  }

  function renderBoard() {
    var scored = filtered();
    var maxV = scored.length ? scored[0].v : 1;
    countEl.textContent = scored.length + ' of ' + D.rows.length + ' protocols';
    if (!scored.length) {
      panel.innerHTML = '<div class="empty"><h2>Nothing matches</h2><p>Loosen a filter to see the board again.</p></div>';
      return;
    }
    panel.innerHTML = '<div class="table-wrap"><table><thead><tr>' +
      '<th>#</th><th>Protocol</th><th>Chains</th><th>TVL</th><th>7d</th><th>Age</th><th>Implied value</th><th>Multiple</th><th>Signal</th>' +
      '</tr></thead><tbody>' + scored.map(function (it) { return rowHtml(it, maxV); }).join('') + '</tbody></table></div>';
    panel.querySelectorAll('tbody tr').forEach(function (tr) {
      tr.addEventListener('click', function () { openDetail(tr.getAttribute('data-slug')); });
    });
  }

  function renderLive() {
    countEl.textContent = D.live.length + ' live-token protocols, by market cap';
    panel.innerHTML = '<div class="table-wrap"><table><thead><tr>' +
      '<th>Protocol</th><th>Category</th><th>Chains</th><th>TVL</th><th>Market cap</th><th>MCap / TVL</th><th>7d</th>' +
      '</tr></thead><tbody>' + D.live.map(function (p) {
        return '<tr><td class="pname"><b>' + esc(p.name) + '</b><span>' + esc(p.slug) + '</span></td>' +
          '<td>' + esc(p.category || '—') + '</td>' +
          '<td class="chains">' + esc(p.chains.slice(0, 3).join(', ')) + '</td>' +
          '<td class="num">' + money(p.tvl_usd) + '</td>' +
          '<td class="num">' + money(p.mcap_usd) + '</td>' +
          '<td class="num">' + (p.mcap_tvl == null ? '—' : p.mcap_tvl.toFixed(2) + '×') + '</td>' +
          '<td class="num">' + pct(p.change_7d) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  // ---- detail ---------------------------------------------------------------
  function openDetail(slug) {
    state.detail = slug;
    var r = null;
    D.rows.forEach(function (x) { if (x.slug === slug) r = x; });
    if (!r) { detailEl.hidden = true; detailEl.innerHTML = ''; return; }
    var v = impliedOf(r, state.gw, state.scale);
    var gp = growthPctOf(r);
    var multNote = r.comparable_category
      ? r.comparable_multiple.toFixed(2) + '× (category median ' + r.comparable_raw_median.toFixed(2) + '×, ' + r.comparables_used + ' live in ' + esc(r.comparable_category) + ', shrunk to global ' + D.global_multiple.toFixed(2) + '×)'
      : r.comparable_multiple.toFixed(2) + '× (global median, ' + r.comparables_used + ' live priced)';
    detailEl.innerHTML =
      '<div class="detail-head"><div><h2>#' + r.rank + ' · ' + esc(r.name) + '</h2>' +
      '<p class="sub">' + esc(r.slug) + ' · ' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.join(', ')) +
      ' · tracked since ' + esc(r.listed_at || 'unknown') + ' (' + ageLabel(r.age_days) + ' old) · TVL ' + money(r.tvl_usd) + '</p></div>' +
      '<button type="button" class="close" id="detail-close">Close ×</button></div>' +
      '<div class="detail-cols"><div>' +
      '<h3>Why it is worth ' + money(v) + '</h3>' +
      '<div class="kv">' +
      '<div><span>Comparable multiple</span><b class="num">' + multNote + '</b></div>' +
      '<div><span>7-day TVL change</span><b class="num">' + pct(r.change_7d) + '</b></div>' +
      '<div><span>Growth multiplier</span><b class="num">' + r.growth_multiplier.toFixed(2) + '×</b></div>' +
      '<div><span>Maturity multiplier</span><b class="num">' + r.maturity_multiplier.toFixed(2) + '×</b></div>' +
      '<div><span>Chain breadth</span><b class="num">' + r.breadth_multiplier.toFixed(2) + '× (' + r.chains.length + ' chains)</b></div>' +
      '<div><span>Implied range (IQR)</span><b class="num">' + money(r.implied_low_usd) + ' – ' + money(r.implied_high_usd) + '</b></div>' +
      '<div><span>Signal score</span><b class="num">' + r.signal_score + ' / 100 (' + signalBand(r.signal_score) + ')</b></div>' +
      '</div>' +
      '<div class="equation">TVL ' + moneyFull(r.tvl_usd) + ' × ' + r.comparable_multiple.toFixed(4) +
      ' × ' + r.growth_multiplier.toFixed(4) + ' × ' + r.maturity_multiplier.toFixed(4) +
      ' × ' + r.breadth_multiplier.toFixed(4) + ' = ' + moneyFull(v) + '</div>' +
      '<p style="color:var(--muted);font-size:13px;margin-top:10px">Growth is the 7-day TVL change clamped to −60%…+120% (' +
      (gp >= 0 ? '+' : '') + gp.toFixed(1) + '% here). Maturity rises with age up to 3 years. ' +
      'The multiple is the category median market-cap / TVL of live tokens, winsorised to ' +
      '0.01–3× and shrunk in log space toward the global median by sample size, so a thin ' +
      'category prices from its own market without one outlier deciding the row. The range is ' +
      'the category interquartile band, shrunk the same way. Signal blends growth, maturity, ' +
      'breadth and comparable confidence — momentum, not size.</p>' +
      '</div><div><h3>Farm plan — eight steps</h3>' +
      '<p class="budget"><span>Capital $' + r.farm_capital_usd + '</span><span>Gas ≈ $' + r.farm_gas_usd + '</span><span>' + r.farm_weeks + ' weeks</span><span>' + money(r.implied_value_usd / r.farm_capital_usd) + ' implied per farm $</span></p>' +
      '<ol class="steps">' +
      r.farm_steps.map(function (s) {
        var parts = s.split(' Cost: ');
        var head = parts[0];
        var tail = parts[1] ? 'Cost: ' + parts[1] : '';
        return '<li>' + esc(head) + '<span class="cost">' + esc(tail) + '</span></li>';
      }).join('') +
      '</ol></div></div>';
    detailEl.hidden = false;
    document.getElementById('detail-close').addEventListener('click', function () {
      state.detail = null; detailEl.hidden = true; detailEl.innerHTML = ''; renderBoard(); setHash();
    });
    detailEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ---- method + sandbox -------------------------------------------------------
  function renderMethod() {
    var m = D.model;
    methodEl.innerHTML =
      '<h2>Method — model ' + esc(D.model_version) + '</h2>' +
      '<p>Implied value = TVL × comparable multiple × growth × maturity × breadth. ' +
      'Coverage first: of ' + D.protocols_tracked + ' tracked protocols, ' + D.pretoken_size +
      ' record no token; ' + D.excluded_size + ' of those are wrapped, staked or bridged ' +
      'products of a token that already trades (bridge, liquid-staking and restaking ' +
      'categories, wrapped/staked names, version pools, exchange products) and are set ' +
      'aside with the ' + D.live_priced + ' live-token protocols that price the model. ' +
      'The remaining ' + D.board_size + ' — the whole ' + D.watchlist_size + '-protocol ' +
      'watchlist plus every other rankable pre-token protocol at any size — are ranked. ' +
      'The comparable multiple is the median market-cap / TVL of the live-token protocols ' +
      'in the same category, each ratio winsorised to 0.01–3×, shrunk in log space toward ' +
      'the global median (' + D.global_multiple.toFixed(2) + '×) with weight ' + m.shrink_k +
      ' pseudo-observations, clamped to ' + m.multiple_floor + '–' + m.multiple_cap + '. ' +
      'A category with one live token therefore still prices from its own market, but ' +
      'cannot outvote the other ' + D.live_priced + '. Growth is the 7-day TVL change ' +
      'clamped to ' + m.growth_floor + '%…' + m.growth_cap + '%, weighted ' + m.growth_weight +
      '. Maturity runs from ' + m.maturity_floor + ' for a new protocol to 1.00 at ' +
      m.maturity_days + ' days. Breadth adds ' + (m.breadth_step * 100) + '% per extra ' +
      'chain, up to ' + m.breadth_max + '×. Each row also carries an interquartile implied ' +
      'range and a 0–100 signal score (growth, maturity, breadth, comparable confidence).</p>' +
      '<div class="formula">implied = tvl_usd × multiple × (1 + growth% × ' + m.growth_weight + ') × maturity × breadth</div>' +
      '<h3>Try it — move the model, watch the board</h3>' +
      '<div class="sandbox">' +
      '<label>Growth weight <output id="gw-out">' + state.gw.toFixed(2) + '</output>' +
      '<input id="gw" type="range" min="0" max="1" step="0.05" value="' + state.gw + '"></label>' +
      '<label>Multiple scale <output id="scale-out">' + state.scale.toFixed(2) + '×</output>' +
      '<input id="scale" type="range" min="0.5" max="2" step="0.05" value="' + state.scale + '"></label>' +
      '</div>' +
      '<p id="sandbox-note">Sandbox only changes this page: the ranked board above keeps the model as published.</p>' +
      '<h3>Comparables by category</h3>' +
      '<table class="comp-table"><thead><tr><th>Category</th><th>Raw median</th><th>Used (shrunk)</th><th>Live priced</th></tr></thead><tbody>' +
      D.comparables.map(function (c) {
        return '<tr><td>' + esc(c.category) + '</td><td class="num">' + c.median.toFixed(2) + '×</td><td class="num">' + c.shrunk.toFixed(2) + '×</td><td class="num">' + c.used + '</td></tr>';
      }).join('') + '</tbody></table>';
    var gwEl = document.getElementById('gw');
    var scEl = document.getElementById('scale');
    gwEl.addEventListener('input', function () {
      state.gw = Number(gwEl.value);
      document.getElementById('gw-out').textContent = state.gw.toFixed(2);
      if (state.tab === 'board') renderBoard();
    });
    scEl.addEventListener('input', function () {
      state.scale = Number(scEl.value);
      document.getElementById('scale-out').textContent = state.scale.toFixed(2) + '×';
      if (state.tab === 'board') renderBoard();
    });
  }

  // ---- tabs, controls, hash ----------------------------------------------------
  function setTab(tab) {
    state.tab = tab;
    document.querySelectorAll('#tabs button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-tab') === tab));
    });
    controlsEl.style.display = tab === 'board' ? '' : 'none';
    methodEl.hidden = tab !== 'method';
    if (tab === 'board') { renderMethod(); renderBoard(); }
    if (tab === 'live') { renderLive(); }
    if (tab === 'method') { renderMethod(); panel.innerHTML = ''; countEl.textContent = ''; }
  }
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
  });
  qEl.addEventListener('input', function () { state.q = qEl.value; renderBoard(); });
  catEl.addEventListener('change', function () { state.cat = catEl.value; renderBoard(); setHash(); });
  chainEl.addEventListener('change', function () { state.chain = chainEl.value; renderBoard(); });
  sortEl.addEventListener('change', function () { state.sort = sortEl.value; renderBoard(); });
  watchEl.addEventListener('change', function () { state.watch = watchEl.checked; renderBoard(); });
  growingEl.addEventListener('change', function () { state.growing = growingEl.checked; renderBoard(); });
  minTvlEl.addEventListener('change', function () { state.minTvl = Number(minTvlEl.value); renderBoard(); });

  function setHash() {
    var parts = [];
    if (state.detail) parts.push('detail=' + state.detail);
    if (state.cat) parts.push('cat=' + encodeURIComponent(state.cat));
    var h = parts.length ? '#/' + parts.join('&') : '';
    if (window.location.hash !== h) history.replaceState(null, '', h || window.location.pathname + window.location.search);
  }
  function readHash() {
    var h = window.location.hash.replace(/^#\/?/, '');
    if (!h) return;
    h.split('&').forEach(function (kv) {
      var p = kv.split('=');
      if (p[0] === 'detail' && p[1]) state.detail = decodeURIComponent(p[1]);
      if (p[0] === 'cat' && p[1]) { state.cat = decodeURIComponent(p[1]); catEl.value = state.cat; }
    });
  }
  window.addEventListener('hashchange', function () { readHash(); renderBoard(); if (state.detail) openDetail(state.detail); });

  readHash();
  setTab('board');
  if (state.detail) openDetail(state.detail);
})();
