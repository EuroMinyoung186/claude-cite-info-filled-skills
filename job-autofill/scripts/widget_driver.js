/*
 * widget_driver.js — widget_policy.js 위에서 도는 한 걸음 실행기 (확장·앱·Claude in Chrome 실험 공용)
 *   JAFNext()            → 스크롤(화면 절반씩)하며 다음 '입력'/'버튼'/'완료'까지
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
  function labelOf(el) {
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
  const hud = html => { let h = document.getElementById('jaf-hud'); if (!h) { h = document.createElement('div'); h.id = 'jaf-hud'; h.style.cssText = 'position:fixed;left:8px;top:60px;width:200px;max-height:440px;overflow:auto;z-index:2147483646;background:rgba(20,22,26,.92);color:#e8eaed;font:11px/1.5 system-ui,"Malgun Gothic";padding:10px 12px;border-radius:10px;box-shadow:0 4px 20px rgba(0,0,0,.3)'; h.innerHTML = '<b>코드 정책</b> <span style="color:#9aa1ab">종류→절차 · 값=policy/Qwen</span><div class="log"></div>'; document.documentElement.appendChild(h); } const d = document.createElement('div'); d.style.cssText = 'border-top:1px solid #333;padding-top:4px;margin-top:4px'; d.innerHTML = html; h.querySelector('.log').prepend(d); };
  const mark = el => { document.querySelectorAll('.jaf-target').forEach(e => { e.classList.remove('jaf-target'); e.style.boxShadow = ''; }); if (!el) return; el.classList.add('jaf-target'); el.style.boxShadow = '0 0 0 3px #f59e0b, 0 0 16px #f59e0b'; };
  const esc = s => String(s).replace(/</g, '&lt;');
  let step = 0;
  window.JAFStep = () => {
    const s = W.nextStep();
    if (s.action !== '입력' && s.action !== '버튼') { hud(`#${++step} <b>${s.action}</b> <span style="color:#9aa1ab">${esc(s.procedure)}</span>`); return JSON.stringify({ action: s.action }); }
    const info = W.classify(s.el); mark(info.box);
    return JSON.stringify({ action: s.action, ref: refOf(s.el), kind: s.kind, why: s.why, field: describe(s.el, s.kind) });
  };
  window.JAFDo = async (ref, value, note) => {
    const el = byRef(ref); const info = W.classify(el); step++;
    if (value === null || value === undefined) { const grp = el.name && el.type === 'radio' ? [...document.querySelectorAll(`input[name="${CSS.escape(el.name)}"]`)] : [el]; grp.forEach(x => x.dataset.jafSkip = '1'); hud(`#${step} ${esc(info.kind)} <b>${esc(describe(el, info.kind).label)}</b> → 넣을 것 없음`); return JSON.stringify({ ok: true, how: 'skip' }); }
    let target = el;
    if (info.kind === 'radio' && el.name) target = [...document.querySelectorAll(`input[name="${CSS.escape(el.name)}"]`)].find(x => clean(optionLabel(x)) === clean(value)) || el;
    const r = await W.act(target, W.classify(target), value);
    if (!r.ok) el.dataset.jafSkip = '1'; else { const grp = el.name && el.type === 'radio' ? [...document.querySelectorAll(`input[name="${CSS.escape(el.name)}"]`)] : [el]; grp.forEach(x => x.dataset.jafDone = '1'); }
    hud(`#${step} <span style="color:#9aa1ab">${esc(info.kind)}</span> <b>${esc(describe(el, info.kind).label)}</b> ← ${esc(value)} ${note ? `<span style="color:#9aa1ab">(${esc(note)})</span>` : ''} <span style="color:${r.ok ? '#4ac26b' : '#ff8a65'}">${r.ok ? '성공' : '실패 ' + esc(r.error || '')}</span>`);
    return JSON.stringify(r);
  };
  // 스크롤이면 화면 높이의 절반씩 내리고 다시 보기 → 입력할 칸이나 완료가 나올 때까지
  window.JAFNext = async () => {
    for (let i = 0; i < 20; i++) {
      const s = JSON.parse(window.JAFStep());
      if (s.action === '스크롤') { scrollBy(0, Math.round(innerHeight / 2)); await new Promise(r => setTimeout(r, 450)); continue; }
      return JSON.stringify(s);
    }
    return JSON.stringify({ action: '멈춤' });
  };
  hud('<span style="color:#9aa1ab">준비됨 — 저장/다음/제출은 누르지 않음 · 제출은 사용자가</span>');
  return 'driver ok';
})()
