/* 环球旅人手册 · 交互逻辑 */
(function () {
  'use strict';
  const D = window.TRAVEL_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '¥' + D.fmt(n);
  function scrollTo(el) { if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2400);
  }
  function dateAdd(str, days) {
    const d = new Date(str + 'T00:00:00'); d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function cnDate(str) { const p = str.split('-'); return p[1] + '月' + p[2] + '日'; }
  function weekday(str) { return '日一二三四五六'[new Date(str + 'T00:00:00').getDay()]; }

  /* ---------- 基础渲染 ---------- */
  $('#statDest').textContent = D.DESTINATIONS.length;
  $('#statVisa').textContent = D.VISAS.length;

  /* ---------- 行程规划 ---------- */
  let legs = [{ id: 'bangkok', days: 5 }];
  const todayPlus = new Date(); todayPlus.setDate(todayPlus.getDate() + 14);
  $('#startDate').value = todayPlus.toISOString().slice(0, 10);

  function renderLegs() {
    const opts = D.DESTINATIONS.map(d => `<option value="${d.id}"${d.id === 'bangkok' ? '' : ''}>${esc(d.name)} · ${esc(d.country)}</option>`).join('');
    $('#legs').innerHTML = legs.map((l, i) => `
      <div class="leg-row">
        <div class="leg-no">第 ${i + 1} 段 · ${i === 0 ? '主要目的地' : '顺路多玩一站'}</div>
        <div class="field"><label>目的地</label><select data-leg-dest="${i}">${opts}</select></div>
        <div class="field"><label>停留天数</label><input type="number" min="1" max="30" value="${l.days}" data-leg-days="${i}"></div>
        <button class="leg-remove" type="button" data-remove="${i}" ${legs.length === 1 ? 'disabled' : ''}>${legs.length === 1 ? '' : '移除'}</button>
      </div>`).join('');
    legs.forEach((l, i) => { $(`[data-leg-dest="${i}"]`).value = l.id; });
  }
  renderLegs();

  $('#addLeg').addEventListener('click', () => { legs.push({ id: 'tokyo', days: 3 }); renderLegs(); });
  $('#legs').addEventListener('click', e => {
    const b = e.target.closest('[data-remove]'); if (!b) return;
    legs.splice(+b.dataset.remove, 1); renderLegs();
  });
  $('#legs').addEventListener('change', e => {
    const d = e.target.dataset.legDest, n = e.target.dataset.legDays;
    if (d !== undefined) legs[+d].id = e.target.value;
    if (n !== undefined) legs[+n].days = Math.max(1, Math.min(30, +e.target.value || 1));
  });

  function flightEstimate(dest, region) {
    if (region === '国内') return 900;
    if (['亚洲', '亚洲/欧洲'].includes(region)) return 2200;
    if (region === '欧洲') return 5200;
    if (region === '大洋洲' || region === '美洲') return 6500;
    if (region === '非洲') return 4800;
    return 3000;
  }

  $('#plannerForm').addEventListener('submit', e => {
    e.preventDefault();
    const start = $('#startDate').value || dateAdd(new Date().toISOString().slice(0, 10), 14);
    const style = $('#style').value, budget = +$('#budget').value || 12000;
    const people = +$('#people').value, audience = $('#audience').value;
    const st = D.STYLES[style];
    const chosen = legs.map(l => ({ ...l, dest: D.DESTINATIONS.find(d => d.id === l.id) })).filter(l => l.dest);
    if (!chosen.length) { toast('请先选择目的地'); return; }

    const totalDays = chosen.reduce((s, l) => s + l.days, 0);
    const end = dateAdd(start, totalDays - 1);
    const cats = { stay: 0, food: 0, local: 0, ticket: 0, misc: 0 };
    let dailyTotal = 0, flights = 0;
    const daysHtml = []; let cursor = start;

    chosen.forEach((l, idx) => {
      const c = D.dailyCost(l.dest, style);
      dailyTotal += c.total * l.days;
      Object.keys(cats).forEach(k => cats[k] += c[k] * l.days);
      flights += Math.round(flightEstimate(l.dest, l.dest.region) * (l.dest.region === '国内' ? 1 : 1));
      const attractions = l.dest.attractions;
      for (let day = 1; day <= l.days; day++) {
        const a1 = attractions[(day - 1) % attractions.length];
        const a2 = attractions[(day) % attractions.length];
        const food1 = l.dest.food[(day - 1) % l.dest.food.length];
        const hotel = l.dest.hotels[(day - 1) % l.dest.hotels.length];
        daysHtml.push(`
          <div class="day-line">
            <div class="day-date"><b>D${chosen.slice(0, idx).reduce((s, x) => s + x.days, 0) + day}</b>${cnDate(cursor)} 周${weekday(cursor)}</div>
            <div class="day-body">
              <em>${esc(l.dest.name)}</em> · 上午 <b>${esc(a1[0])}</b>（约 ¥${a1[1]}）｜下午 <b>${esc(a2[0])}</b>｜晚上 ${esc(food1[0])}（约 ¥${food1[1]}）
              <br><span style="color:var(--ink-3)">交通：${esc(st.transport)}　住宿：${esc(hotel[0])}　当日参考：${money(c.total)}/人</span>
            </div>
          </div>`);
        cursor = dateAdd(cursor, 1);
      }
    });

    flights *= people;
    const stayTotal = Math.round(cats.stay * people * 0.92); // 双人可分摊房费
    const otherTotal = Math.round((cats.food + cats.local + cats.ticket + cats.misc) * people);
    const insurance = 120 * people;
    const buffer = Math.round((flights + stayTotal + otherTotal + insurance) * 0.08);
    const planTotal = flights + stayTotal + otherTotal + insurance + buffer;
    const perDay = Math.round(dailyTotal * people / totalDays);
    const diff = budget - planTotal;
    const ratio = Math.min(100, Math.round(budget / planTotal * 100));

    const catRows = [
      ['往返交通', flights, '#1d6ba5'], ['住宿', stayTotal, '#2f8ac4'], ['餐饮',
        Math.round(cats.food * people), '#59a8d4'], ['门票体验', Math.round(cats.ticket * people), '#8cc6e6'],
      ['市内交通', Math.round(cats.local * people), '#a8d6ee'], ['保险/备用金', insurance + buffer, '#c9e4f3']
    ];
    const max = Math.max(...catRows.map(r => r[1]), 1);
    const budgetBars = catRows.map(r => `<div class="budget-row"><span>${r[0]}</span><div class="bar"><i style="width:${Math.round(r[1] / max * 100)}%;background:${r[2]}"></i></div><b>${money(r[1])}</b></div>`).join('');

    const primary = chosen[0].dest;
    const localTotal = Math.round(otherTotal / D.RATES[primary.currency]);
    const tips = {
      adult: ['出发前核对护照有效期≥6个月，打印签证与酒店订单各一份', '开通信用卡境外交易并告知银行出行地，避免刷卡被风控', '购买含紧急救援与医疗救助的境外旅游保险'],
      minor: ['提前办出生证明/亲属关系公证与监护人同意书', '给孩子随身放中英文联系卡，约定走失集合点', '住宿选可接待未成年人的酒店，入住前电话确认'],
      student: ['用在校证明 + 父母资助材料替代在职证明', '优先免签/落地签国家，寒暑假错峰省钱', '学信网认证与父母银行流水提前准备'],
      work: ['绝不可用旅游签/免签身份打工，必须办工作许可', '备无犯罪证明与学历/职业资格认证（可能需公证认证）', '核对雇主资质与合同条款，警惕“高薪”骗局'],
      business: ['准备海外邀请函与明确商务日程', '带上营业执照与公司介绍信，费用承担方要写清', '了解目的国海关申报与外汇管制要求']
    }[audience];

    const visaHints = chosen.map(l => `<span class="tag">${esc(l.dest.country)}：${esc(l.dest.visa)}</span>`).join('');
    const verdict = diff >= 0
      ? `<div class="verdict ok">预算充足：按当前风格估算，你还剩约 ${money(diff)} 可自由支配（购物、升级酒店或增加体验）。</div>`
      : `<div class="verdict warn">预算缺口约 ${money(-diff)}。建议：减少 1 段目的地、把风格改为「穷游」，或把住宿降到民宿/青旅。</div>`;

    $('#result').innerHTML = `
      <div class="result-head">
        <h3>${esc($('#fromCity').value || '出发地')} → ${chosen.map(l => esc(l.dest.name)).join(' → ')}</h3>
        <p>${start} 至 ${end} · 共 ${totalDays} 天 · ${people} 人 · ${esc(st.name)}（${esc(st.desc)}）</p>
      </div>
      <div class="result-grid">
        <div class="panel">
          <h4>每日时间分配（参考模板）</h4>${daysHtml.join('')}
        </div>
        <div>
          <div class="panel">
            <h4>总预算分配（人民币 / 全程）</h4>
            ${budgetBars}
            <div class="budget-total"><span>预计合计</span><strong>${money(planTotal)}</strong></div>
            <div class="budget-total" style="border:0;padding-top:2px"><span>你设定的预算</span><b>${money(budget)}</b></div>
            ${verdict}
          </div>
          <div class="panel" style="margin-top:18px">
            <h4>关键提醒</h4>
            <div style="margin-bottom:10px">${visaHints}</div>
            <p class="tip-line">按 ${esc(D.CURRENCY_NAMES[primary.currency] || primary.currency)} 计，日常花费约 <b>${D.fmt(localTotal)}</b>（按中间价 ${D.RATES[primary.currency]} 换算），实际以当地价格为准。</p>
            <p class="tip-line">人均每天参考 ${money(perDay)}，含住宿、餐饮、门票与市内交通，不含往返大交通。</p>
            ${tips.map(t => `<p class="tip-line">${esc(t)}</p>`).join('')}
          </div>
        </div>
      </div>`;
    $('#result').hidden = false;
    scrollTo($('#result'));
  });

  /* ---------- 目的地库 ---------- */
  let region = '全部';
  function renderFilters() {
    const regions = ['全部', ...new Set(D.DESTINATIONS.map(d => d.region))];
    $('#regionFilters').innerHTML = regions.map(r => `<button data-region="${esc(r)}" class="${r === region ? 'active' : ''}">${esc(r)}</button>`).join('');
  }
  function renderDestinations(list) {
    $('#destGrid').innerHTML = list.map(d => `
      <article class="dest-card" data-id="${d.id}" tabindex="0" role="button" aria-label="查看${esc(d.name)}详情">
        <div class="dest-top"><div><div class="dest-country">${esc(d.country)}</div><h3>${esc(d.name)}</h3></div><span class="region-badge">${esc(d.region)}</span></div>
        <p>${esc(d.intro)}</p>
        <div class="dest-meta"><span>建议 ${d.days} 天 · ${esc(d.best)}</span><b>${money(D.dailyCost(d, 'normal').total)}<small>/天</small></b></div>
      </article>`).join('');
  }
  renderFilters(); renderDestinations(D.DESTINATIONS);
  $('#regionFilters').addEventListener('click', e => {
    const b = e.target.closest('[data-region]'); if (!b) return;
    region = b.dataset.region; renderFilters();
    renderDestinations(region === '全部' ? D.DESTINATIONS : D.DESTINATIONS.filter(d => d.region === region));
  });

  function openDest(id) {
    const d = D.DESTINATIONS.find(x => x.id === id); if (!d) return;
    const st = D.dailyCost(d, 'normal');
    $('#destDetail').innerHTML = `
      <div class="detail-head"><h2>${esc(d.name)} · ${esc(d.country)}</h2>
        <p>${esc(d.intro)}</p>
        <div class="detail-tags"><span class="tag">${esc(d.region)}</span><span class="tag">建议 ${d.days} 天</span><span class="tag">最佳季节 ${esc(d.best)}</span><span class="tag">币种 ${esc(d.currency)}</span></div>
      </div>
      <div class="detail-block"><h4>签证与入境</h4><div class="detail-row"><span>${esc(d.visa)}</span></div></div>
      <div class="detail-block"><h4>值得去的景点（参考票价）</h4><div class="detail-list">
        ${d.attractions.map(a => `<div class="detail-row"><span>${esc(a[0])} <small>${esc(a[2] || '')}</small></span><b>¥${a[1]}</b></div>`).join('')}
      </div></div>
      <div class="detail-block"><h4>好吃不踩雷</h4><div class="detail-list">
        ${d.food.map(f => `<div class="detail-row"><span>${esc(f[0])}</span><b>¥${f[1]}</b></div>`).join('')}
      </div></div>
      <div class="detail-block"><h4>住哪里（每晚参考）</h4><div class="detail-list">
        ${d.hotels.map(h => `<div class="detail-row"><span>${esc(h[0])}</span><b>¥${h[1]}</b></div>`).join('')}
      </div></div>
      <div class="detail-block"><h4>一天大概花多少（中等风格 / 人）</h4>
        <div class="detail-row"><span>住宿 ${money(st.stay)} · 餐饮 ${money(st.food)} · 门票 ${money(st.ticket)} · 交通 ${money(st.local)} · 杂项 ${money(st.misc)}</span><b>${money(st.total)}</b></div>
      </div>
      <button class="btn btn-primary" id="addToPlan" type="button">加入我的行程</button>`;
    $('#destOverlay').hidden = false;
    $('#addToPlan').addEventListener('click', () => {
      if (!legs.some(l => l.id === d.id)) legs.push({ id: d.id, days: Math.min(5, d.days) });
      renderLegs(); $('#destOverlay').hidden = true;
      scrollTo($('#planner')); toast('已加入行程，可调整天数后生成方案');
    });
  }
  $('#destGrid').addEventListener('click', e => { const c = e.target.closest('[data-id]'); if (c) openDest(c.dataset.id); });
  $('#destGrid').addEventListener('keydown', e => { if (e.key === 'Enter') { const c = e.target.closest('[data-id]'); if (c) openDest(c.dataset.id); } });
  $('#closeDest').addEventListener('click', () => $('#destOverlay').hidden = true);
  $('#destOverlay').addEventListener('click', e => { if (e.target.id === 'destOverlay') e.currentTarget.hidden = true; });

  /* ---------- 行前准备 ---------- */
  $$('.tab').forEach(tab => tab.addEventListener('click', () => {
    $$('.tab').forEach(t => t.classList.toggle('active', t === tab));
    $$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tab.dataset.tab));
  }));
  function renderVisa(q = '') {
    const s = q.trim().toLowerCase();
    const list = D.VISAS.filter(v => [v.country, v.type, v.detail, v.docs].join(' ').toLowerCase().includes(s));
    $('#visaBody').innerHTML = list.length ? list.map(v => {
      const cls = v.type.includes('免签') ? 'free' : (v.type.includes('落地') || v.type.includes('电子签')) ? 'voa' : 'need';
      return `<tr><td><b>${esc(v.country)}</b></td><td><span class="vtype ${cls}">${esc(v.type)}</span></td><td>${esc(v.detail)}</td><td>${esc(v.fee)}<br>${esc(v.time)}</td><td>${esc(v.docs)}</td><td>${esc(v.official)}</td></tr>`;
    }).join('') : '<tr><td colspan="6">没有匹配结果，换个关键词试试。</td></tr>';
  }
  renderVisa();
  $('#visaSearch').addEventListener('input', e => renderVisa(e.target.value));

  const CK = 'wander-checklist-v1';
  let checked = {}; try { checked = JSON.parse(localStorage.getItem(CK) || '{}'); } catch (_) { }
  $('#checklist').innerHTML = D.CHECKLIST.map((g, i) => `<div class="check-card"><h4>${esc(g[0])}</h4>${g[1].map((t, j) => `<label><input type="checkbox" data-ck="${i}-${j}" ${checked[i + '-' + j] ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`).join('');
  $('#checklist').addEventListener('change', e => {
    if (!e.target.matches('[data-ck]')) return;
    checked[e.target.dataset.ck] = e.target.checked;
    try { localStorage.setItem(CK, JSON.stringify(checked)); } catch (_) { }
  });

  $('#simGrid').innerHTML = D.SIMS.map(s => `<div class="mini-card"><h4>${esc(s.type)}</h4><dl>
    <dt>适合</dt><dd>${esc(s['适合'])}</dd><dt>大概花费</dt><dd>${esc(s.cost)}</dd><dt>注意</dt><dd>${esc(s.note)}</dd>
  </dl></div>`).join('');
  $('#appGrid').innerHTML = D.APPS.map(g => `<div class="app-col"><h4>${esc(g.cat)}</h4><ul>${g.items.map(i => `<li><b>${esc(i[0])}</b><span>${esc(i[1])}</span></li>`).join('')}</ul></div>`).join('');

  /* ---------- 人群指南 ---------- */
  $('#audienceGrid').innerHTML = D.AUDIENCES.map(a => `<article class="aud-card" data-icon="${esc(a.icon)}">
    <div class="aud-icon" style="background:${a.color}">${esc(a.icon)}</div>
    <h3>${esc(a.title)}</h3><p class="sum">${esc(a.summary)}</p><ul>${a.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
  </article>`).join('');

  /* ---------- 汇率 ---------- */
  const curKeys = ['CNY', 'USD', 'EUR', 'JPY', 'THB', 'GBP', 'KRW', 'SGD', 'HKD', 'AUD'];
  $('#fxFrom').innerHTML = curKeys.map(c => `<option value="${c}"${c === 'CNY' ? ' selected' : ''}>${D.CURRENCY_NAMES[c]}</option>`).join('');
  $('#fxTo').innerHTML = curKeys.map(c => `<option value="${c}"${c === 'USD' ? ' selected' : ''}>${D.CURRENCY_NAMES[c]}</option>`).join('');
  function calcFx() {
    const amt = +$('#fxAmount').value || 0, f = $('#fxFrom').value, t = $('#fxTo').value;
    const cny = amt / D.RATES[f], out = cny * D.RATES[t];
    $('#fxResult').textContent = D.fmt(out) + ' ' + D.CURRENCY_NAMES[t];
    $('#fxRateNote').textContent = `1 ${D.CURRENCY_NAMES[f]} ≈ ${(D.RATES[t] / D.RATES[f]).toFixed(4)} ${D.CURRENCY_NAMES[t]}（中间价 ${D.RATE_DATE}）`;
  }
  $('#fxAmount').addEventListener('input', calcFx);
  $('#fxFrom').addEventListener('change', calcFx);
  $('#fxTo').addEventListener('change', calcFx);
  $('#fxSwap').addEventListener('click', () => {
    const f = $('#fxFrom').value; $('#fxFrom').value = $('#fxTo').value; $('#fxTo').value = f; calcFx();
  });
  calcFx();
  $('#rateList').innerHTML = curKeys.filter(k => k !== 'CNY').map(k => `<div class="rate-item"><span>${D.CURRENCY_NAMES[k]}</span><b>${D.RATES[k] < 0.01 ? D.RATES[k].toFixed(6) : D.RATES[k].toFixed(4)}</b></div>`).join('');
  $('#fxEdu').innerHTML = D.FX_EDU.map(x => `<p><b>${esc(x[0])}：</b>${esc(x[1])}</p>`).join('');

  /* ---------- 全站搜索 ---------- */
  const index = [];
  D.DESTINATIONS.forEach(d => {
    index.push({ cat: '目的地', title: d.name + ' · ' + d.country, desc: d.intro, key: [d.name, d.country, d.intro, d.region, d.visa].join(' '), dest: d.id });
    d.attractions.forEach(a => index.push({ cat: '景点', title: a[0] + '（' + d.country + '）', desc: '参考票价 ¥' + a[1] + ' · ' + (a[2] || ''), key: a[0] + ' ' + d.name + ' ' + d.country + ' ' + (a[2] || ''), dest: d.id }));
    d.food.forEach(f => index.push({ cat: '美食', title: f[0] + '（' + d.country + '）', desc: '参考价 ¥' + f[1], key: f[0] + ' ' + d.name + ' ' + d.country, dest: d.id }));
    d.hotels.forEach(h => index.push({ cat: '住宿', title: h[0] + '（' + d.country + '）', desc: '每晚参考 ¥' + h[1], key: h[0] + ' ' + d.name + ' ' + d.country, dest: d.id }));
  });
  D.VISAS.forEach(v => index.push({ cat: '签证', title: v.country + ' · ' + v.type, desc: v.detail + '｜核心材料：' + v.docs, key: [v.country, v.type, v.detail, v.docs, v.official].join(' ') }));
  D.APPS.forEach(g => g.items.forEach(i => index.push({ cat: 'App', title: i[0], desc: g.cat + '｜' + i[1], key: i[0] + ' ' + g.cat + ' ' + i[1] })));
  D.SIMS.forEach(s => index.push({ cat: '通讯', title: s.type, desc: s.cost + '｜' + s.note, key: s.type + ' ' + s['适合'] + ' ' + s.note }));
  D.AUDIENCES.forEach(a => index.push({ cat: '人群', title: a.title, desc: a.summary, key: a.title + ' ' + a.summary + ' ' + a.points.join(' ') }));
  D.FX_EDU.forEach(x => index.push({ cat: '汇率', title: x[0], desc: x[1], key: x[0] + ' ' + x[1] }));

  function runSearch(q) {
    const s = q.trim().toLowerCase();
    $('#searchResults').innerHTML = !s ? '<div class="sr-item"><span>输入关键词开始搜索，例如「大皇宫」「申根」「eSIM」。</span></div>' :
      (() => { const hits = index.filter(i => i.key.toLowerCase().includes(s)).slice(0, 30);
        return hits.length ? hits.map((h, n) => `<div class="sr-item" data-hit="${n}"><span class="sr-cat">${esc(h.cat)}</span><b>${esc(h.title)}</b><span>${esc(h.desc)}</span></div>`).join('') : '<div class="sr-item"><span>没有找到相关内容，试试更短的关键词。</span></div>';
      })();
    $('#searchResults')._hits = index.filter(i => i.key.toLowerCase().includes(s)).slice(0, 30);
  }
  function openSearch(prefill) {
    $('#searchOverlay').hidden = false;
    if (prefill !== undefined) $('#globalSearch').value = prefill;
    runSearch($('#globalSearch').value); $('#globalSearch').focus();
  }
  $('#openSearch').addEventListener('click', () => openSearch(''));
  $('#closeSearch').addEventListener('click', () => $('#searchOverlay').hidden = true);
  $('#searchOverlay').addEventListener('click', e => { if (e.target.id === 'searchOverlay') e.currentTarget.hidden = true; });
  $('#globalSearch').addEventListener('input', e => runSearch(e.target.value));
  $('#searchResults').addEventListener('click', e => {
    const item = e.target.closest('[data-hit]'); if (!item) return;
    const hit = ($('#searchResults')._hits || [])[+item.dataset.hit]; if (!hit) return;
    if (hit.dest) { $('#searchOverlay').hidden = true; openDest(hit.dest); }
    else { toast('已定位关键词，可到对应板块查看详情'); $('#searchOverlay').hidden = true; }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { $('#searchOverlay').hidden = true; $('#destOverlay').hidden = true; }
    if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) { e.preventDefault(); openSearch(''); }
  });

  /* 快捷搜索 */
  function quick(q) { $('#quickSearch').value = q; openSearch(q); scrollTo($('#quickSearch')); }
  $('#quickSearchBtn').addEventListener('click', () => quick($('#quickSearch').value));
  $('#quickSearch').addEventListener('keydown', e => { if (e.key === 'Enter') quick(e.target.value); });
  $$('.hot-tags button').forEach(b => b.addEventListener('click', () => quick(b.dataset.q)));
})();
