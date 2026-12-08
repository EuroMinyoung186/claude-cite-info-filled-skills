/*
 * popup_task.js — 새 창(우편번호·학교 검색·기관 검색 등)을 JS만으로 다루는 코드. 확장·앱(WebView)·실험 공용.
 *   2026-11-20 사용자: "새 창까지 캡처할 수 있게" → "JS 자체도 할 수 있게 해. 앱 출시여서"
 *   → chrome.* API 없이도 동작해야 한다. 앱은 모든 창·프레임에 이 파일(+ widget_policy.js)을 주입한다고 가정.
 *
 * 이 파일이 하는 일 (어느 창·프레임에 들어가든 같은 코드)
 *   window.JAFInstallPopupTask(win)  그 창(win)에 작업 코드를 설치. 같은 출처 창이면 원래 페이지가 직접 설치할 수 있음
 *   win.JAFPopupTask(job)            검색칸 찾기 → job.query 입력 → 결과 중 job.match(없으면 query)를 포함한 항목 클릭
 *   win.JAFPopupSnapshot()           "캡처" 대신 화면 요약: 보이는 입력칸·버튼·목록 글자 (스크린샷은 앱이 찍음)
 *   postMessage 약속 (다른 출처 창):
 *     원래 페이지 → 새 창   {type:'jaf-popup-task', id, job}        (도착할 때까지 반복 전송)
 *     새 창 → 원래 페이지   {type:'jaf-popup-ack', id}                (받았음)
 *                           {type:'jaf-popup-result', id, result, snapshot}
 *     새 창 맨 위 프레임은 받은 작업을 하위 프레임에도 전달 (팝업 안 iframe에 검색칸이 있는 경우가 많음)
 */
(() => {
  function install(win) {
    if (!win || win.__jafPopupTask) return;
    win.__jafPopupTask = true;
    const doc = win.document;
    const sleep = ms => new Promise(r => win.setTimeout(r, ms));
    const clean = s => (s || '').replace(/\s+/g, ' ').trim();
    const norm = s => clean(s).replace(/\s/g, '').toLowerCase();
    const vis = el => { const r = el.getBoundingClientRect(); const st = win.getComputedStyle(el); return r.width > 1 && r.height > 1 && st.visibility !== 'hidden' && st.display !== 'none'; };
    const setv = (el, v) => { Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new win.Event('input', { bubbles: true })); };
    const key = (el, k) => ['keydown', 'keypress', 'keyup'].forEach(t => el.dispatchEvent(new win.KeyboardEvent(t, { bubbles: true, key: k, code: k, keyCode: k === 'Enter' ? 13 : 0, which: k === 'Enter' ? 13 : 0 })));
    const near = (el, sel) => { for (let p = el.parentElement, i = 0; p && i < 4; p = p.parentElement, i++) { const b = [...p.querySelectorAll(sel)].find(x => x !== el && vis(x)); if (b) return b; } return null; };

    function searchInput() {
      const ins = [...doc.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])')].filter(i => vis(i) && !i.readOnly && !i.disabled);
      const score = i => (i.type === 'search' ? 3 : 0) + (/검색|주소|도로명|지번|건물|학교|기관|회사|이름|명|search|keyword|query/i.test(`${i.placeholder} ${i.name} ${i.id} ${i.title}`) ? 2 : 0) + (near(i, 'button, [role=button], input[type=submit], input[type=button]') ? 1 : 0);
      return ins.sort((a, b) => score(b) - score(a))[0] || null;
    }

    win.JAFPopupSnapshot = () => ({
      url: win.location.href.slice(0, 120), title: doc.title,
      inputs: [...doc.querySelectorAll('input, select, textarea')].filter(vis).slice(0, 10).map(i => ({ type: i.type || i.tagName.toLowerCase(), placeholder: i.placeholder || '', value: (i.value || '').slice(0, 40) })),
      buttons: [...doc.querySelectorAll('button, a, [role=button]')].filter(vis).map(b => clean(b.textContent).slice(0, 20)).filter(Boolean).slice(0, 15),
      text: clean(doc.body ? doc.body.innerText : '').slice(0, 400),
    });

    win.JAFPopupTask = async job => {
      let input = null;
      for (let i = 0; i < 20 && !input; i++) { input = searchInput(); if (!input) await sleep(250); }
      if (!input) return { ok: false, noInput: true, frame: win.location.host, error: '검색칸 없음 (이 프레임)' };
      input.focus(); setv(input, job.query); key(input, 'Enter');
      const form = input.closest('form');
      const btn = near(input, 'button, [role=button], input[type=submit], input[type=button]');
      if (btn && /검색|찾기|조회|search|^$/i.test(clean(btn.textContent || btn.value || btn.getAttribute('aria-label')))) btn.click();
      else if (form && form.requestSubmit) { try { form.requestSubmit(); } catch (e) {} }
      const wants = [job.match, job.query].filter(Boolean).map(norm);
      for (let i = 0; i < 40; i++) {
        await sleep(300);
        const cands = [...doc.querySelectorAll('li, tr, dl, dd, a, button, [role=option], [role=row]')]
          .filter(e => vis(e) && !e.contains(input) && e.children.length < 30 && wants.some(w => norm(e.textContent).includes(w)));
        const item = cands.sort((a, b) => a.textContent.length - b.textContent.length)[0];
        if (item) {
          const target = item.matches('a, button, [role=button], [role=option]') ? item : (item.querySelector('a, button, [role=button]') || item);
          target.click();
          return { ok: true, frame: win.location.host, how: `검색 "${job.query}" → 결과 "${clean(item.textContent).slice(0, 40)}" 클릭` };
        }
      }
      return { ok: false, frame: win.location.host, error: '일치하는 결과 없음 — 사람이 골라야 함' };
    };

    // postMessage 약속: 원래 페이지가 보낸 작업을 받음 (다른 출처라도 됨)
    const seen = new Set();
    win.addEventListener('message', async e => {
      const d = e.data;
      if (!d || d.type !== 'jaf-popup-task' || seen.has(d.id)) return;
      seen.add(d.id);
      const home = (() => { try { return win.top.opener || e.source; } catch (_) { return e.source; } })();
      const reply = msg => { try { home.postMessage(msg, '*'); } catch (_) {} };
      if (win === win.top) reply({ type: 'jaf-popup-ack', id: d.id });
      for (let i = 0; i < win.frames.length; i++) { try { win.frames[i].postMessage(d, '*'); } catch (_) {} }   // 하위 프레임에도
      const result = await win.JAFPopupTask(d.job);
      if (result.ok || !result.noInput || win === win.top) reply({ type: 'jaf-popup-result', id: d.id, result, snapshot: win.JAFPopupSnapshot() });
    });
  }
  window.JAFInstallPopupTask = install;
  install(window);
  return 'popup_task ready';
})();
