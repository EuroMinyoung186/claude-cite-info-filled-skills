/*
 * widget_driver.js — widget_policy.js 위에서 도는 한 걸음 실행기 (확장·앱·Claude in Chrome 실험 공용)
 *   JAFAuto(profile)     → ★ 기본: 1단계(종류→절차) + 2단계(value_policy.js 값 정책)를 페이지 안에서 끝까지. 못 정한 칸만 ask로 돌려줌
 *   JAFFill([[ref,값,키]]) → Claude가 정한 ask 칸들을 한 번에
 *   JAFNext()            → 다음 '입력'/'버튼'/'완료' (화면 밖 칸도 DOM 순서로 바로)
 *   JAFStep()            → nextStep() 결과 + 2단계(값 정하기)에 보낼 칸 설명 {kind, type, label, section, placeholder, options}
 *   JAFDo(ref, value)    → 그 칸의 종류 절차 실행 (value=null이면 "넣을 것 없음" 표시만)
 *   라벨·섹션은 구조로: label[for] / aria-labelledby / aria-label / 같은 줄 앞쪽 글자 / 앞쪽 제목
 */
(() => {
  const W = window.JAFWidget;
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const attr = (el, a) => (el && el.getAttribute && el.getAttribute(a)) || '';
  let seq = document.querySelectorAll('[data-jaf-ref]').length;   // 다시 주입해도 이미 붙은 번호와 안 겹치게
  const refOf = el => { if (!el.dataset.jafRef) el.dataset.jafRef = `w${++seq}`; return el.dataset.jafRef; };
  const byRef = r => document.querySelector(`[data-jaf-ref="${CSS.escape(r)}"]`);
  const isOptLabel = x => x.tagName === 'LABEL' && x.control && /^(radio|checkbox)$/.test(x.control.type);
  function labelOf(el) {
    if (el.type === 'radio') {   // 보기 라벨(유/무)이 아니라 줄 제목 (2026-12-08 연습 지원서에서 '유'로 읽던 것)
      for (let p = el.parentElement, i = 0; p && i < 6; p = p.parentElement, i++) {
        const l = [...p.querySelectorAll('label, th, dt, legend')].find(x => !x.contains(el) && !isOptLabel(x) && clean(x.textContent) && (x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
        if (l) return clean(l.textContent).replace(/\*$/, '').trim();
      }
    }
    if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l && clean(l.textContent)) return clean(l.textContent).replace(/\*$/, '').trim(); }
    const lb = attr(el, 'aria-labelledby'); if (lb) { const t = lb.split(/\s+/).map(id => clean((document.getElementById(id) || {}).textContent)).join(' '); if (t) return t; }
    if (attr(el, 'aria-label')) return attr(el, 'aria-label');
    if (el.type === 'radio' || el.type === 'checkbox') { const g = el.closest('fieldset, [role=radiogroup], [role=group], ul'); const host = g && g.parentElement; const t = host && host.querySelector('legend, label:not(:has(input)), dt, th'); if (t) return clean(t.textContent).replace(/\*$/, '').trim(); }
    for (let p = el.parentElement, i = 0; p && i < 6; p = p.parentElement, i++) {
      const l = [...p.querySelectorAll('label, th, dt, legend')].find(x => !x.contains(el) && clean(x.textContent) && (x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (l) return clean(l.textContent).replace(/\*$/, '').trim();
    }
    return '';
  }
  // 섹션: 보이는 제목만, 탭 버튼 안 제목·머리/메뉴 제목은 제외 (2026-11-20 탭 버튼 h2를 섹션으로 읽던 것 수정)
  const hVis = h => { const r = h.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(h).visibility !== 'hidden'; };
  function sectionOf(el) { let s = ''; for (const h of document.querySelectorAll('h1,h2,h3,h4,h5,legend')) { if (h.closest('#jaf-hud, [role=tab], [role=tablist], header, nav') || !hVis(h)) continue; if (h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) s = clean(h.textContent); else break; } return s; }
  const optionLabel = el => clean(((el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest('label') || {}).textContent || el.value);
  function describe(el, kind) {
    const f = { kind, type: el.tagName === 'SELECT' || /dropdown|select/.test(kind) ? 'select' : el.type || el.tagName.toLowerCase(), label: labelOf(el), section: sectionOf(el), placeholder: el.placeholder || '' };
    // 같은 줄에 같은 종류 칸이 여러 개면 몇 번째인지 (기간 시작/종료 등 — 라벨이 같아 글자로는 구분 불가)
    const row = el.closest('li, tr, dd, .form-group, [class*=item], [class*=row]');
    const sameKind = row ? [...row.querySelectorAll('input, select')].filter(x => x.type === el.type && x.tagName === el.tagName && x.getBoundingClientRect().width > 0) : [];
    if (sameKind.length >= 2) { f.nth = sameKind.indexOf(el) + 1; f.of = sameKind.length; }
    if (el.tagName === 'SELECT') f.options = [...el.options].map(o => clean(o.text)).filter(Boolean);
    if (kind === 'radio' && el.name) f.options = [...document.querySelectorAll(`input[name="${CSS.escape(el.name)}"]`)].map(optionLabel);
    return f;
  }
  const hud = html => { let h = document.getElementById('jaf-hud'); if (!h) { h = document.createElement('div'); h.id = 'jaf-hud'; h.style.cssText = 'position:fixed;left:8px;top:60px;width:200px;max-height:440px;overflow:auto;z-index:2147483646;background:rgba(20,22,26,.92);color:#e8eaed;font:11px/1.5 system-ui,"Malgun Gothic";padding:10px 12px;border-radius:10px;box-shadow:0 4px 20px rgba(0,0,0,.3)'; h.innerHTML = '<b>코드 정책</b> <span style="color:#9aa1ab">종류→절차 · 값=정책, 못 정한 칸만 Claude</span><div class="log"></div>'; document.documentElement.appendChild(h); } const d = document.createElement('div'); d.style.cssText = 'border-top:1px solid #333;padding-top:4px;margin-top:4px'; d.innerHTML = html; h.querySelector('.log').prepend(d); };
  const mark = el => { document.querySelectorAll('.jaf-target').forEach(e => { e.classList.remove('jaf-target'); e.style.boxShadow = ''; }); if (!el) return; el.classList.add('jaf-target'); el.style.boxShadow = '0 0 0 3px #f59e0b, 0 0 16px #f59e0b'; };
  const esc = s => String(s).replace(/</g, '&lt;');
  let step = 0;
  // 시간 재기 (2026-12-08): 훑기(nextStep) / 입력(act, 종류별) / 일부러 기다림(sleep) / 스크롤 대기
  const T = window.__jafT || (window.__jafT = { wait: 0 });
  const tAdd = (k, ms) => { T[k] = (T[k] || 0) + ms; };
  window.JAFTiming = reset => { if (reset) { for (const k of Object.keys(T)) T[k] = 0; } const o = {}; for (const [k, v] of Object.entries(T)) o[k] = typeof v === 'number' ? Math.round(v) : v; return JSON.stringify(o); };
  window.JAFStep = () => {
    const t0 = performance.now(); const s = W.nextStep(); tAdd('scan_ms', performance.now() - t0); tAdd('scans', 1);
    if (s.action !== '입력' && s.action !== '버튼') { hud(`#${++step} <b>${s.action}</b> <span style="color:#9aa1ab">${esc(s.procedure)}</span>`); return JSON.stringify({ action: s.action }); }
    const info = W.classify(s.el); mark(info.box);
    return JSON.stringify({ action: s.action, ref: refOf(s.el), kind: s.kind, why: s.why, field: describe(s.el, s.kind) });
  };
  window.JAFDo = async (ref, value, note) => {
    const el = byRef(ref); const info = W.classify(el); step++;
    if (value === null || value === undefined) { const grp = el.name && el.type === 'radio' ? [...document.querySelectorAll(`input[name="${CSS.escape(el.name)}"]`)] : [el]; grp.forEach(x => x.dataset.jafSkip = '1'); hud(`#${step} ${esc(info.kind)} <b>${esc(describe(el, info.kind).label)}</b> → 넣을 것 없음`); return JSON.stringify({ ok: true, how: 'skip' }); }
    let target = el;
    if (info.kind === 'radio' && el.name) target = [...document.querySelectorAll(`input[name="${CSS.escape(el.name)}"]`)].find(x => clean(optionLabel(x)) === clean(value)) || el;
    const ta = performance.now(); const r = await W.act(target, W.classify(target), value); tAdd('act_ms', performance.now() - ta); tAdd(`act_${info.kind}_ms`, performance.now() - ta); tAdd('acts', 1);
    if (!r.ok) el.dataset.jafSkip = '1'; else { const grp = el.name && el.type === 'radio' ? [...document.querySelectorAll(`input[name="${CSS.escape(el.name)}"]`)] : [el]; grp.forEach(x => x.dataset.jafDone = '1'); }
    hud(`#${step} <span style="color:#9aa1ab">${esc(info.kind)}</span> <b>${esc(describe(el, info.kind).label)}</b> ← ${esc(value)} ${note ? `<span style="color:#9aa1ab">(${esc(note)})</span>` : ''} <span style="color:${r.ok ? '#4ac26b' : '#ff8a65'}">${r.ok ? '성공' : '실패 ' + esc(r.error || '')}</span>`);
    return JSON.stringify(r);
  };
  // nextStep은 화면 밖 칸도 DOM 순서로 바로 고른다. '스크롤'은 빈 칸이 하나도 없을 때뿐 → 맨 아래로 한 번 가서
  // 늦게 그려지는 칸(무한 스크롤 등)이 생기는지만 확인 (2026-12-08 사용자: 절반씩 스크롤이 너무 느림)
  window.JAFNext = async () => {
    for (let i = 0; i < 5; i++) {
      const s = JSON.parse(window.JAFStep());
      if (s.action === '스크롤') { scrollTo(0, document.documentElement.scrollHeight); tAdd('scroll_wait_ms', 300); await new Promise(r => setTimeout(r, 300)); continue; }
      return JSON.stringify(s);
    }
    return JSON.stringify({ action: '멈춤' });
  };
  // ---------- 자동 반복 (code as policy): 1단계 widget_policy + 2단계 value_policy를 페이지 안에서 끝까지 ----------
  //   JAFAuto(profile)  → 정책이 정한 칸은 바로 입력, 못 정한 칸만 ask로 모아 돌려줌 (Claude 호출은 화면당 몇 번)
  //   JAFFill([[ref, 값|null, 키], …]) → Claude가 정한 ask 칸들을 한 번에 입력
  //   프로필은 이 탭 메모리(window)에만 둔다 — 사이트 저장소(localStorage 등)에 쓰지 않음
  const POPUP = /^(popup|popup-button|modal-search)$/;
  const used = window.__jafUsed || (window.__jafUsed = new Set());   // 이미 넣은 반복 항목 키 → 다음 줄은 [i+1]
  const askList = window.__jafAskList || (window.__jafAskList = []);
  const markGroup = (el, k, v) => { const grp = el.name && el.type === 'radio' ? [...document.querySelectorAll(`input[name="${CSS.escape(el.name)}"]`)] : [el]; grp.forEach(x => { x.dataset[k] = v; }); };
  const short = v => { const s = String(v); return s.length > 30 ? s.slice(0, 30) + '…' : s; };
  function resolve(f, pf) {
    const V = window.JAFValue, d = V.decide(f, pf);
    // 같은 글자의 반복 줄(어학1·어학2 …): 이미 쓴 키면 다음 번호로 (화면 순서)
    while (d.key && /\[\d+\]/.test(d.key) && used.has(d.key)) {
      d.key = d.key.replace(/\[(\d+)\]/, (_, i) => `[${+i + 1}]`);
      if (d.key in pf) { d.value = pf[d.key]; d.option = f.options && f.options.length ? V.optionFor(d.value, f.options) : null; }
      else { d.key = 'none'; d.value = d.option = null; }
    }
    return d;
  }
  window.JAFAuto = async (profile, opt = {}) => {
    if (profile) window.__jafProfile = typeof profile === 'string' ? JSON.parse(profile) : profile;
    const P = window.__jafProfile;
    if (!P) return JSON.stringify({ error: '프로필 없음 — JAFAuto(profile)로 넘겨 주세요' });
    if (!window.JAFValue) return JSON.stringify({ error: 'value_policy.js가 안 들어 있음' });
    const pf = window.JAFValue.flat(P), t0 = Date.now(), budget = opt.budget || 20000;
    const filled = [], skipped = [], failed = [], ask = [];
    let status = '계속';
    // 아이디어 2·5: 즉시 칸은 한 번에. 페이지가 바뀐 뒤(새 섹션·줄)에만 다시 (MutationObserver)
    let dirty = true; const mo = new MutationObserver(() => { dirty = true; }); mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'disabled', 'hidden'] });
    const quickPass = () => {
      const tq = performance.now(); dirty = false;
      for (const x of W.scan()) {
        if (!W.QUICK.has(x.kind) || W.isFilled(x.el, x.kind)) continue;
        const f = describe(x.el, x.kind), d = resolve(f, pf);
        if (!d.key || d.key === 'none') continue;                 // 비움·질문은 아래 반복이 처리 (기록 남김)
        const value = f.options && f.options.length ? d.option : window.JAFValue.format(f, d.key, d.value, x.el);
        if (value == null) continue;
        const r = W.quick(x.el, x, value); if (!r) continue;
        markGroup(x.el, 'jafDone', '1'); refOf(x.el); if (/\[\d+\]/.test(d.key)) used.add(d.key);
        filled.push(`${f.label || f.placeholder || x.kind}←${short(value)}`); tAdd('quick', 1);
      }
      tAdd('quick_ms', performance.now() - tq);
    };
    try {
    while (Date.now() - t0 < budget) {
      if (dirty && !opt.noQuick) quickPass();
      const s = JSON.parse(await window.JAFNext());
      if (s.action === '완료' || s.action === '멈춤') { status = s.action; break; }
      if (s.action === '버튼') { await window.JAFDo(s.ref, true); continue; }
      const f = s.field, el = byRef(s.ref), d = resolve(f, pf);
      const label = f.label || f.placeholder || s.kind;
      const toAsk = why => { markGroup(el, 'jafSkip', 'ask'); const a = { ref: s.ref, kind: s.kind, field: f, guess: d.key && d.key !== 'none' ? { key: d.key, value: d.value } : null, why }; ask.push(a); askList.push(a); hud(`<span style="color:#f59e0b">Claude에게</span> <b>${esc(label)}</b> (${esc(why)})`); };
      if (d.key === 'none') { await window.JAFDo(s.ref, null, 'none'); skipped.push(label); continue; }
      if (!d.key) { toAsk(d.group ? '키 못 정함' : '묶음 못 정함'); continue; }
      let value;
      if (POPUP.test(s.kind)) {
        if (!/^personal\.(zipcode|address1)$/.test(d.key)) { toAsk('팝업 칸'); continue; }
        const p = P.personal || {};
        value = JSON.stringify({ query: p.address1, match: p.zipcode, daum: p.address_daum });
      } else if (f.options && f.options.length) {
        if (!d.option) { toAsk('같은 뜻 보기 없음'); continue; }
        value = d.option;
      } else value = window.JAFValue.format(f, d.key, d.value, el);
      if (/\[\d+\]/.test(d.key)) used.add(d.key);
      const r = JSON.parse(await window.JAFDo(s.ref, value, d.key));
      (r.ok ? filled : failed).push(r.ok ? `${label}←${short(value)}` : { ref: s.ref, label, key: d.key, value: short(value), error: r.error });
    }
    } finally { mo.disconnect(); }
    // 프로필 항목이 화면 줄보다 많은 반복 묶음 → 줄 추가 필요
    const needRows = {};
    for (const b of ['language', 'license', 'career']) {
      const idx = [...used].filter(k => k.startsWith(b + '[')).map(k => +k.match(/\[(\d+)\]/)[1]);
      const have = idx.length ? Math.max(...idx) + 1 : 0, want = (P[b] || []).length;
      if (have && want > have) needRows[b] = want - have;
    }
    hud(`<b>자동 ${status}</b> 채움 ${filled.length} · 비움 ${skipped.length} · Claude ${ask.length} · 실패 ${failed.length}`);
    return JSON.stringify({ status, filled: filled.length, filled_list: filled, skipped, ask, failed, need_rows: needRows, sec: Math.round((Date.now() - t0) / 100) / 10, timing: JSON.parse(window.JAFTiming()) });
  };
  window.JAFFill = async items => {
    const out = [];
    for (const [ref, value, key] of items) {
      const el = byRef(ref); if (!el) { out.push({ ref, ok: false, error: '칸 없음 (페이지 바뀜?)' }); continue; }
      if (key && /\[\d+\]/.test(key) && value !== null) used.add(key);
      const r = JSON.parse(await window.JAFDo(ref, value, key || 'Claude'));
      const i = askList.findIndex(a => a.ref === ref); if (i >= 0) askList.splice(i, 1);
      out.push({ ref, ok: r.ok, error: r.error });
    }
    return JSON.stringify(out);
  };
  hud('<span style="color:#9aa1ab">준비됨 — 저장/다음/제출은 누르지 않음 · 제출은 사용자가</span>');
  return 'driver ok';
})()
