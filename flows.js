/* 大小球分析系统 2.0 — 推荐与复盘（依赖 app.js 暴露的 window.OUApp） */
(function () {
  'use strict';
  let A = window.OUApp || null;
  function app() { if (!A) A = window.OUApp; return A; }
  const MAX_CANDIDATES = 20;   // 初筛场次：每场 1 次 predictions
  const MAX_DEEP = 8;          // 深度评估场次：盘口 + 历史赛果 + 伤停
  const MAX_PICKS = 5;
  const MIN_PICKS = 3;
  const DIR = { win: '方向命中', loss: '方向未中', none: '未给方向', push: '走盘' };
  function actualText(rec, rv) {
    const a = rec.actual || (rv && rv.status === 'done' ? { homeGoals: rv.homeGoals, awayGoals: rv.awayGoals, total: rv.total } : null);
    if (!a || a.homeGoals === null || a.homeGoals === undefined) {
      if (rv && rv.status === 'pending') return rv.reason === 'tooEarly' ? '待复盘：结束未满 1 小时' : '待复盘：比赛未结束';
      return '—';
    }
    return `${A.tmText(rec.home.name)} ${a.homeGoals} - ${a.awayGoals} ${A.tmText(rec.away.name)}`;
  }
  function summaryBanner(s) {
    if (!s) return '';
    const items = s.items || [];
    return `<div class="rev-summary">
      <div class="rev-summary-head">本次复盘（${A.esc(A.fmtTime(new Date(s.ts).toISOString()))}）：核对 ${s.matched} 场，完成 ${s.done} 场${s.still ? '，待复盘 ' + s.still + ' 场' : ''}</div>
      ${items.length ? `<table><thead><tr><th>对阵</th><th>赛前结论</th><th>实际比分</th><th>方向</th><th>区间</th><th>偏差</th></tr></thead><tbody>${items.map(x => `<tr><td>${A.esc(A.tmText(x.home))} vs ${A.esc(A.tmText(x.away))}</td><td>${A.esc(x.verdict)}</td><td class="num">${A.esc(x.score)}（${x.total} 球）</td><td class="${x.direction === 'win' ? 'pos' : x.direction === 'loss' ? 'neg' : 'mid'}">${DIR[x.direction] || '—'}</td><td class="${x.range ? 'pos' : 'neg'}">${x.range ? '命中' : '未中'}</td><td class="num">${x.err >= 0 ? '+' : ''}${A.f(x.err)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">本次没有已结束且可复盘的比赛。</p>'}
    </div>`;
  }

  // ---------- 推荐分 ----------
  function recScore(r) {
    const v = r.verdict;
    const conviction = A.clamp01(Math.abs(v.pRef - 0.5) / 0.25);
    let s = 100 * conviction * (0.5 + 0.5 * v.confidence);
    if (v.type === 'neutral') s *= 0.6;
    if (r.market.available && v.type !== 'neutral') {
      const sign = v.type === 'over' ? 1 : -1;
      s *= 1 + Math.max(-0.25, Math.min(0.25, sign * (v.pRef - r.market.impliedOver)));
    }
    return Math.round(s);
  }
  function gradeOf(s) {
    return s >= 60 ? { label: '重点推荐', cls: 'g1' } : s >= 45 ? { label: '推荐', cls: 'g2' } : s >= 35 ? { label: '可小注', cls: 'g3' } : { label: '观望', cls: 'g4' };
  }
  function recReasons(r) {
    const out = [];
    const v = r.verdict;
    out.push(`方向依据：模型预期总进球 ${A.f(r.lambda.total)} 球，在 ${A.f(v.refLine)} 球线上大球概率 ${A.pc(v.pRef, 1)}，给出【${v.label}】，最可能 ${v.range.lo} - ${v.range.hi} 球`);
    out.push(`攻防数据：主队主场场均进 ${A.f(r.home.gf)} / 失 ${A.f(r.home.ga)}，客队客场场均进 ${A.f(r.away.gf)} / 失 ${A.f(r.away.ga)}，对应主队期望 ${A.f(r.lambda.home)} 球、客队期望 ${A.f(r.lambda.away)} 球`);
    const hs = r.history;
    if (hs.home || hs.away || hs.h2h) {
      const parts = [];
      if (hs.home) parts.push(`主队近 ${hs.home.n} 场大 2.5 率 ${A.pc(hs.home.over25)}`);
      if (hs.away) parts.push(`客队近 ${hs.away.n} 场大 2.5 率 ${A.pc(hs.away.over25)}`);
      if (hs.h2h) parts.push(`交锋近 ${hs.h2h.n} 场场均 ${A.f(hs.h2h.avgTotal)} 球`);
      out.push(`历史印证：${parts.join('，')}`);
    }
    if (r.market && r.market.available) {
      out.push(`盘口对比：主流盘口 ${A.f(r.market.mainLine)} 球，大球 ${A.f(r.market.over)} / 小球 ${A.f(r.market.under)}，市场隐含大球概率 ${A.pc(r.market.impliedOver, 1)}，${r.market.label}`);
    }
    if (r.marketTrend) {
      const t = r.marketTrend;
      out.push(`盘口变化：首次记录盘口 ${A.f(t.openLine)} 球 → 当前 ${A.f(t.currentLine)} 球（${t.direction}），大球隐含概率变化 ${(t.impliedDelta * 100 >= 0 ? '+' : '')}${(t.impliedDelta * 100).toFixed(1)} 个百分点，已按 ${A.f(t.factor, 2)} 系数修正进球预期`);
    }
    const known = r.injuries.list.filter(i => i.side && i.category);
    if (known.length) out.push(`伤停影响：${known.map(i => `${i.player}（${i.categoryZh}）`).join('、')}缺阵，已按位置修正期望`);
    if (r.environment && r.environment.notes && r.environment.notes.length) out.push(`环境因素：${r.environment.notes.join('；')}`);
    if (r.inner && r.inner.notes && r.inner.notes.length) out.push(`球队内部因素：${r.inner.notes.join('；')}`);
    return out.slice(0, 6);
  }

  // ---------- 推荐 ----------
  async function recommend(dateStr) {
    app();
    if (A.needKey()) return;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(dateStr || '') ? dateStr : (A.$('#recDate').value || A.localDate());
    const btn = A.$('#btnRecommend');
    btn.disabled = true;
    const list = A.$('#recList');
    list.innerHTML = '';
    A.state.recommendations = null;
    try {
      A.progress('拉取当日赛程…', 0.05);
      const rows = await A.apiGet('fixtures', { date, timezone: A.localTz() });
      const order = A.E.CURATED_LEAGUES.map(l => l.id);
      const now = Date.now();
      const cands = rows
        .filter(r => r.league && order.indexOf(r.league.id) >= 0 && r.fixture.status && r.fixture.status.short === 'NS' && r.fixture.timestamp * 1000 > now)
        .sort((a, b) => order.indexOf(a.league.id) - order.indexOf(b.league.id) || a.fixture.timestamp - b.fixture.timestamp)
        .slice(0, MAX_CANDIDATES);
      if (!cands.length) { list.innerHTML = '<div class="rec-empty">当日主流联赛已没有未开赛的比赛，请更换日期。</div>'; return; }
      A.$('#recHint').textContent = `当日共有 ${cands.length} 场可评估，正在初筛…`;

      const evaluated = [];
      for (let i = 0; i < cands.length; i++) {
        const fx = cands[i];
        A.progress(`初步评估 ${i + 1}/${cands.length}：${fx.teams.home.name} vs ${fx.teams.away.name}`, 0.1 + 0.4 * i / cands.length);
        const pred = await A.optional(() => A.apiGet('predictions', { fixture: fx.fixture.id }));
        if (pred && pred.length) evaluated.push({ fx, pred: pred[0] });
      }
      if (!evaluated.length) { list.innerHTML = '<div class="rec-empty">当日比赛暂无预测数据。</div>'; return; }

      const prelim = evaluated.map(e => ({ e, r: A.E.analyze(A.enrich(A.E.fromApiBundle({ prediction: e.pred, odds: [], injuries: [], fixtures: [], squads: [], statistics: [] }, A.metaOf(e.fx)))) }))
        .sort((a, b) => recScore(b.r) - recScore(a.r));
      const short = prelim.slice(0, MAX_DEEP);
      const done = [];
      for (let j = 0; j < short.length; j++) {
        const { e } = short[j];
        const fx = e.fx;
        const id = fx.fixture.id;
        const season = fx.league && fx.league.season;
        const homeId = fx.teams.home.id;
        const awayId = fx.teams.away.id;
        A.progress(`深度评估 ${j + 1}/${short.length}：${fx.teams.home.name} vs ${fx.teams.away.name}`, 0.5 + 0.5 * j / short.length);
        const bundle = { prediction: e.pred, odds: [], injuries: [], fixtures: [], squads: [], statistics: [] };
        bundle.odds = await A.optional(() => A.apiGet('odds', { fixture: id, bet: 5 })) || [];
        const seasonFixtures = await A.optional(() => A.apiGet('fixtures', { league: fx.league.id, season })) || [];
        bundle.fixtures = seasonFixtures.filter(r => r.goals && r.goals.home !== null && r.goals.away !== null && r.teams && r.teams.home && r.teams.away && (r.teams.home.id === homeId || r.teams.away.id === homeId || r.teams.home.id === awayId || r.teams.away.id === awayId)).slice(0, 24);
        bundle.injuries = await A.optional(() => A.apiGet('injuries', { fixture: id })) || [];
        if (bundle.injuries.length) {
          for (const tid of [homeId, awayId]) {
            const squad = await A.optional(() => A.loadSquadPositions(tid));
            if (squad) bundle.squads.push.apply(bundle.squads, squad);
          }
        }
        bundle.playerStats = {};
        for (const [side, tid] of [['home', homeId], ['away', awayId]]) {
          const rows = await A.optional(() => A.loadTeamPlayers(tid, season));
          if (rows && rows.length) bundle.playerStats[side] = rows;
        }
        bundle.lineups = await A.optional(() => A.apiGet('fixtures/lineups', { fixture: id })) || [];
        let weather;
        if (fx.fixture.status && fx.fixture.status.short === 'NS') {
          const vid = fx.fixture.venue && fx.fixture.venue.id;
          if (vid && !(fx.fixture.venue.capacity > 0)) {
            const v = await A.optional(() => A.fetchVenue(vid));
            if (v) fx.fixture.venue = Object.assign({}, fx.fixture.venue, v);
          }
          weather = await A.optional(() => A.fetchWeather(fx.fixture.venue && fx.fixture.venue.city, fx.fixture.date));
        }
        const input = A.enrich(A.E.fromApiBundle(bundle, A.metaOf(fx)), weather);
        const r = A.E.analyze(input);
        r.recScore = recScore(r);
        r.recReasons = recReasons(r);
        const m = A.E.analyzeMarket(A.E.normalizeOdds(bundle.odds), r.lambda.total);
        e.oddsOpen = m.available ? { line: m.mainLine, over: m.over, under: m.under, impliedOver: m.impliedOver, lambdaMarket: m.lambdaMarket, ts: Date.now() } : null;
        done.push({ fx, r, input, oddsOpen: e.oddsOpen });
      }
      done.sort((a, b) => b.r.recScore - a.r.recScore);
      const picks = done.filter(d => d.r.recScore >= 35).slice(0, MAX_PICKS);
      for (const d of done) if (picks.length < MIN_PICKS && picks.indexOf(d) < 0) picks.push(d);
      picks.sort((a, b) => b.r.recScore - a.r.recScore);
      picks.forEach((d, i) => {
        d.r.recRank = i + 1;
        const record = A.makeRecord(d.r, d.input, 'recommend');
        record.oddsOpen = d.oddsOpen;
        A.saveRecord(record);
      });
      A.state.recommendations = { date, evaluated: evaluated.length, shortlisted: short.length, picks };
      A.writeJSON(A.LS.rec, { date, ts: Date.now(), evaluated: evaluated.length, shortlisted: short.length, pickIds: picks.map(d => d.r.meta.fixtureId) });
      if (window.OUCalendar && date === A.localDate()) window.OUCalendar.setGames(`今日主流联赛可评估 ${evaluated.length} 场 · 已推荐 ${picks.length} 场`);
      renderRecommendations();
      A.$('#recHint').textContent = `已评估 ${evaluated.length} 场，推荐 ${picks.length} 场`;
    } catch (e) {
      A.toast(e instanceof A.ApiError ? e.message : '生成推荐时出错：' + e.message, 'error');
    } finally {
      btn.disabled = false;
      A.$('#progress').classList.add('hidden');
    }
  }

  // 对阵：主队靠左、客队靠右，中间是 vs，队徽在外侧（与赛程卡片一致）
  function duel(h, a) {
    const side = (t, right) => `<div class="side${right ? ' away' : ' home'}">${right ? '' : A.logo(t && t.logo)}${A.tm(t && t.name)}${right ? A.logo(t && t.logo) : ''}</div>`;
    return `<div class="duel">${side(h, false)}<span class="at">vs</span>${side(a, true)}</div>`;
  }
  function metaLine(r, leagueName) {
    return `<div class="meta">${leagueName ? A.esc(leagueName) + ' · ' : ''}${A.esc(A.fmtTime(r.date))}${r.round ? ' · ' + A.esc(r.round) : ''}</div>`;
  }
  // 展开 / 收起：按钮 + 默认收起的详情区
  function toggleBtn() {
    return '<button class="rec-toggle" type="button" aria-expanded="false"><span>展开分析</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>';
  }
  function detail(inner, open) {
    return `<div class="rec-detail"${open ? '' : ' hidden'}>${inner}</div>`;
  }
  // ---------- 刷新盘口：对当前推荐列表重新拉取盘口并重算，标出变化 ----------
  async function refreshOdds() {
    if (A.needKey()) return;
    const rec = A.state.recommendations;
    if (!rec || !rec.picks || !rec.picks.length) { A.toast('请先点击「生成当日推荐」，再刷新盘口', 'error'); return; }
    const btn = A.$('#btnRefresh');
    btn.disabled = true;
    try {
      let ok = 0, changed = 0;
      for (let i = 0; i < rec.picks.length; i++) {
        const d = rec.picks[i];
        A.progress(`刷新盘口 ${i + 1}/${rec.picks.length}：${d.fx.teams.home.name} vs ${d.fx.teams.away.name}`, i / rec.picks.length);
        const odds = await A.optional(() => A.apiGet('odds', { fixture: d.fx.fixture.id, bet: 5 })) || [];
        if (!odds.length) continue;
        const input = A.enrich(Object.assign({}, d.input, { odds: A.E.normalizeOdds(odds) }));
        if (d.oddsOpen) {
          const nowM = A.E.analyzeMarket(A.E.normalizeOdds(odds), 2.75);
          input.marketTrend = {
            openLine: d.oddsOpen.line,
            lineDelta: nowM.available ? nowM.mainLine - d.oddsOpen.line : 0,
            impliedDelta: nowM.available ? nowM.impliedOver - d.oddsOpen.impliedOver : 0
          };
        }
        const prev = d.r;
        const r = A.E.analyze(input);
        r.recScore = recScore(r);
        r.recReasons = recReasons(r);
        const lineFrom = prev.market.available ? prev.market.mainLine : null;
        const lineTo = r.market.available ? r.market.mainLine : null;
        const diff = (lineFrom !== null && lineTo !== null && Math.abs(lineFrom - lineTo) >= 0.01) || prev.verdict.label !== r.verdict.label || Math.abs(prev.recScore - r.recScore) >= 1;
        if (diff) changed += 1;
        d.change = {
          ts: Date.now(), lineFrom, lineTo, scoreFrom: prev.recScore, scoreTo: r.recScore,
          verdictFrom: prev.verdict.label, verdictTo: r.verdict.label, changed: diff
        };
        d.r = r;
        d.input = input;
        d.trend = r.marketTrend || null;
        const record = A.makeRecord(r, input, 'recommend');
        record.refresh = d.change;
        record.oddsOpen = d.oddsOpen;
        record.trend = d.trend;
        A.saveRecord(record);
        ok += 1;
      }
      rec.refreshed = Date.now();
      A.writeJSON(A.LS.rec, { date: rec.date, ts: Date.now(), evaluated: rec.evaluated, shortlisted: rec.shortlisted, pickIds: rec.picks.map(d => d.r.meta.fixtureId), refreshed: rec.refreshed });
      renderRecommendations();
      A.toast(`已刷新 ${ok} 场盘口${changed ? `，${changed} 场发生变化` : '，暂无变化'}`);
    } catch (e) {
      A.toast(e instanceof A.ApiError ? e.message : '刷新盘口时出错：' + e.message, 'error');
    } finally {
      btn.disabled = false;
      A.$('#progress').classList.add('hidden');
    }
  }
  function changeChips(c) {
    if (!c) return '';
    const t = A.fmtTime(new Date(c.ts).toISOString());
    const chips = [];
    if (c.lineFrom !== null && c.lineTo !== null && Math.abs(c.lineFrom - c.lineTo) >= 0.01) chips.push(`<span class="chg">盘口线 ${A.f(c.lineFrom)} → ${A.f(c.lineTo)}</span>`);
    if (Math.abs(c.scoreFrom - c.scoreTo) >= 1) chips.push(`<span class="chg">推荐分 ${c.scoreFrom} → ${c.scoreTo}</span>`);
    if (c.verdictFrom !== c.verdictTo) chips.push(`<span class="chg warn">结论 ${A.esc(c.verdictFrom)} → ${A.esc(c.verdictTo)}</span>`);
    return `<div class="rec-refreshed">${chips.length ? chips.join('') : `<span class="chg ok">盘口已刷新（${A.esc(t)}），无变化</span>`}</div>`;
  }

  function callBlock(r, d) {
    const v = r.verdict || {};
    const mk = r.market || {};
    const score = r.recScore !== undefined ? r.recScore : 0;
    const weak = score < 35;
    const type = weak ? 'neutral' : (v.type || 'neutral');
    const play = type === 'over' ? `大 ${A.f(v.refLine)} 球` : type === 'under' ? `小 ${A.f(v.refLine)} 球` : '观望 · 不推荐投注';
    const lineText = mk.available ? `盘口 ${A.f(mk.mainLine)} · 大球 ${A.f(mk.over)} / 小球 ${A.f(mk.under)}` : '暂无盘口数据';
    const t = d && (d.trend || (r.marketTrend));
    const why = weak && v.type && v.type !== 'neutral' ? `模型倾向${v.label}，但盘口线上的优势不足（推荐分 ${score}），暂不推荐出手` : '';
    return `<div class="reco-call v-${type}">
      <div><span class="call-label">我的判断</span><b class="call-main">${weak ? '观望' : A.esc(v.label || '观望')}${!weak && v.strength && v.strength !== '中性' ? ' · ' + A.esc(v.strength) : ''}</b></div>
      <span class="call-play">${A.esc(play)}</span>
      <span class="call-meta">信心 ${A.esc(v.confidenceLabel || '—')} · ${A.esc(lineText)}${why ? ' · ' + A.esc(why) : ''}</span>
      ${t ? `<span class="call-trend">${A.esc(t.direction)}：首次 ${A.f(t.openLine)} → 当前 ${A.f(t.currentLine)} 球</span>` : (d && d.oddsOpen ? '<span class="call-trend">已记录开盘盘口，点「刷新盘口」可看变化</span>' : '')}
    </div>`;
  }
  function pickCard(d, i) {
    const r = d.r;
    const g = gradeOf(r.recScore);
    return `<article class="rec-card ${g.cls}">
      <div class="rec-head">
        <span class="rank">${i + 1}</span>
        <div class="rec-match">${duel(d.fx.teams.home, d.fx.teams.away)}${metaLine({ date: d.fx.fixture.date, round: d.fx.league && d.fx.league.round }, A.leagueZh(d.fx.league.id, d.fx.league.name))}</div>
      </div>
      ${callBlock(r, d)}
      <div class="rec-strip">
        <span>最可能 <b class="num">${r.verdict.range.lo} - ${r.verdict.range.hi} 球</b></span>
        <span>信心<b>${A.esc(r.verdict.confidenceLabel)}</b></span>
        <span>预期总进球 <b class="num">${A.f(r.lambda.total)}</b></span>
        <span class="grade">推荐分 ${r.recScore} · ${g.label}</span>
      </div>
      ${changeChips(d.change)}
      ${toggleBtn()}
      ${detail(`<div class="rec-bar"><span style="width:${r.recScore}%"></span></div>
        <ol class="rec-reasons">${r.recReasons.map(x => `<li>${A.esc(x)}</li>`).join('')}</ol>
        <div class="row"><button class="btn ghost rec-full" data-i="${i}">查看完整报告</button></div>`)}
    </article>`;
  }
  function renderRecommendations() {
    const list = A.$('#recList');
    const rec = A.state.recommendations;
    if (!rec) {
      const saved = A.readJSON(A.LS.rec, null);
      const records = A.readJSON(A.LS.records, []);
      const map = {};
      records.forEach(r => { if (r.fixtureId) map[String(r.fixtureId)] = r; });
      const items = saved && saved.date === A.$('#recDate').value ? (saved.pickIds || []).map(id => map[String(id)]).filter(Boolean) : [];
      if (items.length) {
        list.innerHTML = `<div class="rec-summary">${A.esc(saved.date)} 的推荐（来自本机记录）</div>` + items.map(rec => savedCard(rec)).join('');
        A.fitNames(list);
        if (window.OUCalendar && saved.date === A.localDate()) window.OUCalendar.setGames(`今日主流联赛可评估 ${saved.evaluated} 场 · 已推荐 ${(saved.pickIds || []).length} 场`);
        return;
      }
      list.innerHTML = '<div class="rec-empty">选择日期后点击「生成当日推荐」。</div>';
      return;
    }
    list.innerHTML = `<div class="rec-summary">共初筛 ${rec.evaluated} 场，深度评估 ${rec.shortlisted} 场，推荐 ${rec.picks.length} 场</div>` +
      rec.picks.map((d, i) => pickCard(d, i)).join('');
    A.fitNames(list);
  }
  function savedCard(rec) {
    const v = rec.prep.verdict || {};
    const rv = rec.review;
    return `<article class="rec-card">
      <div class="rec-head">
        <div class="rec-match">${duel(rec.home, rec.away)}${metaLine(rec, rec.league && (rec.league.zh || rec.league.name))}</div>
      </div>
      ${callBlock({ verdict: v, market: (rec.prep.market || {}) }, { oddsOpen: rec.oddsOpen, trend: rec.trend })}
      <div class="rec-strip">
        <span>最可能 <b class="num">${v.range ? v.range.lo + ' - ' + v.range.hi + ' 球' : '—'}</b></span>
      </div>
      ${changeChips(rec.refresh)}
      ${toggleBtn()}
      ${detail(`<ol class="rec-reasons">${(rec.prep.bullets || []).map(x => `<li>${A.esc(x)}</li>`).join('')}</ol>
        ${rv && rv.status === 'done' ? `<div class="rec-result">复盘：${rv.homeGoals} - ${rv.awayGoals}（共 ${rv.total} 球）· ${DIR[rv.hit.direction] || ''} · 区间${rv.hit.range ? '命中' : '未中'}</div>` : ''}`)}
    </article>`;
  }

  // ---------- 复盘 ----------
  // 复盘筛选：联赛 / 时间范围 / 轮次（选项来自本机已有记录）
  function reviewFilters(source) {
    const all = source || A.readJSON(A.LS.records, []);
    const lg = A.$('#revLeague').value;
    const rd = A.$('#revRound').value;
    const from = A.$('#revFrom').value;
    const to = A.$('#revTo').value;
    const leagueName = r => (r.league && (r.league.zh || r.league.name)) || '未知联赛';
    const leagueKey = r => (r.league && r.league.id !== null && r.league.id !== undefined ? 'id:' + r.league.id : 'n:' + leagueName(r));
    const lgMap = new Map();
    all.forEach(r => { const k = leagueKey(r); if (!lgMap.has(k)) lgMap.set(k, leagueName(r)); });
    A.$('#revLeague').innerHTML = '<option value="all">全部联赛</option>' + Array.from(lgMap.entries()).sort((a, b) => a[1].localeCompare(b[1], 'zh')).map(([k, n]) => `<option value="${A.esc(k)}"${k === lg ? ' selected' : ''}>${A.esc(n)}</option>`).join('');
    const rounds = Array.from(new Set(all.filter(r => lg === 'all' || leagueKey(r) === lg).map(r => r.round).filter(Boolean)));
    A.$('#revRound').innerHTML = '<option value="all">全部轮次</option>' + rounds.map(x => `<option value="${A.esc(x)}"${x === rd ? ' selected' : ''}>${A.esc(x)}</option>`).join('');
    return all.filter(r => {
      if (lg !== 'all' && leagueKey(r) !== lg) return false;
      if (rd !== 'all' && r.round !== rd) return false;
      const d = r.date ? A.localDate(r.date) : '';
      if (from && d && d < from) return false;
      if (to && d && d > to) return false;
      return true;
    });
  }

  async function review() {
    app();
    if (A.needKey()) return;
    const btn = A.$('#btnReview');
    btn.disabled = true;
    try {
      const all = A.readJSON(A.LS.records, []);
      if (!all.length) { A.toast('暂无需要复盘的记录：请先在「推荐」或「实时数据」分析比赛', 'error'); return; }
      const records = reviewFilters(all);
      if (!records.length) { A.toast('当前筛选条件下没有比赛', 'error'); return; }
      const pending = records.filter(r => r.fixtureId && (!r.review || r.review.status !== 'done'));
      let done = 0;
      let still = 0;
      const ledger = A.readJSON(A.LS.ledger, {}) || {};
      const referees = A.readJSON(A.LS.referees, {}) || {};
      // 接口不支持一次查询多场比赛 ID，改为按比赛日期查询（每个日期 1 次请求）后匹配
      const byDate = {};
      pending.forEach(r => {
        const key = A.localDate(r.date);
        if (!byDate[key]) byDate[key] = [];
        byDate[key].push(r);
      });
      const dates = Object.keys(byDate);
      let matched = 0;
      const lastItems = [];
      for (let i = 0; i < dates.length; i++) {
        const chunk = byDate[dates[i]];
        A.progress(`核对比赛结果 ${i + 1}/${dates.length}（${dates[i]}）…`, i / Math.max(dates.length, 1));
        const rows = await A.optional(() => A.apiGet('fixtures', { date: dates[i], timezone: A.localTz() })) || [];
        const map = {};
        rows.forEach(x => { if (x.fixture && x.fixture.id !== undefined) map[String(x.fixture.id)] = x; });
        for (const rec of chunk) {
          const fx = map[String(rec.fixtureId)];
          if (!fx) continue;
          matched += 1;
          const rv = A.E.buildReview(rec, fx, Date.now());
          rec.review = rv;
          rec.actual = {
            homeGoals: rv.homeGoals !== undefined ? rv.homeGoals : null,
            awayGoals: rv.awayGoals !== undefined ? rv.awayGoals : null,
            total: rv.total !== undefined ? rv.total : null,
            status: rv.status,
            reason: rv.reason || null,
            ts: Date.now()
          };
          if (rv.status === 'done') {
            lastItems.push({
              home: rec.home.name, away: rec.away.name,
              score: rec.actual.homeGoals + ' - ' + rec.actual.awayGoals,
              total: rec.actual.total,
              verdict: (rec.prep.verdict || {}).label || '—',
              direction: rv.hit.direction,
              range: rv.hit.range,
              err: rv.err.total
            });
          }
          if (rv.status === 'done') {
            A.E.ledgerUpdate(ledger, rec, rv);
            done += 1;
            // 记录裁判执法数据（场均总进球），供之后的分析参考
            if (rec.referee) {
              const cur = referees[rec.referee] || { n: 0, sum: 0 };
              cur.n += 1; cur.sum += rv.total; cur.avg = cur.sum / cur.n;
              referees[rec.referee] = cur;
            }
          } else still += 1;
        }
      }
      const summary = { ts: Date.now(), pending: pending.length, matched, done, still, items: lastItems };
      A.writeJSON(A.LS.ledger, ledger);
      A.writeJSON(A.LS.referees, referees);
      A.writeJSON(A.LS.records, all);
      A.writeJSON(A.LS.lastReview, summary);
      renderReview();
      A.toast(done ? `已复盘 ${done} 场${still ? '，' + still + ' 场尚未结束满 1 小时' : ''}` : (matched ? `${still} 场尚未结束满 1 小时，稍后再试` : '未能获取比赛结果，请稍后重试'));
    } catch (e) {
      A.toast(e instanceof A.ApiError ? e.message : '复盘时出错：' + e.message, 'error');
    } finally {
      btn.disabled = false;
      A.$('#progress').classList.add('hidden');
    }
  }

  function statBlock(label, value, small) {
    return `<div class="stat"><span>${label}</span><b class="num">${value}</b><small>${small || ''}</small></div>`;
  }
  function renderReview() {
    const records = reviewFilters();
    const st = A.E.reviewStats(records);
    const hint = A.$('#revHint');
    if (hint) hint.textContent = `当前筛选：${records.length} 场比赛（共 ${(A.readJSON(A.LS.records, []) || []).length} 场记录）。比赛结束满 1 小时后可以复盘，复盘范围与统计均按当前筛选条件。`;
    const pending = records.filter(r => !r.review || r.review.status !== 'done').length;
    A.$('#revStats').innerHTML = summaryBanner(A.readJSON(A.LS.lastReview, null)) + `<div class="stat-grid">
      ${statBlock('已复盘', st.n, pending ? pending + ' 场待复盘' : '')}
      ${statBlock('方向命中', `${st.wins} / ${st.directed}`, `命中率 ${A.pc(st.directionRate, 0)}`)}
      ${statBlock('区间命中', `${st.rangeHits} / ${st.n}`, `命中率 ${A.pc(st.rangeRate, 0)}`)}
      ${statBlock('平均总进球偏差', st.avgErr === null ? '—' : (st.avgErr >= 0 ? '+' : '') + A.f(st.avgErr), `平均绝对偏差 ${A.f(st.avgAbsErr)} 球`)}
    </div>
    ${(st.byType.length || st.byLeague.length || st.byConfidence.length) ? `<div class="chips">${st.byType.map(t => `<span class="chip">${t.type === 'over' ? '大球' : '小球'}：命中 ${t.wins}/${t.n}</span>`).join('')}${st.byConfidence.map(c => `<span class="chip" title="该信心等级下，有方向结论的比赛命中率">信心${A.esc(c.label)}：命中 ${c.wins}/${c.directed}</span>`).join('')}${st.byLeague.map(l => `<span class="chip">${A.esc(l.league)}：${l.wins}/${l.n}</span>`).join('')}${st.closerCount.model + st.closerCount.market + st.closerCount.even ? `<span class="chip" title="复盘场次中，模型预期与市场盘口隐含预期谁更接近实际总进球">模型更准 ${st.closerCount.model} 场 · 市场更准 ${st.closerCount.market} 场 · 相近 ${st.closerCount.even} 场</span>` : ''}</div>` : ''}`;

    const list = A.$('#revList');
    if (!records.length) {
      list.innerHTML = '<div class="rec-empty">暂无记录。在「推荐」生成推荐或在「实时数据」分析比赛后，这里会显示复盘结果。</div>';
    } else {
      list.innerHTML = records.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0)).map(rec => {
        const v = rec.prep.verdict || {};
        const rv = rec.review;
        const lam = rec.prep.lambda || {};
        const mk = rec.prep.market || {};
        const finished = rv && rv.status === 'done';
        const tag = !rv ? '<span class="tag">待复盘</span>' : finished ? '' : '<span class="tag">未完赛或结束未满 1 小时</span>';
        return `<article class="rev-card">
          <div class="rec-head"><div class="rec-match">${duel(rec.home, rec.away)}${metaLine(rec, rec.league && (rec.league.zh || rec.league.name))}${tag}</div></div>
          <div class="rec-strip">
            <span class="rec-verdict v-${v.type || 'neutral'}"><b>【${A.esc(v.label || '—')}】</b></span>
            <span>预期 <b class="num">${A.f(lam.total)}</b> 球</span>
            <span>实际 <b class="num">${finished ? rv.total + ' 球（' + rv.homeGoals + ' - ' + rv.awayGoals + '）' : '—'}</b></span>
            ${finished ? `<span class="grade">${DIR[rv.hit.direction] || ''} · 区间${rv.hit.range ? '命中' : '未中'}</span>` : ''}
          </div>
          ${toggleBtn()}
          ${detail(`<div class="stat-grid">
            ${statBlock('赛前结论', A.esc(v.label || '—'), v.range ? `${v.range.lo} - ${v.range.hi} 球 · 信心${A.esc(v.confidenceLabel || '')}` : '')}
            ${statBlock('预期总进球', A.f(lam.total), `主 ${A.f(lam.home)} / 客 ${A.f(lam.away)}`)}
            ${statBlock('主流盘口', mk.available ? A.f(mk.mainLine) + ' 球' : '—', mk.available ? '市场隐含 ' + A.f(mk.lambdaMarket) + ' 球' : '')}
            ${statBlock('实际比分', actualText(rec, rv), rec.actual && rec.actual.total !== null && rec.actual.total !== undefined ? '共 ' + rec.actual.total + ' 球' : '')}
          </div>
          ${finished ? `<div class="chips">
            <span class="chip ${rv.hit.direction === 'win' ? 'pos' : rv.hit.direction === 'loss' ? 'neg' : ''}">方向：${DIR[rv.hit.direction] || ''}</span>
            <span class="chip ${rv.hit.range ? 'pos' : 'neg'}">区间：${rv.hit.range ? '命中' : '未中'}</span>
            <span class="chip">总进球偏差 ${rv.err.total >= 0 ? '+' : ''}${A.f(rv.err.total)}</span>
          </div>
          <ol class="rec-reasons">${(rv.reasons || []).map(x => `<li>${A.esc(x)}</li>`).join('')}</ol>` : ''}`)}
        </article>`;
      }).join('');
      A.fitNames(list);
    }
    renderLedger();
    A.fitNames(A.$('#ledgerWrap'));
  }
  function fmtScore(rec, rv) {
    return `${rec.home.zh || rec.home.name} ${rv.homeGoals} - ${rv.awayGoals} ${rec.away.zh || rec.away.name}`;
  }
  function renderLedger() {
    const ledger = A.readJSON(A.LS.ledger, {}) || {};
    const rows = Object.keys(ledger).map(k => Object.assign({ name: ledger[k].name, zh: ledger[k].zh, bias: A.E.ledgerBias(ledger[k]) })).filter(x => x.bias.n > 0).sort((a, b) => b.bias.n - a.bias.n).slice(0, 30);
    const wrap = A.$('#ledgerWrap');
    const head = '<h3 class="sec-title">球队数据记录</h3>';
    if (!rows.length) {
      wrap.innerHTML = head + '<p class="note">复盘后会在这里记录每支球队“模型预期与实际”的偏差，并用于修正该队下一场比赛的分析。</p>';
      return;
    }
    wrap.innerHTML = head + `<p class="note">偏差 = 实际 − 模型预期，取最近 ${A.E.LEDGER_MAX || 10} 场的均值；复盘场次越多，对下一场分析的修正越可信（单队修正幅度封顶 ±0.3 球）。</p>
      <table><thead><tr><th>球队</th><th>复盘场次</th><th>进球偏差</th><th>失球偏差</th><th>下一场修正（进球 / 失球）</th></tr></thead><tbody>
      ${rows.map(x => {
        const sgn = v => (v >= 0 ? '+' : '') + A.f(v);
        const cls = v => (v > 0.1 ? 'pos' : v < -0.1 ? 'neg' : 'mid');
        return `<tr><td>${A.tm(x.name)}</td><td class="num">${x.bias.n}</td><td class="num ${cls(x.bias.rawF)}">${sgn(x.bias.rawF)}</td><td class="num ${cls(x.bias.rawA)}">${sgn(x.bias.rawA)}</td><td class="num">${sgn(x.bias.bF)} / ${sgn(x.bias.bA)}</td></tr>`;
      }).join('')}
      </tbody></table>`;
  }

  // ---------- 初始化 ----------
  function onTab(mode) {
    if (!app()) return;
    if (mode === 'review') renderReview();
  }
  function init() {
    app();
    // 展开 / 收起与「查看完整报告」统一用事件委托，列表重绘后无需重新绑定
    ['recList', 'revList'].forEach(id => {
      const box = A.$('#' + id);
      if (!box) return;
      box.addEventListener('click', e => {
        const t = e.target.closest('.rec-toggle');
        if (t) {
          const d = t.parentElement.querySelector('.rec-detail');
          if (!d) return;
          const open = d.hidden;
          d.hidden = !open;
          t.classList.toggle('open', open);
          t.setAttribute('aria-expanded', String(open));
          t.querySelector('span').textContent = open ? '收起' : '展开分析';
          return;
        }
        const full = e.target.closest('.rec-full');
        const rec = A.state.recommendations;
        if (full && rec) {
          const d = rec.picks[+full.dataset.i];
          if (d) A.present(d.r, d.input, [], null);
        }
      });
    });
    A.$('#recDate').value = A.localDate();
    A.$('#btnRecommend').addEventListener('click', () => recommend(A.$('#recDate').value || A.localDate()));
    A.$('#btnReview').addEventListener('click', review);
    ['revLeague', 'revRound', 'revFrom', 'revTo'].forEach(id => A.$('#' + id).addEventListener('change', () => renderReview()));
    A.$('#btnRevReset').addEventListener('click', () => {
      A.$('#revLeague').value = 'all';
      A.$('#revRound').value = 'all';
      A.$('#revFrom').value = '';
      A.$('#revTo').value = '';
      A.$$('#revPresets button').forEach(x => x.classList.toggle('active', x.dataset.days === 'all'));
      renderReview();
    });
    A.$$('#revPresets button').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.days;
      const today = new Date();
      const fmt = d => A.localDate(d);
      let from = '', to = '';
      if (k === 'today') { from = to = fmt(today); }
      else if (k === 'yesterday') { const y = new Date(today.getTime() - 864e5); from = to = fmt(y); }
      else if (k === '7') { from = fmt(new Date(today.getTime() - 6 * 864e5)); to = fmt(today); }
      A.$('#revFrom').value = from;
      A.$('#revTo').value = to;
      A.$$('#revPresets button').forEach(x => x.classList.toggle('active', x === b));
      renderReview();
    }));
    A.$('#btnRefresh').addEventListener('click', refreshOdds);
    A.$('#recDate').addEventListener('change', () => { A.state.recommendations = null; renderRecommendations(); });
    renderRecommendations();
  }
  window.OUFlows = { init, onTab, review, recommend };
  document.addEventListener('DOMContentLoaded', init);
})();
