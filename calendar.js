/* 大小球分析系统 2.0 — 今日日历（公历 + 农历，农历由浏览器内置日历系统提供） */
(function () {
  'use strict';
  const STEMS = '甲乙丙丁戊己庚辛壬癸';
  const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
  const ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
  const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  const DAY_ZH = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const lunarDayText = n => (n <= 10 ? '初' + DAY_ZH[n - 1] : n < 20 ? '十' + (n % 10 ? DAY_ZH[n % 10 - 1] : '') : n < 30 ? '廿' + (n % 10 ? DAY_ZH[n % 10 - 1] : '') : '三十');

  function lunar(date) {
    try {
      const fmt = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { year: 'numeric', month: 'long', day: 'numeric' });
      const parts = fmt.formatToParts(date);
      const get = t => { const p = parts.find(x => x.type === t); return p ? p.value : ''; };
      const yearName = get('yearName');
      const stem = STEMS.indexOf(yearName.charAt(0));
      const branch = BRANCHES.indexOf(yearName.charAt(1));
      const dayNum = parseInt(get('day'), 10);
      return {
        text: fmt.format(date).replace(/^\d+/, ''),
        yearName,
        zodiac: branch >= 0 ? ZODIAC[branch] : '',
        month: get('month'),
        day: isNaN(dayNum) ? '' : lunarDayText(dayNum),
        stemIndex: stem
      };
    } catch (e) {
      return null;
    }
  }

  function render(el, today) {
    const d = today || new Date();
    const year = d.getFullYear();
    const month = d.getMonth();
    const first = new Date(year, month, 1);
    const days = new Date(year, month + 1, 0).getDate();
    const l = lunar(d);
    const pad = n => String(n).padStart(2, '0');
    const todayNum = d.getDate();

    let cells = '<span class="cal-wd">一</span><span class="cal-wd">二</span><span class="cal-wd">三</span><span class="cal-wd">四</span><span class="cal-wd">五</span><span class="cal-wd">六</span><span class="cal-wd">日</span>';
    const lead = (first.getDay() + 6) % 7;
    for (let i = 0; i < lead; i++) cells += '<span class="cal-d empty"></span>';
    for (let n = 1; n <= days; n++) {
      cells += `<span class="cal-d${n === todayNum ? ' today' : ''}${(lead + n - 1) % 7 >= 5 ? ' wk' : ''}">${n}</span>`;
    }

    el.classList.add('has-pop');
    el.innerHTML = `
      <button class="cal-left" type="button" title="点击查看当月日历" aria-expanded="false">
        <span class="cal-day num">${todayNum}</span>
        <span class="cal-ym">${year} 年 ${month + 1} 月</span>
        <span class="cal-week">星期${WEEK[d.getDay()]} · 第 ${Math.ceil((todayNum + lead) / 7)} 周</span>
        <svg class="cal-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      <div class="cal-mid">
        <div class="cal-lunar">${l ? `${l.yearName}${l.zodiac ? '【' + l.zodiac + '】' : ''}年 ${l.month}${l.day}` : '农历信息不可用'}</div>
        <div class="cal-games" id="calGames"></div>
      </div>
      <div class="cal-pop" hidden><div class="cal-grid">${cells}</div></div>`;

    const btn = el.querySelector('.cal-left');
    const pop = el.querySelector('.cal-pop');
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const open = pop.hidden;
      pop.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', e => {
      if (!pop.hidden && !el.contains(e.target)) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    });
  }

  function setGames(text) {
    const el = document.getElementById('calGames');
    if (el) el.textContent = text;
  }

  window.OUCalendar = { render, setGames, lunar };
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('todayCalendar');
    if (el) render(el);
  });
})();
