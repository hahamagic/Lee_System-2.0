/* 大小球分析系统 2.0 — 界面与数据获取 */
(function () {
  'use strict';
  const E = window.OUEngine;
  const T = window.OUTeams;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f = (v, d) => (v === null || v === undefined ? '—' : Number(v).toFixed(d === undefined ? 2 : d));
  const pc = (v, d) => (v === null || v === undefined ? '—' : (v * 100).toFixed(d || 0) + '%');
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const API_HOST = 'v3.football.api-sports.io';
  const LS = { key: 'ou2.apiKey', rapid: 'ou2.rapid', deep: 'ou2.deep', leagues: 'ou2.leagues', squad: 'ou2.squad.', history: 'ou2.history', records: 'ou2.records', ledger: 'ou2.ledger', rec: 'ou2.rec', referees: 'ou2.referees', lastReview: 'ou2.lastReview' };

  const state = { mode: 'live', fixMode: 'next', leagues: [], fixtures: [], result: null, input: null, deferredPrompt: null, quota: null };

  // ---------- 存储 ----------
  const readJSON = (k, fallback) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? fallback : v; } catch (e) { return fallback; } };
  const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 存储已满时忽略 */ } };
  const hasKey = () => !!localStorage.getItem(LS.key);

  // ---------- 球队中英双语 ----------
  function tm(name) {
    const zh = T.teamZh(name);
    if (!zh) return `<span class="team"><b class="t-zh">${esc(name)}</b></span>`;
    // 一律显示简称（无简称的球队显示全称），鼠标悬停可看全称
    const short = T.teamShort(name);
    return `<span class="team" title="${esc(zh)}"><b class="t-zh">${esc(short || zh)}</b><span class="en">${esc(name)}</span></span>`;
  }
  function fitNames() { /* 已改为统一显示简称，无需按空间切换 */ }
  function fitNamesSoon() { fitNames(); }
  function tmText(name) { const zh = T.teamZh(name); if (!zh) return String(name || ''); return `${T.teamShort(name) || zh} ${name}`; }
  function leagueZh(id, fallback) { const l = state.leagues.find(x => String(x.id) === String(id)); return l ? l.zh : (fallback || ''); }
  const logo = u => (u ? `<img src="${esc(u)}" alt="" loading="lazy" onerror="this.remove()">` : '');
  const localTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'; } catch (e) { return 'Asia/Shanghai'; } };
  const localDate = (d) => { const x = d ? new Date(d) : new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const fmtTime = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); };

  class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

  async function apiGet(endpoint, params, full) {
    const key = localStorage.getItem(LS.key);
    if (!key) throw new ApiError('尚未配置 API-Football Key，请点击右上角「API 设置」填写', 0);
    const url = new URL('https://' + API_HOST + '/' + endpoint);
    Object.keys(params || {}).forEach(k => {
      const v = params[k];
      (Array.isArray(v) ? v : [v]).forEach(x => url.searchParams.append(k, x));
    });
    const headers = localStorage.getItem(LS.rapid) === '1'
      ? { 'x-rapidapi-key': key, 'x-rapidapi-host': API_HOST }
      : { 'x-apisports-key': key };
    let res;
    try { res = await fetch(url.toString(), { headers }); state.calls += 1; }
    catch (e) {
      throw new ApiError('网络请求失败（' + (e && e.message ? e.message : '未知错误') + '）。可点「API 设置」里的「测试连接」查看详情', 0);
    }
    const remaining = res.headers.get('x-ratelimit-requests-remaining');
    if (remaining !== null) { state.quota = remaining; renderQuota(); }
    const data = await res.json().catch(() => ({}));
    const errs = data && data.errors ? Object.values(data.errors).filter(Boolean) : [];
    if (!res.ok || errs.length) {
      const detail = errs.join('；') || res.statusText;
      const tip = res.status === 401 || res.status === 403 ? '（Key 无效或无权限）' : res.status === 429 ? '（请求额度已用完）' : '';
      throw new ApiError('API 返回 ' + res.status + (tip) + (detail ? '：' + detail : ''), res.status);
    }
    return full ? data : data.response;
  }

  // ---------- 顶栏 ----------
  function renderQuota() {
    const el = $('#quotaPill');
    if (state.quota === null) { el.hidden = true; return; }
    el.hidden = false;
    el.textContent = '剩余请求 ' + state.quota;
  }
  let toastTimer = null;
  function toast(msg, type) {
    const el = $('#toast');
    el.textContent = msg;
    el.className = 'toast' + (type === 'error' ? ' error' : '');
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, type === 'error' ? 6000 : 2600);
  }

  // ---------- 联赛与赛程 ----------
  async function loadLeagues(force) {
    const cached = readJSON(LS.leagues, null);
    if (!force && cached && Date.now() - cached.ts < 7 * 864e5) { state.leagues = cached.data; return; }
    const builtIn = () => {
      const y = new Date().getFullYear();
      state.leagues = E.CURATED_LEAGUES.map(c => Object.assign({}, c, { seasons: [y, y - 1, y - 2], logo: null }));
    };
    // 未配置 Key 时不发请求，直接使用内置联赛清单（粘贴 / 示例模式仍可正常使用）
    if (!localStorage.getItem(LS.key)) { builtIn(); return; }
    try {
      const rows = await apiGet('leagues', {});
      const map = {};
      (rows || []).forEach(r => { map[r.league.id] = r; });
      state.leagues = E.CURATED_LEAGUES.map(c => {
        const r = map[c.id];
        const seasons = r && r.seasons ? r.seasons.map(s => s.year).filter(y => y >= 2010).sort((a, b) => b - a) : [];
        return Object.assign({}, c, { name: r ? r.league.name : c.name, country: r ? r.league.country : c.country, seasons, logo: r ? r.league.logo : null });
      });
      writeJSON(LS.leagues, { ts: Date.now(), data: state.leagues });
    } catch (e) {
      if (!state.leagues.length) builtIn();
      toast(e.message + '；已切换为内置联赛清单', 'error');
    }
  }

  function renderLeagueOptions() {
    const sel = $('#leagueSelect');
    const regions = [];
    state.leagues.forEach(l => { if (regions.indexOf(l.region) < 0) regions.push(l.region); });
    sel.innerHTML = `<option value="all" disabled>全部联赛（按日期查询时可选）</option>` + regions.map(r => `<optgroup label="${esc(r)}">` + state.leagues.filter(l => l.region === r).map(l => `<option value="${l.id}">${esc(l.zh)} · ${esc(l.country)}</option>`).join('') + '</optgroup>').join('');
    sel.value = String(state.leagues[0].id);
    renderSeasonOptions();
    syncLeagueMode();
  }
  function currentLeague() { return state.leagues.find(l => String(l.id) === $('#leagueSelect').value) || null; }
  function isAllLeagues() { return $('#leagueSelect').value === 'all'; }
  function renderSeasonOptions() {
    const lg = currentLeague();
    const sel = $('#seasonSelect');
    sel.innerHTML = (lg && lg.seasons && lg.seasons.length ? lg.seasons : [new Date().getFullYear()]).map(y => `<option value="${y}">${y}</option>`).join('');
  }
  // 「全部联赛」只在按日期查询时可用；切换到 未来 / 已结束 时回到具体联赛
  function syncLeagueMode() {
    const sel = $('#leagueSelect');
    const opt = sel.querySelector('option[value="all"]');
    if (!opt) return;
    const dateMode = state.fixMode === 'date';
    opt.disabled = !dateMode;
    if (!dateMode && sel.value === 'all') {
      sel.value = String(state.leagues[0].id);
      renderSeasonOptions();
    }
    $('#mainOnlyField').hidden = !(dateMode && sel.value === 'all');
  }

  async function loadFixtures() {
    const btn = $('#btnLoad');
    btn.disabled = true;
    const list = $('#fixtureList');
    list.innerHTML = '<p class="hint">加载中…</p>';
    try {
      let rows;
      if (state.fixMode === 'date') {
        const date = $('#dateInput').value || localDate();
        rows = await apiGet('fixtures', { date, timezone: localTz() });
        const curated = E.CURATED_LEAGUES.map(l => l.id);
        if (isAllLeagues()) {
          if ($('#mainOnly').checked) rows = rows.filter(r => curated.indexOf(r.league && r.league.id) >= 0);
          $('#liveHint').textContent = $('#mainOnly').checked ? `当天主流联赛共 ${rows.length} 场，点击任意一场开始分析。` : `当天全部联赛共 ${rows.length} 场，点击任意一场开始分析。`;
        } else {
          const lg = currentLeague() || state.leagues[0];
          rows = rows.filter(r => r.league && r.league.id === lg.id);
          $('#liveHint').textContent = `${lg.zh} 当天共 ${rows.length} 场，点击任意一场开始分析。`;
        }
      } else {
        const lg = currentLeague() || state.leagues[0];
        rows = await apiGet('fixtures', { league: lg.id, season: $('#seasonSelect').value, [state.fixMode]: 10 });
        $('#liveHint').textContent = lg.zh + ' ' + $('#seasonSelect').value + ' 赛季，共 ' + rows.length + ' 场，点击任意一场开始分析。';
      }
      rows.sort((a, b) => new Date(a.fixture.date) - new Date(b.fixture.date));
      state.fixtures = rows;
      renderFixtures();
    } catch (e) {
      list.innerHTML = '';
      toast(e.message, 'error');
    } finally { btn.disabled = false; }
  }

  function roundLabel(round) { return round ? round.replace(/^Regular Season\s*-\s*/, '第') + ' 轮' : ''; }
  function fixtureCard(fx, i) {
    const t = fx.teams || {};
    const lg = fx.league || {};
    const score = fx.goals && fx.goals.home !== null && fx.goals.home !== undefined ? `${fx.goals.home} - ${fx.goals.away}` : '';
    const round = roundLabel(lg.round);
    return `<button class="fixture" data-idx="${i}">
      <div class="meta"><span>${esc(fmtTime(fx.fixture.date))}</span><span>${esc(leagueZh(lg.id, lg.name))}${round ? ' · ' + esc(round) : ''}</span></div>
      <div class="teams"><span class="home">${logo(t.home && t.home.logo)}${tm(t.home && t.home.name)}</span><span class="vs">${score || 'VS'}</span><span class="away">${tm(t.away && t.away.name)}${logo(t.away && t.away.logo)}</span></div>
    </button>`;
  }
  function renderFixtures() {
    const list = $('#fixtureList');
    if (!state.fixtures.length) { list.innerHTML = '<p class="hint">没有符合条件的赛程。</p>'; return; }
    list.innerHTML = state.fixtures.map((fx, i) => fixtureCard(fx, i)).join('');
    fitNames(list);
    $$('.fixture', list).forEach(b => b.addEventListener('click', () => {
      $$('.fixture', list).forEach(x => x.classList.remove('selected'));
      b.classList.add('selected');
      analyzeFixture(state.fixtures[+b.dataset.idx]);
    }));
  }

  // ---------- 实时分析 ----------
  function progress(text, pct) {
    $('#progress').classList.remove('hidden');
    $('#progressText').textContent = text;
    $('#progressBar').style.width = Math.round(pct * 100) + '%';
  }
  const optional = async (fn) => { try { return await fn(); } catch (e) { return null; } };
  function needKey() {
    if (hasKey()) return false;
    openDrawer(true);
    toast('请先在右侧填写 API-Football Key', 'error');
    return true;
  }

  async function loadSquadPositions(teamId) {
    const cacheKey = LS.squad + teamId;
    const cached = readJSON(cacheKey, null);
    if (cached && Date.now() - cached.ts < 864e5) return cached.data;
    const rows = await apiGet('players/squads', { team: teamId });
    writeJSON(cacheKey, { ts: Date.now(), data: rows || [] });
    return rows || [];
  }

  // 拉取单场比赛的全部分析数据；各可选接口失败时不中断，只记录缺口
  async function loadBundle(fx, deep) {
    const id = fx.fixture.id;
    const bundle = { odds: [], injuries: [], fixtures: [], squads: [], statistics: [], playerStats: {}, lineups: [] };
    const warnings = [];
    progress('拉取 predictions（攻防数据）…', 0.1);
    const pred = await apiGet('predictions', { fixture: id });
    if (!pred || !pred.length) throw new ApiError('未找到比赛 ' + id + ' 的预测数据，请检查该场比赛是否在 API-Football 的预测覆盖范围内', 404);
    bundle.prediction = pred[0];

    progress('拉取大小球盘口（odds, bet=5）…', 0.3);
    bundle.odds = await optional(() => apiGet('odds', { fixture: id, bet: 5 })) || [];
    if (!bundle.odds.length) warnings.push('大小球盘口拉取失败（该订阅可能不含赔率数据）');

    progress('拉取伤停（injuries）…', 0.45);
    bundle.injuries = await optional(() => apiGet('injuries', { fixture: id })) || [];

    // 场地详情与天气预报（天气来自公开预报服务，仅对未开赛比赛有效）
    let weather = null;
    if (fx.fixture.status && fx.fixture.status.short === 'NS') {
      progress('获取场地与天气…', 0.5);
      const venueId = fx.fixture.venue && fx.fixture.venue.id;
      if (venueId && !(fx.fixture.venue.capacity > 0)) {
        const v = await optional(() => fetchVenue(venueId));
        if (v) fx.fixture.venue = Object.assign({}, fx.fixture.venue, v);
      }
      weather = await optional(() => fetchWeather(fx.fixture.venue && fx.fixture.venue.city, fx.fixture.date));
      // 球员赛季数据与首发名单（用于判断主力缺阵与轮换）
      progress('获取球员数据与首发名单…', 0.55);
      bundle.playerStats = {};
      const seasonNow = fx.league && fx.league.season;
      for (const [side, teamId] of [['home', fx.teams.home && fx.teams.home.id], ['away', fx.teams.away && fx.teams.away.id]]) {
        if (!teamId) continue;
        const rows = await optional(() => loadTeamPlayers(teamId, seasonNow));
        if (rows && rows.length) bundle.playerStats[side] = rows;
      }
      bundle.lineups = await optional(() => apiGet('fixtures/lineups', { fixture: id })) || [];
    }

    const homeId = fx.teams.home.id, awayId = fx.teams.away.id;
    const season = fx.league && fx.league.season;
    for (const [label, teamId] of [['主队', homeId], ['客队', awayId]]) {
      if (!teamId) continue;
      progress('拉取' + label + '本赛季赛果…', teamId === homeId ? 0.58 : 0.68);
      const params = season ? { team: teamId, season } : { team: teamId, last: 10 };
      const rows = await optional(() => apiGet('fixtures', params));
      if (rows === null) warnings.push(label + '历史赛果拉取失败');
      else bundle.fixtures.push.apply(bundle.fixtures, rows.filter(r => r.goals && r.goals.home !== null && r.goals.away !== null).slice(0, 12));
    }

    if (bundle.injuries.length) {
      for (const teamId of [homeId, awayId]) {
        if (!teamId) continue;
        progress('补全伤停球员位置（players/squads）…', 0.78);
        const squad = await optional(() => loadSquadPositions(teamId));
        if (squad) bundle.squads.push.apply(bundle.squads, squad);
      }
    }

    if (deep) {
      const seen = new Set();
      const targets = [];
      const count = {};
      bundle.fixtures.forEach(r => {
        const fid = r.fixture && r.fixture.id;
        const tid = [homeId, awayId].find(t => r.teams && r.teams.home && r.teams.away && (r.teams.home.id === t || r.teams.away.id === t));
        if (!fid || !tid || seen.has(fid)) return;
        seen.add(fid);
        count[tid] = (count[tid] || 0) + 1;
        if (count[tid] <= 3) targets.push(r);
      });
      let i = 0;
      for (const r of targets) {
        i += 1;
        progress('拉取近期 xG / 射正（fixtures/statistics ' + i + '/' + targets.length + '）…', 0.8 + 0.2 * i / targets.length);
        const stats = await optional(() => apiGet('fixtures/statistics', { fixture: r.fixture.id }));
        if (stats) bundle.statistics.push.apply(bundle.statistics, stats.map(s => Object.assign({ fixture: { id: r.fixture.id } }, s)));
      }
    }
    return { bundle, warnings, weather };
  }

  // 补充中文名与球队历史复盘记录、裁判执法记录、天气
  function enrich(input, weather) {
    input.home.zh = T.teamZh(input.home.name);
    input.away.zh = T.teamZh(input.away.name);
    const ledger = readJSON(LS.ledger, {}) || {};
    input.ledger = {
      home: input.home.id !== null ? ledger[String(input.home.id)] || null : null,
      away: input.away.id !== null ? ledger[String(input.away.id)] || null : null
    };
    input.weather = weather !== undefined ? (weather || null) : (input.weather || null);
    input.refereeStats = input.meta.referee ? (readJSON(LS.referees, {}) || {})[input.meta.referee] || null : null;
    return input;
  }
  function metaOf(fx) {
    const v = fx.fixture.venue || {};
    return {
      fixtureId: fx.fixture.id, date: fx.fixture.date, round: fx.league && fx.league.round,
      venue: { name: v.name || null, city: v.city || null, capacity: v.capacity || null, surface: v.surface || null },
      referee: fx.fixture.referee || null, leagueId: fx.league && fx.league.id,
      isCup: CUP_NAMES.indexOf(leagueZh(fx.league && fx.league.id, fx.league && fx.league.name)) >= 0
    };
  }
  const CUP_NAMES = ['足总杯', '联赛杯', '德国杯', '法国杯', '欧冠', '欧联', '欧协联', '解放者杯', '世界杯', '欧洲杯', '美洲杯'];

  // 球员赛季数据（用于识别主力射手 / 核心 / 后防主力），按球队 + 赛季缓存
  async function loadTeamPlayers(teamId, season) {
    if (!teamId || !season) return null;
    const cacheKey = 'ou2.players.' + teamId + '.' + season;
    const cached = readJSON(cacheKey, null);
    if (cached && Date.now() - cached.ts < 7 * 864e5) return cached.data;
    const all = [];
    let page = 1;
    let total = 1;
    do {
      const data = await apiGet('players', { team: teamId, season, page }, true);
      if (Array.isArray(data)) { all.push.apply(all, data); break; }
      all.push.apply(all, data.response || []);
      total = data.paging ? data.paging.total : 1;
      page += 1;
    } while (page <= total && page <= 5);
    writeJSON(cacheKey, { ts: Date.now(), data: all });
    return all;
  }

  // ---------- 天气（公开预报服务，不消耗 API-Football 额度；仅对未开赛比赛有效） ----------
  const WEATHER_CODE = { 0: '晴', 1: '大部晴朗', 2: '多云', 3: '阴', 45: '雾', 48: '雾凇', 51: '小毛毛雨', 53: '毛毛雨', 55: '较强毛毛雨', 56: '冻毛毛雨', 57: '较强冻毛毛雨', 61: '小雨', 63: '中雨', 65: '大雨', 66: '冻雨', 67: '强冻雨', 71: '小雪', 73: '中雪', 75: '大雪', 77: '雪粒', 80: '小阵雨', 81: '阵雨', 82: '强阵雨', 85: '小阵雪', 86: '大阵雪', 95: '雷暴', 96: '雷暴伴冰雹', 99: '强雷暴伴冰雹' };
  async function fetchWeather(city, dateIso) {
    if (!city || !dateIso) return null;
    const when = new Date(dateIso);
    if (isNaN(when)) return null;
    const days = (when - Date.now()) / 864e5;
    if (days < 0 || days > 15) return null;
    const geoUrl = 'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(city) + '&count=1&language=zh&format=json';
    const geo = await (await fetch(geoUrl)).json();
    const place = geo && geo.results && geo.results[0];
    if (!place) return null;
    const fcUrl = 'https://api.open-meteo.com/v1/forecast?latitude=' + place.latitude + '&longitude=' + place.longitude + '&hourly=temperature_2m,precipitation,precipitation_probability,wind_speed_10m,weather_code&forecast_days=16&timezone=UTC';
    const fc = await (await fetch(fcUrl)).json();
    const h = fc && fc.hourly;
    if (!h || !h.time) return null;
    const key = when.toISOString().slice(0, 13);
    const idx = h.time.findIndex(t => t.slice(0, 13) === key);
    if (idx < 0) return null;
    const code = h.weather_code[idx];
    return {
      temp: h.temperature_2m[idx], wind: h.wind_speed_10m[idx], precip: h.precipitation[idx], precipProb: h.precipitation_probability ? h.precipitation_probability[idx] : null,
      code, desc: WEATHER_CODE[code] || '未知', place: place.name, source: 'Open-Meteo'
    };
  }
  async function fetchVenue(id) {
    if (!id) return null;
    const rows = await apiGet('venues', { id });
    return rows && rows[0] ? rows[0] : null;
  }

  async function analyzeFixture(fx) {
    if (!fx || !fx.fixture || !fx.fixture.id) { toast('该场比赛缺少 fixture id', 'error'); return; }
    if (needKey()) return;
    const deep = localStorage.getItem(LS.deep) === '1';
    try {
      const { bundle, warnings, weather } = await loadBundle(fx, deep);
      const input = enrich(E.fromApiBundle(bundle, metaOf(fx)), weather);
      const result = E.analyze(input);
      present(result, input, warnings, 'analysis');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : '分析过程中出错：' + e.message, 'error');
    } finally {
      $('#progress').classList.add('hidden');
    }
  }

  // ---------- 分析记录（供复盘使用） ----------
  const pickFields = (obj, keys) => { const o = {}; keys.forEach(k => { if (obj && obj[k] !== undefined) o[k] = obj[k]; }); return o; };
  function makeRecord(result, input, kind) {
    const strip = s => (s ? pickFields(s, ['n', 'over15', 'over25', 'over35', 'avgTotal']) : null);
    return {
      fixtureId: input.meta.fixtureId || null, ts: Date.now(), kind, date: input.meta.date || null,
      league: { id: input.meta.leagueId !== undefined ? input.meta.leagueId : null, zh: leagueZh(input.meta.leagueId, input.meta.league), name: input.meta.league },
      round: input.meta.round || null,
      referee: input.meta.referee || null,
      environmentNotes: result.environment && result.environment.notes ? result.environment.notes.slice() : [],
      home: { id: input.home.id, name: input.home.name, zh: input.home.zh, logo: input.home.logo || null },
      away: { id: input.away.id, name: input.away.name, zh: input.away.zh, logo: input.away.logo || null },
      prep: {
        lambda: pickFields(result.lambda, ['home', 'away', 'total']),
        verdict: pickFields(result.verdict, ['type', 'label', 'strength', 'range', 'pRef', 'refLine', 'confidence', 'confidenceLabel', 'divergent']),
        market: pickFields(result.market, ['available', 'mainLine', 'over', 'under', 'impliedOver', 'lambdaMarket', 'delta', 'label']),
        history: { home: strip(result.history.home), away: strip(result.history.away), h2h: strip(result.history.h2h) },
        timing: pickFields(result.timing, ['label', 'firstHalf', 'secondHalf', 'late']),
        bullets: result.bullets.slice(), risks: result.risks.slice()
      },
      review: null
    };
  }
  function saveRecord(record) {
    const list = readJSON(LS.records, []);
    const idx = list.findIndex(r => String(r.fixtureId) === String(record.fixtureId));
    if (idx >= 0) {
      record.review = list[idx].review || null;
      record.oddsOpen = record.oddsOpen || list[idx].oddsOpen || null;
      record.trend = record.trend || list[idx].trend || null;
    }   // 重复分析同一场时保留已有复盘
    if (idx >= 0) list[idx] = record; else list.unshift(record);
    if (list.length > 200) list.length = 200;
    writeJSON(LS.records, list);
  }

  function present(result, input, warnings, kind) {
    // 记录打开报告前的位置，供悬浮「返回」按钮恢复
    if ($('#report').classList.contains('hidden')) state.returnTo = { mode: state.mode, scrollY: window.scrollY || 0 };
    state.result = result;
    state.input = input;
    renderReport(result, warnings || []);
    if (kind && input.meta.fixtureId) saveRecord(makeRecord(result, input, kind));
    pushHistory(result, input);
    $('#empty').classList.add('hidden');
    $('#report').classList.remove('hidden');
    $('#btnBack').hidden = false;
    $('#report').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function closeReport() {
    $('#report').classList.add('hidden');
    $('#btnBack').hidden = true;
    $('#empty').classList.remove('hidden');
    const back = state.returnTo || { mode: state.mode, scrollY: 0 };
    switchMode(back.mode);
    window.scrollTo({ top: back.scrollY, behavior: 'auto' });
  }

  // ---------- 报告渲染 ----------
  const RGB = { over: '255,176,32', under: '56,225,255', neutral: '179,136,255' };

  function gaugeSvg(r) {
    const rad = 96, C = 2 * Math.PI * rad;
    const frac = Math.min(r.lambda.total, 5) / 5;
    const mFrac = r.market.available ? Math.min(r.market.lambdaMarket, 5) / 5 : null;
    let marker = '';
    if (mFrac !== null) {
      const a = -Math.PI / 2 + mFrac * 2 * Math.PI;
      const x1 = 120 + Math.cos(a) * (rad - 12), y1 = 120 + Math.sin(a) * (rad - 12);
      const x2 = 120 + Math.cos(a) * (rad + 10), y2 = 120 + Math.sin(a) * (rad + 10);
      marker = `<line class="market" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke-width="3" stroke-linecap="round"/>`;
    }
    return `<div class="gauge-wrap">
      <svg viewBox="0 0 240 240" role="img" aria-label="预期总进球 ${r.lambda.total}">
        <circle class="track" cx="120" cy="120" r="${rad}" fill="none" stroke-width="14"/>
        <circle class="fill" cx="120" cy="120" r="${rad}" fill="none" stroke-width="14" stroke-linecap="round" transform="rotate(-90 120 120)" stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}"/>
        ${marker}
        <text x="120" y="22" text-anchor="middle" class="small">0</text>
        <text x="234" y="124" text-anchor="end" class="small">2.5</text>
        <text x="120" y="236" text-anchor="middle" class="small">5+</text>
      </svg>
      <div class="gauge-center">
        <div class="big num">${f(r.lambda.total)}</div>
        <div class="unit">预期总进球</div>
        ${r.market.available ? `<div class="unit">盘口隐含 <b class="num" style="color:var(--text)">${f(r.market.lambdaMarket)}</b></div>` : ''}
      </div>
    </div>`;
  }

  function hbar(v, cls) {
    return `<div class="hbar"><span style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></span></div>`;
  }

  function distBars(r) {
    const max = Math.max.apply(null, r.dist.map(d => d.p));
    return `<div class="bars">` + r.dist.map(d => `<div class="bar-col${d.k > Math.floor(r.verdict.refLine) ? ' over' : ''}" title="总进球 ${d.k}${d.plus ? '+' : ''}：${pc(d.p, 1)}">
      <div class="val num">${pc(d.p, 0)}</div>
      <div class="stack" style="height:${Math.round(d.p / max * 100)}%"></div>
      <div class="lbl">${d.k}${d.plus ? '+' : ''}</div></div>`).join('') + '</div>';
  }

  function heat(r) {
    const rgb = RGB[r.verdict.type];
    const rows = r.timing.rows;
    if (!rows.length) return '<p class="note">未提供进球时段数据。</p>';
    const head = `<div class="h"></div>` + E.BUCKETS.map(b => `<div class="h">${b}'</div>`).join('');
    const body = rows.map(row => {
      const vals = E.BUCKETS.map(b => row.m.buckets[b] || 0);
      const max = Math.max.apply(null, vals) || 1;
      return `<div class="r">${esc(row.label)}</div>` + vals.map(v => `<div class="c num" style="background:rgba(${rgb},${(v / max * 0.55).toFixed(3)});color:${v / max > 0.6 ? '#fff' : 'var(--muted)'}">${v ? pc(v, 0) : '·'}</div>`).join('');
    }).join('');
    return `<div class="heat">${head}${body}</div>
      <div class="chips">
        <span class="chip">上半场 <b class="num">${pc(r.timing.firstHalf)}</b></span>
        <span class="chip">下半场 <b class="num">${pc(r.timing.secondHalf)}</b></span>
        <span class="chip">76-90 分钟 <b class="num">${pc(r.timing.late)}</b></span>
      </div>`;
  }

  function histRow(name, s) {
    if (!s) return `<tr><td>${esc(name)}</td><td class="mid">未提供</td><td class="mid">—</td><td class="mid">—</td><td class="mid">—</td><td class="mid">—</td></tr>`;
    return `<tr><td>${esc(name)}</td><td class="num">${s.n}</td><td class="num">${pc(s.over15)}</td><td class="num">${pc(s.over25)}</td><td class="num">${pc(s.over35)}</td><td class="num">${f(s.avgTotal)}</td></tr>`;
  }

  function oddsTable(r) {
    if (!r.market.available) return '<p class="note">未提供大小球盘口，仅按模型预期给出倾向。</p>';
    return `<table><thead><tr><th>公司</th><th>主线</th><th>大球</th><th>小球</th><th>市场 P(大)</th><th>模型 P(大)</th><th>模型 − 市场</th></tr></thead><tbody>
      ${r.market.rows.map(row => `<tr><td>${esc(row.bookmaker)}</td><td class="num">${f(row.line)}</td><td class="num">${f(row.over)}</td><td class="num">${f(row.under)}</td><td class="num">${pc(row.impliedOver, 1)}</td><td class="num">${pc(row.modelOver, 1)}</td><td class="num ${row.edge > 0.03 ? 'pos' : row.edge < -0.03 ? 'neg' : 'mid'}">${(row.edge * 100 >= 0 ? '+' : '') + (row.edge * 100).toFixed(1)} pp</td></tr>`).join('')}
    </tbody></table>
    <p class="note">主流盘口线 <b>${f(r.market.mainLine)}</b>：大球 ${f(r.market.over)} / 小球 ${f(r.market.under)}，去水后市场隐含 P(大) = <b>${pc(r.market.impliedOver, 1)}</b>，对应隐含总进球 ${f(r.market.lambdaMarket)} 球；模型预期 ${f(r.lambda.total)} 球（Δ ${r.market.delta >= 0 ? '+' : ''}${f(r.market.delta)}）。${esc(r.market.label)}。</p>`;
  }

  function innerBlock(r) {
    const inner = r.inner || {};
    const side = (name, d) => {
      const missing = (d && d.missing) || [];
      const rest = d && d.rest;
      const chips = [];
      chips.push(`<span class="chip">${name} 缺阵主力 <b class="num">${missing.length}</b> 人</span>`);
      if (d && d.rotation !== null && d.rotation !== undefined) chips.push(`<span class="chip">首发保留率 <b class="num">${Math.round(d.rotation * 100)}%</b></span>`);
      else chips.push('<span class="chip">首发名单未公布</span>');
      if (rest && rest.rest !== null) chips.push(`<span class="chip">距上场 <b class="num">${Math.round(rest.rest)}</b> 天</span>`);
      if (rest && rest.toNext !== null && rest.toNext !== undefined) chips.push(`<span class="chip">距下场 <b class="num">${Math.round(rest.toNext)}</b> 天</span>`);
      if (rest && rest.recent !== null && rest.recent !== undefined) chips.push(`<span class="chip">近 14 天 <b class="num">${rest.recent}</b> 场</span>`);
      const list = missing.length
        ? missing.map(m => `<li>${esc(m.name)}（${esc(m.tags.join(' / '))}）· ${esc(m.why)}</li>`).join('')
        : '<li class="muted">无已识别的主力缺阵</li>';
      return `<div class="kv"><div class="box"><span>${esc(name)}</span><div class="chips" style="margin-top:6px">${chips.join('')}</div><ol class="rec-reasons" style="margin-top:10px">${list}</ol></div></div>`;
    };
    const notes = (inner.notes || []).map(x => `<li>${esc(x)}</li>`).join('');
    return `<div class="kv">${side(r.home.name, inner.home)}${side(r.away.name, inner.away)}</div>
      ${notes ? `<p class="note" style="margin-top:12px">修正说明</p><ol class="rec-reasons">${notes}</ol>` : '<p class="note" style="margin-top:12px">未发现影响进球的球队内部因素，未做修正。</p>'}`;
  }

  function envBlock(r) {
    const e = r.environment || {};
    const w = e.weather, v = e.venue;
    const chips = [];
    if (v && v.name) chips.push(`<span class="chip">场地 <b>${esc(v.name)}</b>${v.city ? '（' + esc(v.city) + '）' : ''}${v.capacity ? ' · 容量 ' + Number(v.capacity).toLocaleString() : ''}${v.surface ? ' · ' + esc(v.surface) : ''}</span>`);
    else chips.push('<span class="chip">场地信息未提供</span>');
    if (e.referee) {
      const rs = e.refereeStats;
      chips.push(`<span class="chip">裁判 <b>${esc(e.referee)}</b>${rs && rs.n ? ` · 本机已复盘 ${rs.n} 场，场均 ${f(rs.avg)} 球` : ' · 暂无本机执法记录'}</span>`);
    } else chips.push('<span class="chip">裁判信息未公布</span>');
    if (w) chips.push(`<span class="chip">天气 <b>${esc(w.desc || '—')}</b>${Number.isFinite(w.temp) ? ' · ' + Math.round(w.temp) + '°C' : ''}${Number.isFinite(w.wind) ? ' · 风速 ' + Math.round(w.wind) + ' 米/秒' : ''}${Number.isFinite(w.precipProb) ? ' · 降水概率 ' + w.precipProb + '%' : ''}</span>`);
    else chips.push('<span class="chip">天气：暂无预报（已结束的比赛或场地城市未知）</span>');
    const notes = (e.notes || []).map(x => `<li>${esc(x)}</li>`).join('');
    return `<div class="chips">${chips.join('')}</div>
      <div class="rec-strip" style="margin-top:12px"><span>环境修正系数 <b class="num">${f(e.factor || 1, 2)}</b></span><span>${e.factor && e.factor !== 1 ? '已计入总进球预期' : '天气与裁判因素未触发修正'}</span></div>
      ${notes ? `<ol class="rec-reasons">${notes}</ol>` : ''}`;
  }

  function injuriesBlock(r) {
    const list = r.injuries.list;
    if (!list.length) return '<p class="note">未提供伤停，按常规主力阵容评估。</p>';
    const chips = list.map(i => `<span class="chip"><b>${esc(i.player)}</b><span class="pos-tag ${i.category || ''}">${esc(i.categoryZh || '位置未知')}</span><span class="muted">${esc(i.reason || i.type || '')}</span></span>`).join('');
    const side = s => s.attackers.length + s.defenders.length;
    const note = side(r.injuries.home) + side(r.injuries.away) ? '缺阵位置已按 ±6%/人 对对应球队的进攻或对方进球期望做有限修正（封顶 ±20%）。' : '缺阵球员位置未知，未做量化修正。';
    return `<div class="chips">${chips}</div><p class="note">${note}</p>`;
  }

  function xgBlock(r) {
    const item = (name, x) => {
      if (!x.n) return `<div class="box"><span>${esc(name)}</span><b>未提供</b></div>`;
      const flag = x.factor < 1 ? '<small class="pos">回归风险</small>' : x.factor > 1 ? '<small class="neg">回归上行</small>' : '';
      return `<div class="box"><span>${esc(name)} · 近 ${x.n} 场</span><b class="num">${f(x.xg)}</b><small>xG</small> / <b class="num">${f(x.goals)}</b><small>实际</small> · 场均射正 <b class="num">${f(x.sog, 1)}</b>${flag}</div>`;
    };
    const wrap = item(tmText(r.home.name), r.xg.home) + item(tmText(r.away.name), r.xg.away);
    const notes = [r.xg.home.note, r.xg.away.note].filter(Boolean);
    return `<div class="kv">${wrap}</div>${notes.length ? `<p class="note">${notes.map(esc).join('；')}</p>` : ''}`;
  }

  function renderReport(r, warnings) {
    const rep = $('#report');
    rep.className = 'report v-' + r.verdict.type;
    const m = r.meta;
    const when = m.date ? new Date(m.date) : null;
    const whenText = when && !isNaN(when) ? when.toLocaleString('zh-CN', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    const tags = [m.league && `${m.league}${m.season !== null && m.season !== undefined ? ' ' + m.season : ''}`, whenText, m.round, m.venue && m.venue.name].filter(Boolean).map(t => `<span class="tag">${esc(t)}</span>`).join('');
    const warn = (warnings.length || r.missing.length) ? `<span class="tag warn" title="${esc((warnings.concat(r.missing.map(x => '未提供：' + x))).join('\n'))}">数据不完整 · ${warnings.length + r.missing.length} 项</span>` : '';
    const cmpV = (o, side) => (o && o[side] ? esc(o[side]) : '—');
    const att = r.comparison.att, def = r.comparison.def;
    const steps = r.lambda.steps.map((s, i) => {
      const factor = i === 0 ? '基准' : (s.factor !== null && s.factor !== undefined ? '×' + f(s.factor) : 'xG / 伤停');
      return `<div class="step"><span class="lab">${esc(s.label)}</span><span class="fac">${factor}</span><span class="tot num">主 ${f(s.home)} · 客 ${f(s.away)} · 合计 ${f(s.total)}</span></div>`;
    }).join('');
    const h2h = r.h2h.length ? `<p class="note">近期交锋比分：${r.h2h.map(x => `${tmText(x.homeName || '主队')} ${x.home}-${x.away} ${tmText(x.awayName || '客队')}`).join('，')}</p>` : '';

    rep.innerHTML = `
      <article class="card hero">
        <div>
          <div class="eyebrow">${tags}${warn}</div>
          <h2 class="match-title">${tm(r.home.name)}<span class="at">vs</span><span class="away">${tm(r.away.name)}</span></h2>
          <p class="match-sub">${esc(tmText(r.home.name))} 主场 · ${esc(tmText(r.away.name))} 客场 · 近期状态 ${esc(r.home.form || '—')} / ${esc(r.away.form || '—')}${m.fixtureId ? ' · fixture ' + m.fixtureId : ''}</p>
          <div class="verdict-row">
            <div class="verdict-chip">【${esc(r.verdict.label)}】<small>强度：${esc(r.verdict.strength)}</small></div>
            <div class="verdict-meta">
              <span>最可能总进球区间 <b class="num">${r.verdict.range.lo} - ${r.verdict.range.hi} 球</b>（覆盖 ${pc(r.verdict.range.cover)}）</span>
              <span>信心：<b>${esc(r.verdict.confidenceLabel)}</b>${r.verdict.divergent ? ' · 与盘口背离，已下调' : ''} · 大 ${f(r.verdict.refLine)} 概率 <b class="num">${pc(r.verdict.pRef, 1)}</b></span>
            </div>
          </div>
        </div>
        <div class="gauge">${gaugeSvg(r)}</div>
      </article>

      <div class="report-actions">
        <button class="btn primary" id="btnCopy">复制报告</button>
        <button class="btn ghost" id="btnMd">导出 Markdown</button>
      </div>

      <div class="grid2">
        <article class="card">
          <div class="dim-head"><span class="dim-num">01</span><div><h3>攻防效率与主客场分项</h3><p>主队取主场数据，客队取客场数据</p></div></div>
          <div class="kv">
            <div class="box"><span>${tm(r.home.name)} 主场 场均进 / 失</span><b class="num">${f(r.home.gf)}</b><small>/</small><b class="num">${f(r.home.ga)}</b><small>· ${r.home.played !== null ? r.home.played + ' 场' : '场次未知'}</small></div>
            <div class="box"><span>${tm(r.away.name)} 客场 场均进 / 失</span><b class="num">${f(r.away.gf)}</b><small>/</small><b class="num">${f(r.away.ga)}</b><small>· ${r.away.played !== null ? r.away.played + ' 场' : '场次未知'}</small></div>
            <div class="box"><span>攻防期望 λ（主 / 客）</span><b class="num">${f(r.lambda.statsHome)}</b><small>/</small><b class="num">${f(r.lambda.statsAway)}</b></div>
            <div class="box"><span>两队交锋 场均总进球</span><b class="num">${f(r.history.h2h ? r.history.h2h.avgTotal : null)}</b><small>· ${r.history.h2h ? r.history.h2h.n + ' 场，大 2.5 率 ' + pc(r.history.h2h.over25) : '未提供'}</small></div>
          </div>
          <div class="compare">
            <div class="rowc"><span class="name">${tm(r.home.name)}</span><span class="lab">进攻对比</span><span class="name" style="text-align:right">${tm(r.away.name)}</span></div>
            <div class="dual">${hbar((parseFloat(att && att.home) || 0) / 100)}${hbar((parseFloat(att && att.away) || 0) / 100, 'alt')}</div>
            <div class="rowc"><span class="name num">${cmpV(att, 'home')}</span><span class="lab">防守对比</span><span class="name num" style="text-align:right">${cmpV(att, 'away')}</span></div>
            <div class="dual">${hbar((parseFloat(def && def.home) || 0) / 100)}${hbar((parseFloat(def && def.away) || 0) / 100, 'alt')}</div>
            <div class="rowc"><span class="name num">${cmpV(def, 'home')}</span><span class="lab"></span><span class="name num" style="text-align:right">${cmpV(def, 'away')}</span></div>
          </div>
          <div class="steps">${steps}</div>
          ${r.api.underOver ? `<p class="note">API under_over 提示：${esc(r.api.under_over)}</p>` : ''}
        </article>

        <article class="card">
          <div class="dim-head"><span class="dim-num">02</span><div><h3>历史大小球分布与进球时段</h3><p>总进球阈值命中率与高发时段</p></div></div>
          <table><thead><tr><th>样本</th><th>场次</th><th>Over 1.5</th><th>Over 2.5</th><th>Over 3.5</th><th>场均总进球</th></tr></thead><tbody>
            ${histRow(tmText(r.home.name) + ' 近期', r.history.home)}
            ${histRow(tmText(r.away.name) + ' 近期', r.history.away)}
            ${histRow('两队交锋', r.history.h2h)}
          </tbody></table>
          ${h2h}
          <p class="note" style="margin-top:14px">进球时段：<b>${esc(r.timing.label)}</b></p>
          ${heat(r)}
        </article>

        <article class="card">
          <div class="dim-head"><span class="dim-num">03</span><div><h3>伤停与关键变量修正</h3><p>缺阵位置与 xG 回归检验</p></div></div>
          <h3 style="font-size:13px;color:var(--muted);margin-bottom:4px">伤停</h3>
          ${injuriesBlock(r)}
          <h3 style="font-size:13px;color:var(--muted);margin:16px 0 4px">xG 与射正</h3>
          ${xgBlock(r)}
        </article>

        <article class="card">
          <div class="dim-head"><span class="dim-num">04</span><div><h3>盘口预期与量化结论</h3><p>大小球主流盘口线与模型对比</p></div></div>
          ${oddsTable(r)}
          <p class="note" style="margin-top:14px">模型各球数概率</p>
          ${distBars(r)}
          <div class="chips">
            ${r.lines.map(l => `<span class="chip">大 <b class="num">${f(l.line)}</b> <b class="num">${pc(l.over)}</b></span>`).join('')}
          </div>
        </article>
      </div>

      <article class="card">
        <div class="dim-head"><span class="dim-num">05</span><div><h3>环境因素：天气 / 裁判 / 场地</h3><p>天气为开赛时段的预报，来自公开气象服务；裁判数据来自本机复盘记录</p></div></div>
        ${envBlock(r)}
      </article>

      <article class="card">
        <div class="dim-head"><span class="dim-num">06</span><div><h3>球队内部因素：核心缺阵 / 轮换 / 赛程密集</h3><p>依据球员赛季数据与伤停名单判断；首发名单公布后会加入轮换判断</p></div></div>
        ${innerBlock(r)}
      </article>

      <article class="card conclusion">
        <div class="block">
          <h3><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9z"/></svg>结论摘要</h3>
          <p class="lead">【${esc(r.verdict.label)}】</p>
          <p class="sub">最可能总进球区间：<b class="num" style="color:var(--text)">${r.verdict.range.lo} - ${r.verdict.range.hi} 球</b></p>
          <p class="sub">信心 ${esc(r.verdict.confidenceLabel)} · 模型预期 <b class="num" style="color:var(--text)">${f(r.lambda.total)}</b> 球</p>
        </div>
        <div class="block">
          <h3><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18M3 6h18M3 18h12"/></svg>核心数据支撑</h3>
          <ol>${r.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ol>
        </div>
        <div class="block">
          <h3><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>反向风险提示</h3>
          <ul>${r.risks.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
        </div>
      </article>

      ${warnings.length ? `<article class="card"><p class="hint">${warnings.map(esc).join('；')}</p></article>` : ''}
    `;
    fitNames($('#report'));
    $('#btnCopy').addEventListener('click', copyReport);
    $('#btnMd').addEventListener('click', exportMd);
  }

  function fileName() {
    const r = state.result;
    return `大小球分析_${r.home.name}_vs_${r.away.name}.md`.replace(/[\\/:*?"<>|]/g, '_');
  }
  async function copyReport() {
    const md = E.toMarkdown(state.result);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(md);
      else {
        const ta = document.createElement('textarea');
        ta.value = md; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      }
      toast('报告已复制到剪贴板');
    } catch (e) { toast('复制失败，请使用「导出 Markdown」', 'error'); }
  }
  function exportMd() {
    const blob = new Blob([E.toMarkdown(state.result)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- 历史记录 ----------
  function pushHistory(result, input) {
    const list = readJSON(LS.history, []);
    list.unshift({ ts: Date.now(), title: `${result.home.name} vs ${result.away.name}`, verdict: result.verdict.label, input });
    if (list.length > 12) list.length = 12;
    writeJSON(LS.history, list);
    renderHistory();
  }
  function renderHistory() {
    const list = readJSON(LS.history, []);
    const el = $('#historyList');
    if (!list.length) { el.innerHTML = '<p class="hint">暂无记录</p>'; return; }
    el.innerHTML = list.map((h, i) => `<button data-i="${i}"><b>${esc(h.input ? `${tmText(h.input.home.name)} vs ${tmText(h.input.away.name)}` : h.title)}</b><span>${esc(h.verdict)} · ${new Date(h.ts).toLocaleString('zh-CN')}</span></button>`).join('');
    $$('button', el).forEach(b => b.addEventListener('click', () => {
      const h = readJSON(LS.history, [])[+b.dataset.i];
      if (!h) return;
      try { present(E.analyze(h.input), h.input, []); } catch (e) { toast('历史记录无法还原', 'error'); }
    }));
  }

  // ---------- 交互绑定 ----------
  function switchMode(mode) {
    state.mode = mode;
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.mode === mode));
    ['live', 'recommend', 'review'].forEach(m => $('#pane-' + m).classList.toggle('hidden', m !== mode));
    if (window.OUFlows) window.OUFlows.onTab(mode);
  }

  function openDrawer(open) {
    $('#drawer').classList.toggle('hidden', !open);
    $('#drawerMask').classList.toggle('hidden', !open);
    if (open) {
      $('#apiKeyInput').value = localStorage.getItem(LS.key) || '';
      $('#rapidToggle').checked = localStorage.getItem(LS.rapid) === '1';
      $('#deepToggle').checked = localStorage.getItem(LS.deep) === '1';
      renderHistory();
    }
  }

  // ---------- 每日名言（按日期轮换，点击可切换） ----------
  const QUOTES = [
    { a: '叔本华', t: '生命是一团欲望，欲望不能满足便痛苦，满足便无聊，人生就在痛苦和无聊之间摇摆。' },
    { a: '萨特', t: '人是被判定为自由的。他被抛入这个世界，要为自己所做的一切负责。' },
    { a: '容格', t: '向外看的人在做梦，向内看的人才是清醒的。' },
    { a: '黑塞', t: '鸟要挣脱出壳，蛋就是世界。谁要诞生，就必须摧毁一个世界。' },
    { a: '维根斯坦', t: '对于不可言说的事物，我们必须保持沉默。' },
    { a: '加缪', t: '在隆冬，我终于知道，我身上有一个不可战胜的夏天。' },
    { a: '卡夫卡', t: '一本书必须是一把能劈开我们内心冰封海洋的斧头。' },
    { a: '波伏娃', t: '女人不是天生的，而是后天形成的。' }
  ];
  let quoteIndex = Math.floor(Date.now() / 864e5) % QUOTES.length;
  function renderQuote() {
    const q = QUOTES[quoteIndex];
    const el = $('#dailyQuote');
    if (!el) return;
    el.innerHTML = `<span class="qt">${esc(q.t)}</span><b>—— ${esc(q.a)}</b>`;
  }

  function init() {
    renderQuote();
    $('#dailyQuote').addEventListener('click', () => { quoteIndex = (quoteIndex + 1) % QUOTES.length; renderQuote(); });
    $$('.tab').forEach(t => t.addEventListener('click', () => switchMode(t.dataset.mode)));
    $$('#fixMode button').forEach(b => b.addEventListener('click', () => {
      state.fixMode = b.dataset.fix;
      $$('#fixMode button').forEach(x => x.classList.toggle('active', x === b));
      $('#dateField').hidden = state.fixMode !== 'date';
      if (state.fixMode === 'date') $('#dateInput').value = localDate();
      syncLeagueMode();
    }));
    $('#leagueSelect').addEventListener('change', () => { renderSeasonOptions(); syncLeagueMode(); });
    $('#btnLoad').addEventListener('click', loadFixtures);
    $('#btnSettings').addEventListener('click', () => openDrawer(true));
    $('#btnBack').addEventListener('click', closeReport);
    $('#btnTestConn').addEventListener('click', testConnection);
    window.addEventListener('resize', fitNamesSoon);
    $('#drawerMask').addEventListener('click', () => openDrawer(false));
    $('#btnSaveSettings').addEventListener('click', () => {
      const v = $('#apiKeyInput').value.trim();
      if (v) localStorage.setItem(LS.key, v); else localStorage.removeItem(LS.key);
      localStorage.setItem(LS.rapid, $('#rapidToggle').checked ? '1' : '0');
      localStorage.setItem(LS.deep, $('#deepToggle').checked ? '1' : '0');
      openDrawer(false);
      toast(v ? '已保存' : '已清除 Key');
    });
    $('#btnClearCache').addEventListener('click', () => {
      const keep = [LS.key, LS.rapid, LS.deep, LS.history, LS.records, LS.ledger, LS.rec, LS.referees];
      Object.keys(localStorage).forEach(k => { if (k.indexOf('ou2.') === 0 && keep.indexOf(k) < 0) localStorage.removeItem(k); });
      state.leagues = [];
      loadLeagues(true).then(renderLeagueOptions);
      toast('缓存已清除');
    });

    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); state.deferredPrompt = e; $('#btnInstall').hidden = false; });
    window.addEventListener('appinstalled', () => { state.deferredPrompt = null; $('#btnInstall').hidden = true; });
    $('#btnInstall').addEventListener('click', async () => {
      if (!state.deferredPrompt) return;
      state.deferredPrompt.prompt();
      await state.deferredPrompt.userChoice;
      state.deferredPrompt = null;
      $('#btnInstall').hidden = true;
    });

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* 离线缓存不可用时忽略 */ });
    }
    loadLeagues(false).then(() => {
      renderLeagueOptions();
      // 支持直达链接：index.html#league=2&season=2026
      const h = parseHash();
      if (h.league) {
        $('#leagueSelect').value = String(h.league);
        renderSeasonOptions();
        if (h.season) $('#seasonSelect').value = String(h.season);
        if (h.last) {
          state.fixMode = 'last';
          $$('#fixMode button').forEach(x => x.classList.toggle('active', x.dataset.fix === 'last'));
        }
        loadFixtures().then(() => {
          // analyze=N：直达链接自动分析赛程列表中的第 N 场（从 0 开始）
          if (h.analyze !== undefined && state.fixtures[+h.analyze]) {
            const idx = +h.analyze;
            const btn = $$('.fixture')[idx];
            if (btn) btn.classList.add('selected');
            analyzeFixture(state.fixtures[idx]);
          }
        });
      }
      const h2 = parseHash();
      if (h2.recommend) { switchMode('recommend'); if (window.OUFlows.recommend) window.OUFlows.recommend(); }
      if (h2.review) { switchMode('review'); if (window.OUFlows) window.OUFlows.review(); }
    });
  }
  function parseHash() {
    const out = {};
    String(location.hash || '').replace(/^#/, '').split('&').forEach(kv => {
      const p = kv.split('=');
      if (p[0]) out[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
    return out;
  }

  // 供推荐 / 复盘模块（flows.js）复用
  window.OUApp = {
    E, T, LS, state, $, $$, esc, f, pc, clamp01, readJSON, writeJSON, hasKey, apiGet, ApiError, optional,
    tm, tmText, fitNames, fitNamesSoon, leagueZh, logo, localTz, localDate, fmtTime, roundLabel, progress, present, toast, needKey, fetchWeather, fetchVenue, loadTeamPlayers,
    enrich, metaOf, loadSquadPositions, saveRecord, makeRecord
  };

  // ---------- 连接诊断 ----------
  async function testConnection() {
    const out = [];
    const line = (k, v) => out.push(`<div><span>${esc(k)}</span><b>${v}</b></div>`);
    const el = $('#connResult');
    el.hidden = false;
    el.innerHTML = '<p class="hint">正在测试…</p>';
    line('当前地址', esc(location.href));
    line('浏览器联网状态', navigator.onLine ? '在线' : '离线');
    let ip = '未知';
    try {
      const r = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(6000) });
      const j = await r.json();
      ip = esc(j && j.ip ? j.ip : '未知');
    } catch (e) { ip = '无法获取（' + esc(e && e.message ? e.message : '网络异常') + '）'; }
    line('出口 IP', ip);
    const key = localStorage.getItem(LS.key);
    let ok = false;
    if (key) {
      const started = Date.now();
      try {
        const headers = localStorage.getItem(LS.rapid) === '1'
          ? { 'x-rapidapi-key': key, 'x-rapidapi-host': API_HOST }
          : { 'x-apisports-key': key };
        const res = await fetch('https://' + API_HOST + '/status', { headers });
        const remain = res.headers.get('x-ratelimit-requests-remaining');
        line('数据接口', res.ok ? `连接正常（HTTP ${res.status}，耗时 ${Date.now() - started} 毫秒）` : `接口返回 HTTP ${res.status}`);
        if (remain !== null) line('今日剩余请求', esc(remain));
        const aco = res.headers.get('access-control-allow-origin');
        line('跨域许可', aco === null ? '未返回（浏览器可能拦截请求）' : esc(aco));
        ok = res.ok;
      } catch (e) {
        line('数据接口', '连接失败：' + esc(e && e.message ? e.message : '网络异常'));
      }
    } else {
      line('数据接口', '尚未填写 API Key');
    }
    el.innerHTML = `<div class="conn">${out.join('')}</div><p class="hint">${ok ? '连接正常，可以正常使用。' : '连接异常，请把以上信息发给助手排查。'}</p>`;
  }

  document.addEventListener('DOMContentLoaded', init);
})();
