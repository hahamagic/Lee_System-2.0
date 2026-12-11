/*!
 * 大小球分析系统 2.0 — 计算引擎
 * 纯函数、无 DOM 依赖：浏览器与 Node（engine.test.js）共用同一份代码。
 *
 * 模型口径（透明、可复核）：
 *   基础期望：主队 = (主队主场场均进球 + 客队客场场均失球) / 2，客队同理；
 *            若接口提供逐球泊松分布，则与其反解的期望取均值。
 *   修正顺序：历史大球率 → xG 回归 → 伤停位置，每一步幅度封顶 ±15%。
 *   总进球按两队相互独立的泊松分布计算，不涉及胜平负。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.OUEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const AVG_HOME = 1.45;
  const AVG_AWAY = 1.15;
  const SHRINK_K = 4;
  const BUCKETS = ['0-15', '16-30', '31-45', '46-60', '61-75', '76-90'];
  const EXTRA_BUCKET = '106-120';
  const MAX_GOALS = 8;

  // 主流联赛清单（id 为 API-Football 的 league id，实时模式下会用 /leagues 接口校准名称与赛季）
  const CURATED_LEAGUES = [
    { id: 39, name: 'Premier League', zh: '英超', country: 'England', region: '欧洲' },
    { id: 40, name: 'Championship', zh: '英冠', country: 'England', region: '欧洲' },
    { id: 45, name: 'FA Cup', zh: '足总杯', country: 'England', region: '欧洲' },
    { id: 48, name: 'League Cup', zh: '联赛杯', country: 'England', region: '欧洲' },
    { id: 140, name: 'La Liga', zh: '西甲', country: 'Spain', region: '欧洲' },
    { id: 141, name: 'Segunda División', zh: '西乙', country: 'Spain', region: '欧洲' },
    { id: 135, name: 'Serie A', zh: '意甲', country: 'Italy', region: '欧洲' },
    { id: 136, name: 'Serie B', zh: '意乙', country: 'Italy', region: '欧洲' },
    { id: 78, name: 'Bundesliga', zh: '德甲', country: 'Germany', region: '欧洲' },
    { id: 79, name: '2. Bundesliga', zh: '德乙', country: 'Germany', region: '欧洲' },
    { id: 81, name: 'DFB Pokal', zh: '德国杯', country: 'Germany', region: '欧洲' },
    { id: 61, name: 'Ligue 1', zh: '法甲', country: 'France', region: '欧洲' },
    { id: 62, name: 'Ligue 2', zh: '法乙', country: 'France', region: '欧洲' },
    { id: 66, name: 'Coupe de France', zh: '法国杯', country: 'France', region: '欧洲' },
    { id: 94, name: 'Primeira Liga', zh: '葡超', country: 'Portugal', region: '欧洲' },
    { id: 88, name: 'Eredivisie', zh: '荷甲', country: 'Netherlands', region: '欧洲' },
    { id: 144, name: 'Jupiler Pro League', zh: '比甲', country: 'Belgium', region: '欧洲' },
    { id: 203, name: 'Süper Lig', zh: '土超', country: 'Turkey', region: '欧洲' },
    { id: 207, name: 'Super League', zh: '瑞士超', country: 'Switzerland', region: '欧洲' },
    { id: 218, name: 'Bundesliga', zh: '奥甲', country: 'Austria', region: '欧洲' },
    { id: 179, name: 'Premiership', zh: '苏超', country: 'Scotland', region: '欧洲' },
    { id: 119, name: 'Superliga', zh: '丹超', country: 'Denmark', region: '欧洲' },
    { id: 103, name: 'Eliteserien', zh: '挪超', country: 'Norway', region: '欧洲' },
    { id: 113, name: 'Allsvenskan', zh: '瑞超', country: 'Sweden', region: '欧洲' },
    { id: 235, name: 'Premier League', zh: '俄超', country: 'Russia', region: '欧洲' },
    { id: 197, name: 'Super League', zh: '希超', country: 'Greece', region: '欧洲' },
    { id: 71, name: 'Serie A', zh: '巴甲', country: 'Brazil', region: '南美' },
    { id: 128, name: 'Liga Profesional Argentina', zh: '阿甲', country: 'Argentina', region: '南美' },
    { id: 253, name: 'Major League Soccer', zh: '美职联', country: 'USA', region: '中北美' },
    { id: 262, name: 'Liga MX', zh: '墨超', country: 'Mexico', region: '中北美' },
    { id: 169, name: 'Super League', zh: '中超', country: 'China', region: '亚洲' },
    { id: 98, name: 'J1 League', zh: '日职联', country: 'Japan', region: '亚洲' },
    { id: 292, name: 'K League 1', zh: 'K 联赛', country: 'Korea Republic', region: '亚洲' },
    { id: 307, name: 'Saudi Pro League', zh: '沙特联', country: 'Saudi Arabia', region: '亚洲' },
    { id: 188, name: 'A-League', zh: '澳超', country: 'Australia', region: '大洋洲' },
    { id: 2, name: 'UEFA Champions League', zh: '欧冠', country: 'World', region: '国际赛事' },
    { id: 3, name: 'UEFA Europa League', zh: '欧联', country: 'World', region: '国际赛事' },
    { id: 848, name: 'UEFA Europa Conference League', zh: '欧协联', country: 'World', region: '国际赛事' },
    { id: 13, name: 'Copa Libertadores', zh: '解放者杯', country: 'South America', region: '国际赛事' },
    { id: 1, name: 'World Cup', zh: '世界杯', country: 'World', region: '国际赛事' },
    { id: 4, name: 'European Championship', zh: '欧洲杯', country: 'World', region: '国际赛事' },
    { id: 9, name: 'Copa America', zh: '美洲杯', country: 'World', region: '国际赛事' }
  ];

  // ---------- 基础工具 ----------
  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[, ]/g, ''));
    return Number.isFinite(n) ? n : null;
  }
  function pct(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'string' && v.indexOf('%') >= 0) {
      const n = parseFloat(v);
      return Number.isFinite(n) ? n / 100 : null;
    }
    const n = num(v);
    if (n === null) return null;
    return n <= 1 ? n : n / 100;
  }
  const round = (n, d = 2) => (n === null || n === undefined ? null : Math.round(n * 10 ** d) / 10 ** d);
  const mean = arr => (arr.length ? arr.reduce((x, y) => x + y, 0) / arr.length : null);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const validLambda = v => v !== null && v !== undefined && Number.isFinite(v) && v > 0.05 && v < 6;

  function fact(n) { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }
  function pmf(k, l) { return Math.exp(-l) * l ** k / fact(k); }

  // 大球概率。半球线(2.5)：≥3 球即大；整数线(3.0)：≥4 球为大，3 球走盘；四分之一线按上下两条线各半注计算。
  function pOver(l, line) {
    const q = Math.round(line * 4);
    if (q % 2 === 1) {
      const lo = Math.floor(line * 2) / 2;
      return 0.5 * pOver(l, lo) + 0.5 * pOver(l, lo + 0.5);
    }
    const k = Math.floor(line + 1e-9);
    let c = 0;
    for (let i = 0; i <= k; i++) c += pmf(i, l);
    return clamp(1 - c, 0, 1);
  }
  function distTotal(l, max = MAX_GOALS) {
    const out = [];
    let c = 0;
    for (let k = 0; k < max; k++) { const p = pmf(k, l); c += p; out.push({ k, p, plus: false }); }
    out.push({ k: max, p: Math.max(0, 1 - c), plus: true });
    return out;
  }
  function impliedOver(over, under) {
    const a = 1 / over, b = 1 / under;
    return a / (a + b);
  }
  function invertPoisson(p, line) {
    let lo = 0.05, hi = 8;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (pOver(mid, line) < p) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // 泊松分布表 → 期望进球。优先用 P(0)=e^(-λ) 反解，避免 5+ 桶截断带来的低估。
  function lambdaFromDist(d) {
    if (!d || typeof d !== 'object') return null;
    const keys = Object.keys(d);
    const p0 = keys.indexOf('0') >= 0 ? pct(d['0']) : (d[0] !== undefined ? pct(d[0]) : null);
    if (p0 !== null && p0 > 0.001 && p0 < 1) return -Math.log(p0);
    let m = 0, ok = false;
    keys.forEach(key => {
      const k = parseInt(key, 10);
      const p = pct(d[key]);
      if (Number.isFinite(k) && p !== null) { m += k * p; ok = true; }
    });
    return ok ? m : null;
  }

  function minuteBuckets(m) {
    const buckets = {};
    let sum = 0;
    BUCKETS.forEach(b => {
      const p = m && m[b] && m[b].percentage !== undefined ? pct(m[b].percentage) : null;
      buckets[b] = p;
      if (p !== null) sum += p;
    });
    const add = list => list.reduce((s, b) => s + (buckets[b] || 0), 0);
    return {
      buckets,
      valid: sum > 0,
      extra: m && m[EXTRA_BUCKET] && m[EXTRA_BUCKET].percentage !== undefined ? pct(m[EXTRA_BUCKET].percentage) : 0,
      firstHalf: add(['0-15', '16-30', '31-45']),
      secondHalf: add(['46-60', '61-75', '76-90']),
      late: buckets['76-90'] || 0
    };
  }

  function overRates(totals) {
    const arr = (totals || []).filter(t => Number.isFinite(t));
    const n = arr.length;
    if (!n) return null;
    const rate = line => arr.filter(t => t > line).length / n;
    return {
      n,
      over15: rate(1.5),
      over25: rate(2.5),
      over35: rate(3.5),
      avgTotal: mean(arr),
      totals: arr.slice()
    };
  }

  function normPos(p) {
    const s = String(p || '').toLowerCase();
    if (!s) return null;
    if (/goalkeeper|goal keeper|\bgk\b|守门员|门将/.test(s)) return 'GK';
    if (/attacker|forward|striker|\bst\b|\bfw\b|winger|前锋/.test(s)) return 'FW';
    if (/defender|defender|back|\bcb\b|\brb\b|\blb\b|wing-?back|后卫/.test(s)) return 'DF';
    if (/midfield|\bmid|\bcm\b|\bam\b|\bdm\b|中场/.test(s)) return 'MF';
    return null;
  }
  const POS_ZH = { GK: '门将', DF: '后卫', MF: '中场', FW: '前锋' };

  // ---------- 粘贴文本解析 ----------
  // 逐个提取顶层 JSON 值（支持多个接口返回内容直接拼接、外层包裹等写法）
  function extractJsonValues(text) {
    const trimmed = (text || '').trim();
    if (!trimmed) return [];
    try { return [JSON.parse(trimmed)]; } catch (e) { /* 多段拼接，继续扫描 */ }
    const values = [];
    let i = 0;
    while (i < trimmed.length) {
      const ch = trimmed[i];
      if (ch === '{' || ch === '[') {
        const end = findValueEnd(trimmed, i);
        if (end !== -1) {
          try { values.push(JSON.parse(trimmed.slice(i, end + 1))); i = end + 1; continue; } catch (e) { /* 非完整 JSON，跳过 */ }
        }
      }
      i++;
    }
    return values;
  }
  function findValueEnd(s, start) {
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < s.length; i++) {
      const c = s[i];
      if (inStr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === '{' || c === '[') depth++;
      else if (c === '}' || c === ']') { depth--; if (depth === 0) return i; }
    }
    return -1;
  }

  function classify(item) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    if (item.teams && item.comparison && (item.predictions !== undefined || item.league !== undefined)) return 'prediction';
    if (Array.isArray(item.bookmakers)) return 'odds';
    if (Array.isArray(item.statistics) && item.team) return 'statistics';
    if (item.startXI && item.team) return 'lineup';
    const p = item.player;
    if (p && typeof p === 'object' && item.team !== undefined && !Array.isArray(item.statistics)) return 'injury';
    if (p && typeof p === 'object' && p.position && item.team === undefined) return 'squad';
    if (item.team !== undefined && Array.isArray(item.players)) return 'squad';
    if (item.fixture && item.teams && item.goals && item.fixture.id !== undefined) return 'fixture';
    if (item.match && item.api_predictions) return 'clean';
    return null;
  }

  const BUCKET_OF = { injury: 'injuries', fixture: 'fixtures', squad: 'squads' };

  function collectItems(values, out) {
    values.forEach(v => {
      if (Array.isArray(v)) return collectItems(v, out);
      if (v && typeof v === 'object') {
        if (Array.isArray(v.response)) return collectItems(v.response, out);
        const kind = classify(v);
        if (kind) { out[BUCKET_OF[kind] || kind].push(v); return; }
        Object.keys(v).forEach(k => {
          const child = v[k];
          if (child && typeof child === 'object') collectItems([child], out);
        });
      }
    });
  }

  function parsePasted(text) {
    const bundle = { prediction: null, odds: [], injuries: [], fixtures: [], statistics: [], lineups: [], squads: [], clean: [] };
    const items = { prediction: [], odds: [], injuries: [], fixtures: [], statistics: [], lineups: [], squads: [], clean: [] };
    collectItems(extractJsonValues(text), items);
    bundle.prediction = items.prediction[0] || null;
    ['odds', 'injuries', 'fixtures', 'statistics', 'lineups', 'squads', 'clean'].forEach(k => { bundle[k] = items[k]; });
    bundle.counts = {};
    Object.keys(items).forEach(k => { if (items[k].length) bundle.counts[k] = items[k].length; });
    return bundle;
  }

  // ---------- 适配层：API 原始结构 → 内部输入 ----------
  function teamFromApi(t, side) {
    if (!t) return null;
    const lg = t.league || {};
    const fx = lg.fixtures || {};
    const g = lg.goals || {};
    const f = g.for || {};
    const a = g.against || {};
    const pick = o => (o && num(o[side]) !== null ? num(o[side]) : null);
    return {
      id: t.id !== undefined ? t.id : null,
      name: t.name || (side === 'home' ? '主队' : '客队'),
      logo: t.logo || null,
      form: t.form || null,
      played: pick(fx.played),
      playedTotal: num(fx.played && fx.played.total),
      gfTotal: num(f.total && f.total.total),
      wins: pick(fx.wins),
      draws: pick(fx.draws),
      loses: pick(fx.loses),
      gf: pick(f.average),
      ga: pick(a.average),
      minuteFor: minuteBuckets(f.minute),
      minuteAgainst: minuteBuckets(a.minute),
      underOver: f.under_over || null
    };
  }

  function positionMap(bundle) {
    const map = new Map();
    (bundle.squads || []).forEach(s => {
      // 兼容两种结构：[{player:{name,position}}] 与 API 实际的 [{team, players:[{name,position}]}]
      (s.players || []).forEach(pl => { if (pl && pl.name && pl.position) map.set(pl.name, pl.position); });
      const p = s.player || {};
      if (p.name && p.position) map.set(p.name, p.position);
    });
    (bundle.lineups || []).forEach(l => {
      const all = [].concat(l.startXI || [], l.substitutes || []);
      all.forEach(e => { const p = e.player || {}; if (p.name && p.pos) map.set(p.name, p.pos); });
    });
    return map;
  }

  function totalsForTeam(fixtures, id, name) {
    const totals = [];
    (fixtures || []).forEach(f => {
      const t = f.teams || {};
      const g = f.goals || {};
      const home = t.home || {}, away = t.away || {};
      const isHome = (id !== null && home.id === id) || (home.name && home.name === name);
      const isAway = (id !== null && away.id === id) || (away.name && away.name === name);
      if (!isHome && !isAway) return;
      const gh = num(g.home), ga = num(g.away);
      if (gh === null || ga === null) return;
      const st = f.fixture && f.fixture.status && f.fixture.status.short;
      if (st && ['NS', 'TBD', 'PST', 'CANC', 'ABD', 'AWD', 'WO', 'LIVE', 'HT', 'ET', 'P', 'BT', '1H', '2H'].indexOf(st) >= 0) return;
      const own = isHome ? gh : ga;
      const opp = isHome ? ga : gh;
      totals.push({ total: gh + ga, own, opp, isHome, fixtureId: f.fixture && f.fixture.id });
    });
    return totals;
  }

  function xgFromStats(items, home, away, fixtures) {
    const out = { home: [], away: [] };
    if (!Array.isArray(items) || !items.length) return out;
    const byFixture = {};
    (fixtures || []).forEach(f => {
      const id = f.fixture && f.fixture.id;
      if (id === undefined) return;
      byFixture[id] = {
        homeId: f.teams && f.teams.home && f.teams.home.id,
        awayId: f.teams && f.teams.away && f.teams.away.id,
        home: num(f.goals && f.goals.home),
        away: num(f.goals && f.goals.away)
      };
    });
    const sideOf = s => {
      const tid = s.team && s.team.id;
      const tname = s.team && s.team.name;
      if (tid !== undefined && tid !== null) return tid === home.id ? 'home' : (tid === away.id ? 'away' : null);
      if (tname) return tname === home.name ? 'home' : (tname === away.name ? 'away' : null);
      return null;
    };
    const statsOf = s => {
      const stats = {};
      (s.statistics || []).forEach(st => {
        stats[String(st.type || '').toLowerCase().replace(/[\s\-]+/g, '_')] = st.value;
      });
      return stats;
    };
    // /fixtures/statistics 的返回项不含 fixture id：优先用显式 id，否则按“同一场两条记录相邻”配对，再用主客队名回查赛果
    for (let idx = 0; idx < items.length; idx++) {
      const s = items[idx];
      const stats = statsOf(s);
      const xg = stats.expected_goals !== undefined ? num(stats.expected_goals) : null;
      const sog = stats.shots_on_goal !== undefined ? num(stats.shots_on_goal) : null;
      const side = sideOf(s);
      if (xg === null || !side) continue;
      const fid = s.fixture && s.fixture.id;
      let goals = null;
      if (fid !== undefined && byFixture[fid]) goals = side === 'home' ? byFixture[fid].home : byFixture[fid].away;
      else {
        const mate = items[idx + 1];
        if (mate && mate.team && mate.team.name !== (s.team && s.team.name)) {
          const me = s.team.name, other = mate.team.name;
          const f = (fixtures || []).find(x => {
            const t = x.teams || {};
            return t.home && ((t.home.name === me && t.away.name === other) || (t.home.name === other && t.away.name === me));
          });
          if (f) goals = f.teams.home.name === me ? num(f.goals && f.goals.home) : num(f.goals && f.goals.away);
          idx++;
        }
      }
      out[side].push({ xg, sog, goals, fixtureId: fid === undefined ? null : fid });
    }
    return out;
  }

  // 用已取到的赛果估计该联赛的主队 / 客队场均进球（按 fixture id 去重，只算已完赛），作为小样本收缩的基准
  function leagueMeans(fixtures) {
    const seen = new Map();
    (fixtures || []).forEach(f => {
      const id = f.fixture && f.fixture.id;
      const gh = num(f.goals && f.goals.home), ga = num(f.goals && f.goals.away);
      if (gh === null || ga === null) return;
      const key = id !== undefined ? 'i' + id : JSON.stringify([f.fixture && f.fixture.date, f.teams]);
      if (!seen.has(key)) seen.set(key, { gh, ga });
    });
    const list = Array.from(seen.values());
    if (list.length < 6) return null;
    return { n: list.length, home: mean(list.map(x => x.gh)), away: mean(list.map(x => x.ga)) };
  }

  // 球员赛季数据（/players 接口原始返回）→ 识别主力所需的字段
  function parsePlayerItems(items, teamId) {
    const out = [];
    (items || []).forEach(it => {
      const p = it.player || {};
      const stats = it.statistics || [];
      const st = stats.find(s => s.team && String(s.team.id) === String(teamId)) || stats[0];
      if (!st || !st.games) return;
      out.push({
        id: p.id !== undefined ? p.id : null,
        name: p.name || '未知',
        pos: st.games.position || null,
        apps: num(st.games.appearences) || 0,
        starts: num(st.games.lineups) || 0,
        goals: num(st.goals && st.goals.total) || 0,
        assists: num(st.goals && st.goals.assists) || 0,
        rating: num(st.games.rating) || 0
      });
    });
    return out;
  }

  // 每队历史比赛的开赛时间（毫秒），用于计算休息天数与赛程密集度
  function kickoffTimes(fixtures, id, name) {
    const out = [];
    (fixtures || []).forEach(f => {
      const t = f.teams || {};
      const ts = f.fixture && f.fixture.timestamp ? f.fixture.timestamp * 1000 : (f.fixture && f.fixture.date ? new Date(f.fixture.date).getTime() : NaN);
      const hit = (id !== null && ((t.home && t.home.id === id) || (t.away && t.away.id === id))) || (t.home && t.home.name === name) || (t.away && t.away.name === name);
      if (hit && Number.isFinite(ts)) out.push(ts);
    });
    return out;
  }

  // 首发名单（/fixtures/lineups 原始返回）→ 每队首发与替补的球员 ID
  function normalizeLineups(items, home, away) {
    const out = {};
    (items || []).forEach(l => {
      const side = l.team && (String(l.team.id) === String(home.id) || l.team.name === home.name) ? 'home'
        : (l.team && (String(l.team.id) === String(away.id) || l.team.name === away.name) ? 'away' : null);
      if (!side) return;
      const ids = arr => (arr || []).map(e => (e.player ? e.player.id : e.id)).filter(x => x !== undefined && x !== null);
      out[side] = { startIds: ids(l.startXI), subIds: ids(l.substitutes), formation: l.formation || null };
    });
    return Object.keys(out).length ? out : null;
  }

  function normalizeOdds(oddsItems) {
    const out = [];
    (oddsItems || []).forEach(o => {
      (o.bookmakers || []).forEach(b => {
        const bets = b.bets || [];
        // 只取全场大小球（bet id 5）；名称兜底时必须精确匹配，避免误取「上半场 / 下半场大小球」
        let bet = bets.find(x => String(x.id) === '5');
        if (!bet) bet = bets.find(x => String(x.name || '').trim().toLowerCase() === 'goals over/under');
        if (!bet || !Array.isArray(bet.values)) return;
        const lines = new Map();
        bet.values.forEach(v => {
          // 格式 A：{value:"2.5", over:"1.90", under:"1.92"}；格式 B（API 实际）：{value:"Over 2.5", odd:"1.73"}
          const over = num(v.over), under = num(v.under);
          let line = num(v.value), side = null;
          if (over === null || under === null) {
            const m = String(v.value || '').trim().match(/^(over|under)\s*(\d+(?:\.\d+)?)$/i);
            if (!m) return;
            side = m[1].toLowerCase();
            line = num(m[2]);
          }
          if (line === null) return;
          const cur = lines.get(line) || { line, over: null, under: null };
          if (side === 'over') cur.over = num(v.odd);
          else if (side === 'under') cur.under = num(v.odd);
          else { cur.over = over; cur.under = under; }
          lines.set(line, cur);
        });
        const values = Array.from(lines.values()).filter(v => v.over && v.under).sort((x, y) => x.line - y.line);
        if (values.length) out.push({ bookmaker: b.name || '未知公司', values });
      });
    });
    return out;
  }

  function normalizeInjuries(items, posMap, home, away) {
    return (items || []).map(i => {
      const p = i.player || {};
      const nested = typeof p === 'object';
      const name = nested ? p.name : p;
      const teamId = i.team && typeof i.team === 'object' ? i.team.id : null;
      const teamName = i.team && typeof i.team === 'object' ? i.team.name : i.team;
      const posRaw = (nested ? p.position : i.position) || (posMap && posMap.get(name)) || null;
      const cat = normPos(posRaw);
      let side = null;
      if ((teamId !== null && teamId !== undefined && home.id === teamId) || (teamName && teamName === home.name)) side = 'home';
      else if ((teamId !== null && teamId !== undefined && away.id === teamId) || (teamName && teamName === away.name)) side = 'away';
      return {
        player: name || '未知球员',
        playerId: nested && p.id !== undefined ? p.id : (i.playerId !== undefined ? i.playerId : null),
        team: teamName || null,
        side,
        type: (nested ? p.type : i.type) || null,
        reason: (nested ? p.reason : i.reason) || null,
        position: posRaw,
        category: cat,
        categoryZh: cat ? POS_ZH[cat] : null
      };
    });
  }

  function fromApiBundle(bundle, metaExtra) {
    const p = bundle.prediction;
    if (!p) throw new Error('缺少 predictions 数据，无法分析');
    const home = teamFromApi(p.teams && p.teams.home, 'home');
    const away = teamFromApi(p.teams && p.teams.away, 'away');
    const cmp = p.comparison || {};
    const posMap = positionMap(bundle);
    const lg = p.league || {};
    const inj = normalizeInjuries(bundle.injuries, posMap, home, away);
    return {
      meta: Object.assign({
        fixtureId: null,
        league: lg.name || null,
        country: lg.country || null,
        season: lg.season !== undefined ? lg.season : null,
        date: null,
        round: null,
        venue: null,
        apiAdvice: p.predictions && p.predictions.advice ? p.predictions.advice : null
      }, metaExtra || {}),
      home,
      away,
      comparison: {
        att: cmp.att || null,
        def: cmp.def || null,
        form: cmp.form || null,
        poisson: cmp.poisson_distribution || null
      },
      apiGoals: (p.predictions && p.predictions.goals) || null,
      apiUnderOver: (p.predictions && p.predictions.under_over) || null,
      h2h: (p.h2h || []).map(m => {
        const gh = num(m.goals && m.goals.home), ga = num(m.goals && m.goals.away);
        if (gh === null || ga === null) return null;
        return {
          home: gh, away: ga, total: gh + ga,
          homeName: m.teams && m.teams.home ? m.teams.home.name : null,
          awayName: m.teams && m.teams.away ? m.teams.away.name : null,
          date: m.fixture && m.fixture.date
        };
      }).filter(Boolean),
      history: {
        home: totalsForTeam(bundle.fixtures, home.id, home.name).map(t => t.total),
        away: totalsForTeam(bundle.fixtures, away.id, away.name).map(t => t.total)
      },
      leagueMeans: leagueMeans(bundle.fixtures),
      // 球队内部因素所需数据
      playerStats: {
        home: parsePlayerItems(bundle.playerStats && bundle.playerStats.home, home.id),
        away: parsePlayerItems(bundle.playerStats && bundle.playerStats.away, away.id)
      },
      lineups: normalizeLineups(bundle.lineups, home, away),
      teamFixtures: {
        home: kickoffTimes(bundle.fixtures, home.id, home.name),
        away: kickoffTimes(bundle.fixtures, away.id, away.name)
      },
      odds: normalizeOdds(bundle.odds),
      injuries: inj,
      xg: xgFromStats(bundle.statistics, home, away, bundle.fixtures)
    };
  }

  // 适配 extract_clean_data() 的精简结构（用户脚本输出）
  function fromClean(c, bundle) {
    const parts = String(c.match || '主队 vs 客队').split(/\s+vs\s+/i);
    const strip = s => String(s || '').replace(/[（(]\s*主\s*[)）]|[（(]\s*客\s*[)）]/g, '').trim();
    const homeName = strip(parts[0]), awayName = strip(parts[1]);
    const hs = (c.team_stats && c.team_stats.home_team_home_stats) || {};
    const as = (c.team_stats && c.team_stats.away_team_away_stats) || {};
    const api = c.api_predictions || {};
    const poisson = api.poisson_distribution || null;
    const home = {
      id: null, name: homeName, logo: null, form: null, played: null, wins: null, draws: null, loses: null,
      gf: num(hs.goals_for_avg), ga: num(hs.goals_against_avg),
      minuteFor: minuteBuckets(hs.goals_by_minute), minuteAgainst: minuteBuckets(null), underOver: hs.under_over_history || null
    };
    const away = {
      id: null, name: awayName, logo: null, form: null, played: null, wins: null, draws: null, loses: null,
      gf: num(as.goals_for_avg), ga: num(as.goals_against_avg),
      minuteFor: minuteBuckets(as.goals_by_minute), minuteAgainst: minuteBuckets(null), underOver: as.under_over_history || null
    };
    const h2h = (c.recent_h2h_scores || []).map(s => {
      const m = String(s).match(/(\d+)\s*-\s*(\d+)/);
      return m ? { home: +m[1], away: +m[2], total: +m[1] + +m[2] } : null;
    }).filter(Boolean);
    const odds = (c.over_under_odds || []).map(b => ({
      bookmaker: b.bookmaker || '未知公司',
      values: (b.values || []).map(v => ({ line: num(v.value), over: num(v.over), under: num(v.under) })).filter(v => v.line !== null)
    }));
    const injRaw = (c.injuries || []).map(i => {
      if (typeof i.player === 'object' && i.player) return i;
      return { team: i.team, player: { name: i.player, type: i.type, reason: i.reason, position: i.position } };
    });
    return {
      meta: { fixtureId: null, league: null, country: null, season: null, date: null, round: null, venue: null, apiAdvice: null },
      home, away,
      comparison: {
        att: (api.att_def_comparison && api.att_def_comparison.att) || null,
        def: (api.att_def_comparison && api.att_def_comparison.def) || null,
        form: null, poisson
      },
      apiGoals: api.goals_expected || null,
      apiUnderOver: api.under_over_advice || null,
      h2h,
      history: { home: [], away: [] },
      odds,
      injuries: normalizeInjuries(injRaw, positionMap(bundle || {}), home, away),
      xg: { home: [], away: [] }
    };
  }

  // ---------- 分析 ----------
  function xgSummary(list) {
    const arr = (list || []).filter(x => Number.isFinite(x.xg));
    if (!arr.length) return { n: 0, factor: 1, note: null, xg: null, goals: null, sog: null };
    const xg = mean(arr.map(x => x.xg));
    const withGoals = arr.filter(x => Number.isFinite(x.goals));
    const goals = withGoals.length ? mean(withGoals.map(x => x.goals)) : null;
    const sogList = arr.filter(x => Number.isFinite(x.sog));
    const sog = sogList.length ? mean(sogList.map(x => x.sog)) : null;
    let factor = 1, note = null;
    if (withGoals.length >= 2 && goals !== null) {
      const diff = (goals - xg) * withGoals.length;
      if (diff >= 1.5) { factor = 0.93; note = `近 ${withGoals.length} 场场均进球 ${round(goals, 2)} 高于 xG ${round(xg, 2)}，存在超水平发挥的回归风险`; }
      else if (diff <= -1.5) { factor = 1.07; note = `近 ${withGoals.length} 场 xG ${round(xg, 2)} 高于实际进球 ${round(goals, 2)}，属于得势不得分，存在均值回归上行空间`; }
      else note = `近 ${withGoals.length} 场场均 xG ${round(xg, 2)}、实际进球 ${round(goals, 2)}，表现与机会创造基本匹配`;
    }
    return { n: arr.length, factor, note, xg: round(xg, 2), goals: round(goals, 2), sog: round(sog, 1) };
  }

  function injurySummary(list) {
    const out = {
      list: list || [],
      home: { attackers: [], defenders: [], ownFactor: 1, defFactor: 1 },
      away: { attackers: [], defenders: [], ownFactor: 1, defFactor: 1 }
    };
    (list || []).forEach(i => {
      const side = i.side;
      if (side !== 'home' && side !== 'away') return;
      const bucket = i.category === 'FW' || i.category === 'MF' ? 'attackers' : (i.category === 'DF' || i.category === 'GK' ? 'defenders' : null);
      if (!bucket) return;
      out[side][bucket].push(i.player);
    });
    ['home', 'away'].forEach(side => {
      const s = out[side];
      s.ownFactor = clamp(1 - 0.06 * s.attackers.length, 0.8, 1);
      s.defFactor = clamp(1 + 0.06 * s.defenders.length, 1, 1.2);
    });
    return out;
  }

  function timingSummary(home, away, lambdaHome, lambdaAway) {
    const rows = [
      { key: 'homeFor', label: `${home.name} 进球`, m: home.minuteFor, w: lambdaHome },
      { key: 'homeAgainst', label: `${home.name} 失球`, m: home.minuteAgainst, w: lambdaAway },
      { key: 'awayFor', label: `${away.name} 进球`, m: away.minuteFor, w: lambdaAway },
      { key: 'awayAgainst', label: `${away.name} 失球`, m: away.minuteAgainst, w: lambdaHome }
    ].filter(r => r.m && r.m.valid);
    const match = {};
    let totalW = 0;
    BUCKETS.forEach(b => { match[b] = 0; });
    rows.forEach(r => {
      const sum = BUCKETS.reduce((s, b) => s + (r.m.buckets[b] || 0), 0) || 1;
      BUCKETS.forEach(b => { match[b] += (r.m.buckets[b] || 0) / sum * r.w; });
      totalW += r.w;
    });
    let firstHalf = 0, secondHalf = 0, late = 0;
    if (totalW > 0) {
      BUCKETS.forEach(b => { match[b] /= totalW; });
      firstHalf = match['0-15'] + match['16-30'] + match['31-45'];
      secondHalf = match['46-60'] + match['61-75'] + match['76-90'];
      late = match['76-90'];
    }
    let label = '进球时段数据未提供';
    if (rows.length) {
      if (late >= 0.25) label = '尾声阶段进球占比高，绝杀/绝平风险大';
      else if (secondHalf >= 0.58) label = '半场闷战、下半场发力';
      else if (firstHalf >= 0.47) label = '早早破局倾向';
      else label = '上下半场进球分布均衡';
    }
    return { rows, match: totalW > 0 ? match : null, firstHalf, secondHalf, late, label };
  }

  function analyzeMarket(odds, lambdaTotal) {
    const empty = { available: false, mainLine: null, over: null, under: null, impliedOver: null, modelOver: null, lambdaMarket: null, delta: null, label: '未提供大小球盘口', type: 'none', rows: [] };
    if (!odds || !odds.length) return empty;
    const rows = [];
    odds.forEach(b => {
      const vals = b.values.filter(v => v.over && v.under);
      if (!vals.length) return;
      const main = vals.reduce((m, v) => (Math.abs(v.over - v.under) < Math.abs(m.over - m.under) ? v : m));
      const implied = impliedOver(main.over, main.under);
      const model = pOver(lambdaTotal, main.line);
      rows.push({ bookmaker: b.bookmaker, line: main.line, over: main.over, under: main.under, impliedOver: implied, modelOver: model, edge: model - implied });
    });
    if (!rows.length) return empty;
    // 主流盘口线：各公司主线的众数（并列时取较小的中位线）
    const freq = {};
    rows.forEach(r => { freq[r.line] = (freq[r.line] || 0) + 1; });
    const sorted = rows.map(r => r.line).sort((x, y) => x - y);
    const median = sorted[Math.floor((sorted.length - 1) / 2)];
    const candidates = Object.keys(freq).map(Number).sort((x, y) => (freq[y] - freq[x]) || (Math.abs(x - median) - Math.abs(y - median)));
    const mainLine = candidates[0];
    const atLine = [];
    odds.forEach(b => b.values.forEach(v => { if (v.line === mainLine && v.over && v.under) atLine.push(v); }));
    const over = mean(atLine.map(v => v.over));
    const under = mean(atLine.map(v => v.under));
    const implied = impliedOver(over, under);
    const model = pOver(lambdaTotal, mainLine);
    const lambdaMarket = invertPoisson(implied, mainLine);
    const delta = lambdaTotal - lambdaMarket;
    let type, label;
    if (Math.abs(delta) < 0.25) { type = 'aligned'; label = '盘口与模型基本一致'; }
    else if (delta > 0) { type = 'low'; label = delta >= 0.45 ? '市场低开：模型预期明显高于盘口，需警惕' : '模型预期略高于盘口'; }
    else { type = 'high'; label = delta <= -0.45 ? '市场高开：模型预期明显低于盘口，需警惕' : '模型预期略低于盘口'; }
    return { available: true, mainLine, over, under, impliedOver: implied, modelOver: model, lambdaMarket, delta, label, type, rows };
  }

  function analyze(input) {
    const h = input.home || {}, a = input.away || {};
    const cmp = input.comparison || {};
    const poisson = cmp.poisson || null;
    const notes = [];

    const apiH = lambdaFromDist(poisson && poisson.home), apiA = lambdaFromDist(poisson && poisson.away);
    // 攻防期望：取“本队进球”与“对手失球”的均值，并向联赛均值做小样本收缩（先验按 4 场计）
    const muH = input.leagueMeans && validLambda(input.leagueMeans.home) ? input.leagueMeans.home : AVG_HOME;
    const muA = input.leagueMeans && validLambda(input.leagueMeans.away) ? input.leagueMeans.away : AVG_AWAY;
    const shrink = (v, n, prior) => {
      if (!validLambda(v)) return null;
      const w = n === null || n === undefined ? 6 : n;
      const k = SHRINK_K;
      return (w * v + k * prior) / (w + k);
    };
    const parts = {
      homeGf: shrink(h.gf, h.played, muH), awayGa: shrink(a.ga, a.played, muA),
      awayGf: shrink(a.gf, a.played, muA), homeGa: shrink(h.ga, h.played, muH)
    };
    const statsH = mean([parts.homeGf, parts.awayGa].filter(validLambda));
    const statsA = mean([parts.awayGf, parts.homeGa].filter(validLambda));
    notes.push(`联赛场均进球基准（主 ${round(muH, 2)} / 客 ${round(muA, 2)}${input.leagueMeans ? `，取自 ${input.leagueMeans.n} 场已完赛` : '，接口样本不足，采用通用值'}）`);
    [[`${h.name} 主场场均进球`, h.gf, parts.homeGf], [`${a.name} 客场场均进球`, a.gf, parts.awayGf]].forEach(p => {
      if (validLambda(p[1]) && validLambda(p[2]) && p[1] - p[2] >= 0.3) notes.push(`${p[0]} ${round(p[1], 2)} 样本偏小（${p[1] - p[2] >= 1 ? '明显偏离常态' : '波动较大'}），已收缩为 ${round(p[2], 2)}`);
    });
    [[`${h.name} 主场场均失球`, h.ga, parts.homeGa], [`${a.name} 客场场均失球`, a.ga, parts.awayGa]].forEach(p => {
      if (validLambda(p[1]) && validLambda(p[2]) && p[1] - p[2] >= 0.3) notes.push(`${p[0]} ${round(p[1], 2)} 样本偏小，已收缩为 ${round(p[2], 2)}`);
    });
    let lambdaHome = mean([apiH, statsH].filter(validLambda));
    let lambdaAway = mean([apiA, statsA].filter(validLambda));
    const fallbackHome = lambdaHome === null, fallbackAway = lambdaAway === null;
    if (fallbackHome || fallbackAway) notes.push('攻防数据不足，部分期望采用通用主客场均值（主 1.45 / 客 1.15）');
    if (lambdaHome === null) lambdaHome = AVG_HOME;
    if (lambdaAway === null) lambdaAway = AVG_AWAY;
    const baseTotal = lambdaHome + lambdaAway;
    const steps = [{ label: '基础期望（主客场攻防均值，小样本已收缩）', home: lambdaHome, away: lambdaAway, total: baseTotal, factor: 1 }];

    const histH = overRates(input.history && input.history.home);
    const histA = overRates(input.history && input.history.away);
    const histH2h = overRates((input.h2h || []).map(m => m.total));
    let histFactor = 1;
    if (histH || histA || histH2h) {
      const o = mean([histH ? histH.over25 : null, histA ? histA.over25 : null, histH2h ? histH2h.over25 : null].filter(v => v !== null));
      histFactor = 1 + clamp((o - 0.5) * 0.3, -0.15, 0.15);
      steps.push({ label: '历史大球率修正', home: lambdaHome * histFactor, away: lambdaAway * histFactor, total: baseTotal * histFactor, factor: histFactor });
    }
    lambdaHome *= histFactor;
    lambdaAway *= histFactor;

    const xgH = xgSummary(input.xg && input.xg.home);
    const xgA = xgSummary(input.xg && input.xg.away);
    if (xgH.factor !== 1 || xgA.factor !== 1) {
      steps.push({ label: 'xG 回归修正', home: lambdaHome * xgH.factor, away: lambdaAway * xgA.factor, total: lambdaHome * xgH.factor + lambdaAway * xgA.factor, factor: null });
    }
    lambdaHome *= xgH.factor;
    lambdaAway *= xgA.factor;

    const inj = injurySummary(input.injuries);
    const injHome = inj.home.ownFactor * inj.away.defFactor;
    const injAway = inj.away.ownFactor * inj.home.defFactor;
    if (injHome !== 1 || injAway !== 1) {
      steps.push({ label: '伤停位置修正', home: lambdaHome * injHome, away: lambdaAway * injAway, total: lambdaHome * injHome + lambdaAway * injAway, factor: null });
    }
    lambdaHome *= injHome;
    lambdaAway *= injAway;

    // 历史复盘修正：用该队过往“预期与实际”的平均偏差调整进球 / 失球期望
    const lgIn = input.ledger || {};
    const biasHome = ledgerBias(lgIn.home), biasAway = ledgerBias(lgIn.away);
    const ledHome = 0.5 * (biasHome.bF + biasAway.bA);
    const ledAway = 0.5 * (biasAway.bF + biasHome.bA);
    if (Math.abs(ledHome) > 0.01 || Math.abs(ledAway) > 0.01) {
      lambdaHome += ledHome;
      lambdaAway += ledAway;
      steps.push({ label: `历史复盘修正（主队 ${biasHome.n} 场 / 客队 ${biasAway.n} 场记录）`, home: lambdaHome, away: lambdaAway, total: lambdaHome + lambdaAway, factor: null });
    }
    // 环境修正：天气（大风、降雨、雷暴、高温）与裁判执法倾向，幅度封顶 ±12%
    const env = envAdjust(input);
    if (Math.abs(env.factor - 1) > 0.001) {
      lambdaHome *= env.factor;
      lambdaAway *= env.factor;
      steps.push({ label: `环境修正（${env.tags.join('、')}）`, home: lambdaHome, away: lambdaAway, total: lambdaHome + lambdaAway, factor: env.factor });
    }
    // 球队内部因素：主力缺阵（射手 / 核心 / 后防）、轮换、赛程密集
    const inner = innerFactors(input);
    const lf = inner.home.factor, af = inner.away.factor;
    const gHome = lf.home * af.away, gAway = lf.away * lf.home;
    if (Math.abs(gHome - 1) > 0.001 || Math.abs(gAway - 1) > 0.001) {
      lambdaHome *= gHome;
      lambdaAway *= gAway;
      steps.push({ label: `球队内部因素修正（${inner.tags.join('、')}）`, home: lambdaHome, away: lambdaAway, total: lambdaHome + lambdaAway, factor: null });
    }
    lambdaHome = clamp(lambdaHome, 0.3, 5);
    lambdaAway = clamp(lambdaAway, 0.3, 5);

    // 市场校准：模型预期与盘口隐含预期按 6:4 融合，降低单一模型的波动（提高稳定性）
    const preMarket = analyzeMarket(input.odds, lambdaHome + lambdaAway);
    if (preMarket.available && num(preMarket.lambdaMarket) !== null) {
      const modelTotal = lambdaHome + lambdaAway;
      const target = 0.6 * modelTotal + 0.4 * preMarket.lambdaMarket;
      const k = modelTotal > 0 ? target / modelTotal : 1;
      if (Math.abs(k - 1) > 0.001) {
        lambdaHome *= k;
        lambdaAway *= k;
        steps.push({ label: '市场校准（模型 60% + 市场盘口 40%）', home: lambdaHome, away: lambdaAway, total: lambdaHome + lambdaAway, factor: null });
      }
    }

    // 盘口变化修正：升盘表示市场向大球移动，降盘反之；水位变化作为次要信号
    let marketTrend = null;
    if (input.marketTrend && preMarket.available) {
      const dl = num(input.marketTrend.lineDelta) || 0;
      const dp = num(input.marketTrend.impliedDelta) || 0;
      const raw = 0.12 * dl + 0.3 * dp;
      const tf = 1 + clamp(raw, -0.1, 0.1);
      if (Math.abs(tf - 1) > 0.001) {
        const before = lambdaHome + lambdaAway;
        lambdaHome *= tf;
        lambdaAway *= tf;
        steps.push({ label: '盘口变化修正（升盘/降盘 + 水位）', home: lambdaHome, away: lambdaAway, total: lambdaHome + lambdaAway, factor: tf });
      }
      marketTrend = {
        openLine: num(input.marketTrend.openLine),
        currentLine: preMarket.mainLine,
        lineDelta: dl,
        impliedDelta: dp,
        factor: tf,
        direction: dl > 0.01 ? '升盘' : (dl < -0.01 ? '降盘' : (dp > 0.03 ? '大球水位走低' : dp < -0.03 ? '小球水位走低' : '盘口稳定'))
      };
    }

    const lambdaTotal = lambdaHome + lambdaAway;
    const dist = distTotal(lambdaTotal);
    const lines = [1.5, 2.5, 3.5].map(L => ({ line: L, over: pOver(lambdaTotal, L), under: 1 - pOver(lambdaTotal, L) }));
    const market = analyzeMarket(input.odds, lambdaTotal);
    const refLine = market.available ? market.mainLine : 2.5;
    const pRef = pOver(lambdaTotal, refLine);

    let type, label, strength;
    if (lambdaTotal >= 3.25) { type = 'over'; label = '大球倾向'; strength = '强'; }
    else if (lambdaTotal >= 2.9) { type = 'over'; label = '大球倾向'; strength = '中'; }
    else if (lambdaTotal > 2.55) { type = 'neutral'; label = '观望'; strength = '中性'; }
    else if (lambdaTotal > 2.2) { type = 'under'; label = '小球倾向'; strength = '中'; }
    else { type = 'under'; label = '小球倾向'; strength = '强'; }
    // 方向必须与主流盘口线一致：模型在该线上的大球概率不足 50%（或小球不足 50%）时，不下方向性结论
    if (type === 'over' && pRef < 0.5) { type = 'neutral'; label = '观望'; strength = '中性'; }
    if (type === 'under' && pRef > 0.5) { type = 'neutral'; label = '观望'; strength = '中性'; }

    const lowSample = [h, a].some(t => t.played !== null && t.played !== undefined && t.played < 5);
    const divergent = market.available && Math.abs(market.delta) >= 0.45;
    // 与市场明显背离时不下“强”的判断
    if (divergent && strength === '强') strength = '中';
    let confidence = clamp(0.5 + (Math.abs(lambdaTotal - 2.75) / 0.75) * 0.45, 0.35, 0.95);
    if (divergent) confidence -= 0.15;
    if (lowSample) confidence -= 0.1;
    confidence = clamp(confidence, 0.3, 0.95);
    const confidenceLabel = confidence >= 0.72 ? '高' : (confidence >= 0.55 ? '中' : '低');

    let best = 0;
    dist.forEach((d, i) => { if (d.p > dist[best].p) best = i; });
    const lo = Math.max(0, dist[best].k - 1);
    const hi = Math.min(MAX_GOALS, dist[best].k + 1);
    const cover = dist.filter(d => d.k >= lo && d.k <= hi).reduce((s, d) => s + d.p, 0);

    const timing = timingSummary(h, a, lambdaHome, lambdaAway);

    // 核心依据（按决定性排序，取 3 条）
    const bullets = [];
    if (validLambda(statsH) && validLambda(statsA)) {
      bullets.push({ score: 3, text: `主队主场场均进 ${round(h.gf, 2)} / 失 ${round(h.ga, 2)}，客队客场场均进 ${round(a.gf, 2)} / 失 ${round(a.ga, 2)}，攻防期望合计 ${round(statsH + statsA, 2)} 球` });
    }
    if (market.available) {
      bullets.push({ score: 3, text: `主流盘口 ${mainLineLabel(market.mainLine)}，大球赔率 ${round(market.over, 2)}（去水后隐含 ${pctText(market.impliedOver)}），模型 P(大) = ${pctText(pRef)}，${market.label}` });
    }
    if (histH || histA) {
      const parts = [];
      if (histH) parts.push(`主队近 ${histH.n} 场大 2.5 率 ${pctText(histH.over25)}`);
      if (histA) parts.push(`客队近 ${histA.n} 场大 2.5 率 ${pctText(histA.over25)}`);
      if (histH2h) parts.push(`交锋近 ${histH2h.n} 场场均 ${round(histH2h.avgTotal, 2)} 球`);
      bullets.push({ score: 2.5, text: parts.join('，') });
    } else if (histH2h) {
      bullets.push({ score: 2.5, text: `交锋近 ${histH2h.n} 场场均 ${round(histH2h.avgTotal, 2)} 球，大 2.5 率 ${pctText(histH2h.over25)}` });
    }
    if (apiH !== null || apiA !== null) {
      bullets.push({ score: 2, text: `API 泊松期望：主队 ${apiH !== null ? round(apiH, 2) : '—'} 球、客队 ${apiA !== null ? round(apiA, 2) : '—'} 球` });
    }    if (xgH.note && xgH.factor !== 1) bullets.push({ score: 2, text: `主队 ${xgH.note}（xG 回归修正）` });
    if (xgA.note && xgA.factor !== 1) bullets.push({ score: 2, text: `客队 ${xgA.note}（xG 回归修正）` });
    if (timing.match) bullets.push({ score: 1.5, text: `进球时段：${timing.label}（上半场 ${pctText(timing.firstHalf)} / 下半场 ${pctText(timing.secondHalf)}）` });
    const knownInj = inj.list.filter(i => i.side && i.category);
    if (knownInj.length) bullets.push({ score: 1.5, text: `伤停：${knownInj.map(i => `${i.team || (i.side === 'home' ? h.name : a.name)}的${i.categoryZh}${i.player}`).join('、')}缺阵` });
    bullets.sort((x, y) => y.score - x.score);
    if (bullets.length > 3) bullets.length = 3;
    if (bullets.length < 3) {
      bullets.push({ score: 0, text: `模型最终预期总进球 ${round(lambdaTotal, 2)} 球，最可能落点为 ${lo} - ${hi} 球（覆盖 ${pctText(cover)}）` });
    }

    // 反向风险（1-2 条）
    const risks = [];
    if (divergent) risks.push({ score: 3, text: `市场背离：模型预期 ${round(lambdaTotal, 2)} 球，而盘口隐含 ${round(market.lambdaMarket, 2)} 球（Δ ${round(market.delta, 2)}），市场可能已计入模型未覆盖的变量（轮换、天气、场地、战意）` });
    if (knownInj.length) {
      risks.push({ score: 2, text: `伤停变量：${knownInj.map(i => `${i.player}（${i.categoryZh}）`).join('、')}缺阵，${injHome < 1 || injAway < 1 ? '进攻组织与防线稳定性可能进一步偏离模型假设' : '对位与替补深度难以量化'}` });
    }
    if (xgH.factor < 1) risks.push({ score: 2, text: `主队近期实际进球高于 xG，若回归均值，主队进球期望将下修` });
    if (xgA.factor < 1) risks.push({ score: 2, text: `客队近期实际进球高于 xG，若回归均值，客队进球期望将下修` });
      if (lowSample) risks.push({ score: 1.5, text: `样本量不足（主/客场场次少于 5 场），均值估计的波动较大` });
    if (!inj.list.length) risks.push({ score: 1, text: `未提供伤停，按常规主力阵容评估；临场首发与轮换未纳入模型` });
    risks.push({ score: 0.5, text: `红牌、早进球等节奏事件会改变进球分布；模型基于两队进球相互独立的泊松假设，未做低比分修正` });
    risks.sort((x, y) => y.score - x.score);
    risks.length = Math.min(risks.length, 2);

    const missing = [];
    if (!poisson || apiH === null && apiA === null) missing.push('API 逐球泊松分布');
    if (!market.available) missing.push('大小球盘口');
    if (!input.injuries || !input.injuries.length) missing.push('伤停');
    if (!histH && !histA && !histH2h) missing.push('历史赛果');
    if (!xgH.n && !xgA.n) missing.push('xG / 射正');
    if (!timing.match) missing.push('进球时段');

    return {
      meta: input.meta || {},
      home: h, away: a,
      comparison: cmp,
      api: { goals: input.apiGoals || null, underOver: input.apiUnderOver || null },
      lambda: {
        apiHome: round(apiH, 2), apiAway: round(apiA, 2),
        statsHome: round(statsH, 2), statsAway: round(statsA, 2),
        home: round(lambdaHome, 2), away: round(lambdaAway, 2), total: round(lambdaTotal, 2),
        baseTotal: round(baseTotal, 2), steps, notes
      },
      dist, lines,
      verdict: { type, label, strength, range: { lo, hi, cover }, confidence, confidenceLabel, divergent: !!divergent, refLine, pRef },
      market,
      history: { home: histH, away: histA, h2h: histH2h },
      timing,
      injuries: inj,
      xg: { home: xgH, away: xgA },
      h2h: input.h2h || [],
      bullets: bullets.map(b => b.text),
      risks: risks.map(r => r.text),
      missing,
      ledger: { home: biasHome, away: biasAway },
      inner,
      environment: {
        weather: input.weather || null,
        venue: input.meta.venue || null,
        referee: input.meta.referee || null,
        refereeStats: input.refereeStats || null,
        notes: env.notes,
        tags: env.tags,
        factor: env.factor
      },
      marketTrend
    };
  }

  // 球队内部因素（经验规则）：返回每队的进攻 / 防守影响系数与说明
  // factor.home 影响该队进球，factor.away 影响对方进球（即该队防守受损时对方进球上调）
  function innerFactors(input) {
    const notes = [];
    const tags = [];
    const sides = ['home', 'away'];
    const out = {};
    const kickoff = input.meta && input.meta.date ? new Date(input.meta.date).getTime() : null;
    const cup = !!(input.meta && input.meta.isCup);
    const restDays = {};
    sides.forEach(side => {
      const team = input[side];
      const players = (input.playerStats && input.playerStats[side]) || [];
      const totalGoals = num(team.gfTotal);
      const played = num(team.playedTotal);
      const contrib = players.reduce((s, p) => s + p.goals + 0.5 * p.assists, 0);
      const ranked = players.slice().sort((a, b) => b.goals - a.goals);
      players.forEach(p => { p.goalRank = ranked.indexOf(p) + 1; });
      const topStarts = players.slice().sort((a, b) => b.starts - a.starts).slice(0, 11);
      const expectedStarts = topStarts.reduce((s, p) => s + p.starts, 0);
      const line = input.lineups && input.lineups[side];
      const injured = input.injuries.filter(i => i.side === side);
      const missing = new Map();
      injured.forEach(i => {
        const p = players.find(x => String(x.id) === String(i.playerId)) || players.find(x => x.name === i.player);
        if (!p) return;
        missing.set(String(p.id), { p, why: i.type === 'Questionable' ? '出战成疑' : '缺阵', scale: i.type === 'Questionable' ? 0.5 : 1 });
      });
      if (line && players.length) {
        topStarts.slice(0, 6).forEach(p => {
          if (!line.startIds.some(id => String(id) === String(p.id))) {
            missing.set(String(p.id), { p, why: line.subIds.some(id => String(id) === String(p.id)) ? '替补席' : '未进首发', scale: 0.7 });
          }
        });
      }
      let att = 0, def = 0;
      const list = [];
      missing.forEach(m => {
        const p = m.p;
        const share = totalGoals ? p.goals / totalGoals : 0;
        const cShare = contrib ? (p.goals + 0.5 * p.assists) / contrib : 0;
        const appShare = played ? p.starts / played : 0;
        const t = [];
        let a = 0, d = 0;
        if (p.goals >= 3 && (share >= 0.2 || p.goalRank <= 2)) { t.push('主力射手'); a += 0.5 + Math.min(0.5, share * 2); }
        else if (p.goals + p.assists >= 4 && cShare >= 0.15) { t.push('进攻核心'); a += 0.4 + Math.min(0.6, cShare * 2); }
        if (p.rating >= 7.2 && appShare >= 0.5) { t.push('核心球员'); a += Math.max(0, 0.35 - a); d += 0.1; }
        if ((p.pos === 'Defender' || p.pos === 'Goalkeeper') && appShare >= 0.6) { t.push(p.pos === 'Goalkeeper' ? '主力门将' : '后防主力'); d += 0.5 + Math.min(0.3, appShare * 0.3); }
        if (!t.length) { if (appShare >= 0.5) t.push('轮换球员'); else return; }
        att += a * m.scale; def += d * m.scale;
        list.push({ name: p.name, tags: t, why: m.why });
      });
      att = Math.min(1, att); def = Math.min(1, def);
      let rot = 1;
      if (line && expectedStarts > 0) {
        const actual = line.startIds.reduce((s, id) => s + ((players.find(p => String(p.id) === String(id)) || {}).starts || 0), 0);
        rot = Math.max(0, Math.min(1, actual / expectedStarts));
      }
      const rotFactor = line ? 0.93 + 0.07 * rot : 1;
      // 赛程密集：上一场到本场、本场到下一场的间隔天数，以及近 14 天场次
      const dates = (input.teamFixtures && input.teamFixtures[side]) || [];
      const before = dates.filter(t => t < kickoff);
      const after = dates.filter(t => t > kickoff);
      const last = before.length ? Math.max.apply(null, before) : null;
      const next = after.length ? Math.min.apply(null, after) : null;
      const rest = last !== null && kickoff ? (kickoff - last) / 864e5 : null;
      const toNext = next !== null && kickoff ? (next - kickoff) / 864e5 : null;
      const recent = kickoff ? dates.filter(t => t < kickoff && t >= kickoff - 14 * 864e5).length : null;
      restDays[side] = { rest, toNext, recent };
      let tag = [];
      let fHome = (1 - 0.08 * att) * rotFactor;
      let fAway = 1 + 0.06 * def;
      if (line && rot < 0.8) { tag.push('轮换'); notes.push(`${team.name} 首发与常用阵容差异较大（主力首发保留约 ${Math.round(rot * 100)}%），可能大幅轮换`); }
      if (!line && cup) { tag.push('杯赛轮换风险'); notes.push(`${team.name} 本场为杯赛，存在轮换可能（首发名单公布后可重新分析确认）`); }
      if (rest !== null && rest <= 2.5) { tag.push('赛程密集'); fHome *= 0.985; notes.push(`${team.name} 距上一场比赛仅约 ${Math.round(rest)} 天，体能受影响`); }
      if (recent !== null && recent >= 4) { tag.push('赛程密集'); fHome *= 0.985; notes.push(`${team.name} 近 14 天已赛 ${recent} 场，赛程密集`); }
      list.forEach(x => { tag.push(x.tags[0]); notes.push(`${team.name}：${x.name}（${x.tags.join(' / ')}）${x.why}`); });
      out[side] = { factor: { home: fHome, away: fAway }, missing: list, rotation: line ? rot : null, rest: restDays[side], tags: tag };
      tag.forEach(t => { if (tags.indexOf(t) < 0) tags.push(t); });
    });
    return { home: out.home, away: out.away, notes, tags };
  }

  // 环境因素对总进球的影响（经验规则，幅度封顶 ±12%，仅作小幅修正）
  function envAdjust(input) {
    let f = 1;
    const notes = [];
    const tags = [];
    const w = input.weather;
    if (w && typeof w === 'object') {
      if (Number.isFinite(w.wind) && w.wind >= 14) {
        f *= 0.92; tags.push('大风');
        notes.push(`预报风速约 ${Math.round(w.wind)} 米/秒，大风会明显影响长传和射门，总进球预期下调约 8%`);
      } else if (Number.isFinite(w.wind) && w.wind >= 10) {
        f *= 0.95; tags.push('风');
        notes.push(`预报风速约 ${Math.round(w.wind)} 米/秒，对传球和射门有一定影响，总进球预期下调约 5%`);
      }
      if ((Number.isFinite(w.precip) && w.precip >= 4) || (Number.isFinite(w.code) && w.code >= 95)) {
        f *= 0.95; tags.push(w.code >= 95 ? '雷暴' : '降雨');
        notes.push(w.code >= 95 ? '预报有雷暴，比赛节奏和地面配合受影响，总进球预期下调约 5%' : `预报降水量约 ${w.precip} 毫米，场地湿滑、节奏放慢，总进球预期下调约 5%`);
      }
      if (Number.isFinite(w.temp) && w.temp >= 30) {
        f *= 0.96; tags.push('高温');
        notes.push(`预报气温约 ${Math.round(w.temp)}°C，高温会降低下半场强度，总进球预期下调约 4%`);
      }
    }
    const ref = input.refereeStats;
    if (ref && ref.n >= 4 && Number.isFinite(ref.avg)) {
      if (ref.avg >= 3.3) {
        f *= 1.03; tags.push('裁判');
        notes.push(`裁判 ${input.meta.referee} 在本机已复盘的 ${ref.n} 场比赛中场均 ${round(ref.avg, 2)} 球，高于常态，总进球预期上调约 3%`);
      } else if (ref.avg <= 2.2) {
        f *= 0.97; tags.push('裁判');
        notes.push(`裁判 ${input.meta.referee} 在本机已复盘的 ${ref.n} 场比赛中场均 ${round(ref.avg, 2)} 球，低于常态，总进球预期下调约 3%`);
      }
    }
    f = Math.max(0.88, Math.min(1.12, f));
    return { factor: f, notes, tags };
  }

  // ---------- 复盘与球队数据记录 ----------
  // 流程：比赛结束满 60 分钟后取最终比分 → 判定方向 / 区间是否命中 → 归因 → 记入球队记录（预期与实际的偏差）
  // 球队记录在下一次分析中作为修正项：场次越多，对“该队进球 / 失球预期”的修正越可信。
  const FT_STATUS = ['FT', 'AET', 'PEN'];
  const MATCH_MINUTES = 115;      // 90 分钟 + 中场休息 + 补时的估计
  const REVIEW_DELAY_MIN = 60;
  const LEDGER_MAX = 10;
  const LEDGER_K = 4;
  const LEDGER_CAP = 0.3;

  function ledgerBias(entry) {
    const rec = entry && Array.isArray(entry.rec) ? entry.rec : [];
    const n = rec.length;
    if (!n) return { n: 0, rawF: null, rawA: null, bF: 0, bA: 0 };
    const rawF = mean(rec.map(r => r[0]));
    const rawA = mean(rec.map(r => r[1]));
    const w = n / (n + LEDGER_K);
    return { n, rawF, rawA, bF: clamp(rawF * w, -LEDGER_CAP, LEDGER_CAP), bA: clamp(rawA * w, -LEDGER_CAP, LEDGER_CAP) };
  }

  function ledgerUpdate(ledger, record, review) {
    const out = ledger || {};
    const add = (team, eFor, aFor, eAgainst, aAgainst) => {
      if (!team || team.id === null || team.id === undefined) return;
      const key = String(team.id);
      const e = out[key] || { name: team.name, zh: team.zh || null, rec: [] };
      if (team.zh) e.zh = team.zh;
      e.rec.push([aFor - eFor, aAgainst - eAgainst]);
      if (e.rec.length > LEDGER_MAX) e.rec.splice(0, e.rec.length - LEDGER_MAX);
      out[key] = e;
    };
    const lam = record.prep.lambda;
    add(record.home, lam.home, review.homeGoals, lam.away, review.awayGoals);
    add(record.away, lam.away, review.awayGoals, lam.home, review.homeGoals);
    return out;
  }

  function buildReview(record, fixture, now) {
    const fx = fixture.fixture || {};
    const status = fx.status && fx.status.short;
    if (FT_STATUS.indexOf(status) < 0) return { status: 'pending', reason: 'notFinished' };
    const kickoff = (fx.timestamp || 0) * 1000;
    if (now < kickoff + (MATCH_MINUTES + REVIEW_DELAY_MIN) * 60000) return { status: 'pending', reason: 'tooEarly' };
    const g = fixture.goals || {};
    const gh = num(g.home), ga = num(g.away);
    if (gh === null || ga === null) return { status: 'pending', reason: 'noScore' };

    const P = record.prep || {};
    const lam = P.lambda || {};
    const v = P.verdict || {};
    const total = gh + ga;
    const ht = fixture.score && fixture.score.halftime;
    const htTotal = ht && num(ht.home) !== null && num(ht.away) !== null ? num(ht.home) + num(ht.away) : null;

    const line = num(v.refLine);
    let direction = 'none';
    if (line !== null && v.type === 'over') direction = total > line ? 'win' : (total === line ? 'push' : 'loss');
    else if (line !== null && v.type === 'under') direction = total < line ? 'win' : (total === line ? 'push' : 'loss');
    const range = !!(v.range && total >= v.range.lo && total <= v.range.hi);

    const lamHome = num(lam.home), lamAway = num(lam.away), lamTotal = num(lam.total);
    const errHome = lamHome !== null ? gh - lamHome : null;
    const errAway = lamAway !== null ? ga - lamAway : null;
    const errTotal = lamTotal !== null ? total - lamTotal : null;
    const reasons = [];

    if (lamTotal !== null) {
      const dir = errTotal < -0.5 ? '偏高' : (errTotal > 0.5 ? '偏低' : '基本准确');
      reasons.push(`总进球：模型预期 ${round(lamTotal, 2)} 球，实际 ${total} 球，预期${dir}（偏差 ${errTotal >= 0 ? '+' : ''}${round(errTotal, 2)}）`);
    }
    if (errHome !== null && errAway !== null) {
      const main = Math.abs(errHome) >= Math.abs(errAway) ? '主队' : '客队';
      reasons.push(`误差来源：偏差主要来自${main}进球端（主队预期 ${round(lamHome, 2)} 球、实际 ${gh} 球；客队预期 ${round(lamAway, 2)} 球、实际 ${ga} 球）`);
    }

    const mk = P.market;
    if (mk && mk.available && num(mk.lambdaMarket) !== null && lamTotal !== null) {
      const dModel = Math.abs(errTotal), dMarket = Math.abs(total - mk.lambdaMarket);
      if (dMarket < dModel - 0.15) reasons.push(`市场更准：盘口隐含 ${round(mk.lambdaMarket, 2)} 球，比模型更接近实际。教训：此类对阵应提高对盘口定价的参考权重`);
      else if (dModel < dMarket - 0.15) reasons.push(`模型更准：盘口隐含 ${round(mk.lambdaMarket, 2)} 球，偏离实际更多。结论：本场模型的攻防均值信号有效`);
      else reasons.push(`市场与模型偏离度相近（盘口隐含 ${round(mk.lambdaMarket, 2)} 球），两者均未明显占优`);
    }

    const hs = P.history || {};
    const rates = [hs.home && hs.home.over25, hs.away && hs.away.over25].filter(x => x !== null && x !== undefined);
    if (direction === 'loss' && rates.length) {
      const avg = mean(rates);
      if (v.type === 'over' && avg < 0.5) reasons.push(`历史信号不一致：赛前两队大 2.5 率均值为 ${pctText(avg)}，本就不支持大球，模型被场均数据带偏。教训：历史大球率不足 50% 时不应给出大球方向`);
      else if (v.type === 'under' && avg >= 0.5) reasons.push(`历史信号不一致：赛前两队大 2.5 率均值为 ${pctText(avg)}，本就不支持小球。教训：历史大球率高于 50% 时不应给出小球方向`);
      else reasons.push(`历史信号与方向一致（赛前大 2.5 率均值 ${pctText(avg)}），但结果未打出，属于比赛本身的随机波动`);
    } else if (direction === 'win' && rates.length) {
      reasons.push(`历史信号与方向一致（赛前大 2.5 率均值 ${pctText(mean(rates))}），方向判断得到历史数据支持`);
    }

    if (htTotal !== null && total > 0) {
      const second = total - htTotal;
      if (second >= total * 0.7 && total >= 2) reasons.push(`进球集中在下半场（上半场 ${htTotal} 球、下半场 ${second} 球）`);
      else if (htTotal >= total * 0.7 && total >= 2) reasons.push(`进球集中在上半场（上半场 ${htTotal} 球、下半场 ${second} 球），比赛早早失去悬念`);
    }
    const tj = P.timing;
    if (tj && tj.label && direction === 'loss' && num(tj.late) !== null && tj.late >= 0.25) {
      reasons.push(`赛前信号显示尾声进球占比高（${pctText(tj.late)}），这类比赛的总进球容易在最后阶段被改写，方向判断的风险本身偏高`);
    }

    return {
      status: 'done', ts: now, total, homeGoals: gh, awayGoals: ga, htTotal,
      hit: { direction, range, line },
      err: { home: errHome, away: errAway, total: errTotal },
      closer: mk && mk.available && num(mk.lambdaMarket) !== null && lamTotal !== null ? (Math.abs(total - mk.lambdaMarket) < Math.abs(errTotal) - 0.15 ? 'market' : Math.abs(errTotal) < Math.abs(total - mk.lambdaMarket) - 0.15 ? 'model' : 'even') : null,
      reasons: reasons.slice(0, 5)
    };
  }

  function reviewStats(records) {
    const done = (records || []).filter(r => r.review && r.review.status === 'done');
    const directed = done.filter(r => r.review.hit.direction !== 'none');
    const wins = directed.filter(r => r.review.hit.direction === 'win');
    const losses = directed.filter(r => r.review.hit.direction === 'loss');
    const pushes = directed.filter(r => r.review.hit.direction === 'push');
    const rangeHits = done.filter(r => r.review.hit.range);
    const errs = done.map(r => r.review.err.total).filter(x => x !== null && x !== undefined);
    const byType = ['over', 'under'].map(t => {
      const list = directed.filter(r => (r.prep.verdict || {}).type === t);
      return { type: t, n: list.length, wins: list.filter(r => r.review.hit.direction === 'win').length };
    }).filter(x => x.n);
    const leagueMap = {};
    const byConfidence = {};
    const closerCount = { model: 0, market: 0, even: 0 };
    for (const r of done) {
      const c = (r.prep.verdict || {}).confidenceLabel || '未知';
      byConfidence[c] = byConfidence[c] || { label: c, n: 0, wins: 0, directed: 0 };
      byConfidence[c].n++;
      if (r.review.hit.direction === 'win') byConfidence[c].wins++;
      if (r.review.hit.direction !== 'none') byConfidence[c].directed++;
      if (r.review.closer && closerCount[r.review.closer] !== undefined) closerCount[r.review.closer]++;
    }
    for (const r of directed) {
      const name = (r.league && r.league.zh) || (r.league && r.league.name) || '未知联赛';
      leagueMap[name] = leagueMap[name] || { league: name, n: 0, wins: 0 };
      leagueMap[name].n++;
      if (r.review.hit.direction === 'win') leagueMap[name].wins++;
    }
    return {
      n: done.length, directed: directed.length, wins: wins.length, losses: losses.length, pushes: pushes.length,
      rangeHits: rangeHits.length,
      directionRate: directed.length ? wins.length / directed.length : null,
      rangeRate: done.length ? rangeHits.length / done.length : null,
      avgErr: errs.length ? mean(errs) : null,
      avgAbsErr: errs.length ? mean(errs.map(Math.abs)) : null,
      byType,
      byConfidence: Object.keys(byConfidence).map(k => byConfidence[k]),
      closerCount,
      byLeague: Object.keys(leagueMap).map(k => leagueMap[k]).sort((a, b) => b.n - a.n)
    };
  }

  function pctText(p, d = 0) {
    return p === null || p === undefined ? '—' : `${(p * 100).toFixed(d)}%`;
  }
  function mainLineLabel(line) {
    return line !== null && line !== undefined ? `${line} 球` : '—';
  }

  function toMarkdown(r) {
    const L = [];
    const m = r.meta || {};
    const f = (v, d = 2) => (v === null || v === undefined ? '—' : Number(v).toFixed(d));
    L.push(`# 大小球分析报告｜${r.home.name} vs ${r.away.name}`);
    L.push('');
    L.push(`- 数据来源：API-Football（api-sports.io）${r.missing.length ? '；未提供：' + r.missing.join('、') : ''}`);
    L.push(`- 联赛：${m.league || '—'}${m.season !== null && m.season !== undefined ? ' ' + m.season : ''}${m.country ? '（' + m.country + '）' : ''}`);
    if (m.date) L.push(`- 比赛时间：${m.date}`);
    if (m.round) L.push(`- 轮次：${m.round}`);
    if (m.fixtureId) L.push(`- fixture_id：${m.fixtureId}`);
    L.push('');
    L.push('## 结论摘要');
    L.push('');
    L.push(`【${r.verdict.label}】｜最可能总进球区间：【${r.verdict.range.lo} - ${r.verdict.range.hi} 球】（覆盖 ${pctText(r.verdict.range.cover)}）｜信心：${r.verdict.confidenceLabel}`);
    L.push('');
    L.push('## 核心数据支撑');
    L.push('');
    r.bullets.forEach((b, i) => L.push(`${i + 1}. ${b}`));
    L.push('');
    L.push('## 反向风险提示');
    L.push('');
    r.risks.forEach(b => L.push(`- ${b}`));
    L.push('');
    L.push('## 影响分析（分维度明细）');
    L.push('');
    L.push('### 1. 球队攻防效率与主客场分项');
    L.push('');
    L.push(`| 指标 | ${r.home.name}（主） | ${r.away.name}（客） |`);
    L.push('| --- | --- | --- |');
    L.push(`| 场均进球 | ${f(r.home.gf)} | ${f(r.away.gf)} |`);
    L.push(`| 场均失球 | ${f(r.home.ga)} | ${f(r.away.ga)} |`);
    L.push(`| 攻防期望 λ | ${f(r.lambda.statsHome)} | ${f(r.lambda.statsAway)} |`);
    if (r.lambda.apiHome !== null || r.lambda.apiAway !== null) L.push(`| API 泊松期望 λ | ${f(r.lambda.apiHome)} | ${f(r.lambda.apiAway)} |`);
    L.push(`| 最终期望 λ | ${r.lambda.home} | ${r.lambda.away} |`);
    L.push('');
    L.push(`模型预期总进球：${r.lambda.total} 球；分布：${r.dist.map(d => `${d.k}${d.plus ? '+' : ''}球 ${pctText(d.p)}`).join('，')}`);    L.push('');
    L.push('### 2. 历史大小球分布与进球时段');
    L.push('');
    L.push('| 样本 | 场次 | Over 1.5 | Over 2.5 | Over 3.5 | 场均总进球 |');
    L.push('| --- | --- | --- | --- | --- | --- |');
    const row = (name, s) => { if (s) L.push(`| ${name} | ${s.n} | ${pctText(s.over15)} | ${pctText(s.over25)} | ${pctText(s.over35)} | ${f(s.avgTotal)} |`); };
    row(`${r.home.name} 近期`, r.history.home);
    row(`${r.away.name} 近期`, r.history.away);
    row('两队交锋', r.history.h2h);
    L.push('');
    if (r.timing.match) L.push(`进球时段：${r.timing.label}（上半场 ${pctText(r.timing.firstHalf)} / 下半场 ${pctText(r.timing.secondHalf)}，76-90 分钟 ${pctText(r.timing.late)}）`);
    L.push('');
    L.push('### 3. 伤停与关键变量');
    L.push('');
    if (!r.injuries.list.length) {
      L.push('未提供伤停，按常规主力阵容评估。');
    } else {
      r.injuries.list.forEach(i => L.push(`- ${i.team || '未知球队'}：${i.player}${i.categoryZh ? '（' + i.categoryZh + '）' : '（位置未知）'}${i.reason ? '，' + i.reason : ''}`));
    }
    ['home', 'away'].forEach(side => {
      const x = r.xg[side];
      if (x.n) L.push(`- ${side === 'home' ? r.home.name : r.away.name}：${x.note || `近 ${x.n} 场场均 xG ${f(x.xg)}`}，场均射正 ${f(x.sog, 1)}`);
    });
    L.push('');
    L.push('### 4. 盘口预期与量化结论');
    L.push('');
    if (r.market.available) {
      L.push(`- 主流盘口线：${r.market.mainLine} 球（${r.market.rows.length} 家公司），大球 ${f(r.market.over)} / 小球 ${f(r.market.under)}`);
      L.push(`- 市场去水隐含 P(大) = ${pctText(r.market.impliedOver)}，盘口隐含总进球 ${f(r.market.lambdaMarket)} 球；模型 P(大) = ${pctText(r.market.modelOver)}，模型预期 ${r.lambda.total} 球（Δ ${f(r.market.delta)}）`);
      L.push(`- 判断：${r.market.label}`);
    } else {
      L.push('未提供大小球盘口，仅按模型预期给出倾向。');
    }
    L.push('');
    L.push('### 模型口径');
    L.push('');
    r.lambda.steps.forEach(s => L.push(`- ${s.label}：主 ${f(s.home)} / 客 ${f(s.away)}，合计 ${f(s.total)}`));
    L.push('- 基础期望：主队 = (主队主场场均进球 + 客队客场场均失球) / 2，客队同理；场均数据先按场次向联赛均值收缩（先验 4 场），样本越少越靠近联赛均值。');
    L.push('- 历史大球率修正按主队近期、客队近期、两队交锋的大 2.5 率均值调整，幅度封顶 ±15%；xG 回归 ±7%；伤停位置每名 ±6%，封顶 ±20%。');
    r.lambda.notes.forEach(n => L.push(`- 注：${n}`));
    if (r.missing.length) L.push(`- 未提供的数据项：${r.missing.join('、')}`);
    L.push('');
    L.push('> 本报告为数据模型推演，仅供参考，不构成任何投注建议。');
    return L.join('\n');
  }

  return {
    AVG_HOME, AVG_AWAY, BUCKETS, CURATED_LEAGUES,
    num, pct, pOver, pmf, distTotal, impliedOver, invertPoisson, lambdaFromDist, minuteBuckets, overRates, normPos,
    extractJsonValues, classify, parsePasted, fromApiBundle, fromClean, analyze, toMarkdown,
    ledgerBias, ledgerUpdate, buildReview, reviewStats, normalizeOdds, analyzeMarket
  };
});
