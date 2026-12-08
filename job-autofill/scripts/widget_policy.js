/*
 * widget_policy.js — 1단계 코드 정책: 내용(칸 라벨)과 상관없이, 화면 요소의 "종류"로 조작 절차를 정한다.
 *   2026-11-20 사용자: "버튼인지 리스트인지 알고 그 경우에 어떤 선택을 해야 하는지가 먼저. 내용과 관련없이"
 *                     "저것들 전부 나올 수도 있잖아. 플러스 버튼 누르는 것들 있고… 지금 사이트에만 있는 거 말고"
 *   → 한 사이트가 아니라 웹 폼에 나올 수 있는 요소 전체를 종류로 나누고, 종류마다 절차를 둔다.
 *
 * window.JAFWidget
 *   classify(el)          → { kind, why, box, group? }   구조(태그·type·ARIA·readonly·주변 요소)로만. 사이트 클래스명/ID 안 씀
 *   probe(el)             → 구조로 모를 때: 한 번 눌러 보고 생긴 것(목록/달력/대화상자/새 줄/펼침/커서)으로 재분류
 *   act(el, info, value)  → 종류별 절차 실행
 *   nextStep()            → 위에서 첫 빈 칸 → 절차 / 없으면 스크롤 / 끝이면 완료
 *   scan(), KINDS(설명표)
 *
 * ─────────────────────────────── 종류표 ───────────────────────────────
 * [입력]
 *   text            빈 네모 (email/tel/number/url 포함)          누르기 → 입력 → 확인 → 오류문구 있으면 형식 바꿔 재시도
 *   split-text      한 줄에 여러 칸(전화 3칸, 이메일 아이디@도메인, 생년 년/월/일)   값 나눠 칸마다 입력 (maxlength 자동 이동 대응)
 *   masked-text     입력 마스크(___-____) — 값 직접 넣기가 안 먹음      한 글자씩 키 입력
 *   textarea        여러 줄 (글자수 제한)                          입력 → maxlength/글자수 초과 확인
 *   rich-editor     contenteditable / iframe 편집기(스마트에디터 등)   편집 영역 찾아 입력
 *   number          spinbutton / type=number (옆에 +/− 있을 수 있음)  입력, 안 먹으면 +/− 버튼으로 맞춤
 * [고르기]
 *   native-select   보이는 <select>                                보기 값 선택 → change
 *   multi-select    <select multiple> / 여러 개 고르는 목록           보기 여러 개 선택
 *   dropdown        눌러서 펼치는 목록 (숨은 select+대리 버튼, combobox, haspopup)   열기 → (목록 안 스크롤/더보기) → 항목 → 확인
 *   searchable      펼친 목록 위에 거르기 입력이 있는 드롭다운           열기 → 거르기 입력 → 항목
 *   autocomplete    치면 후보가 뜨는 입력 (서버 검색)                  입력 → 후보 대기 → 같은 항목 / "직접 입력"
 *   cascader        단계 목록(시/도 → 시/군/구)                       열기 → 1단계 항목 → 2단계 항목 …
 *   chain-select    앞 칸이 뒤 칸 보기를 바꾸는 select 연쇄            앞에서부터, 고를 때마다 다시 관찰
 *   tags            칩/태그 입력 (스킬, 키워드)                        입력 → Enter(또는 쉼표/추가) → 칩 생김 확인, 여러 개 반복
 *   radio           동그라미 보기 / 버튼처럼 생긴 보기(segmented)      보기 누르기
 *   checkbox        네모 체크                                         누르기 → checked 확인
 *   switch          토글                                              원하는 상태와 다르면 누르기
 *   slider          range / role=slider (어학 수준 상·중·하 등)        키보드 화살표 또는 드래그로 값 맞춤
 *   rating          별점 / 점수 버튼 줄                               해당 칸 누르기
 * [날짜·시간]
 *   date            type=date/month                                   값 입력(형식 yyyy-mm-dd)
 *   date-picker     읽기전용 + 달력 팝업 / 마스크 날짜                  값 입력 → 안 먹으면 달력 열기 → 년/월 이동 → 일 누르기
 *   date-split      년/월(/일) select 여러 개                          split 처럼 나눠서 각각 고르기
 *   time            type=time / 시간 고르기                            값 입력
 * [팝업·대화상자]
 *   popup           읽기전용 + 옆 버튼 (우편번호, 학교 검색 새 창)        버튼 → 팝업/새 창 → 검색 → 결과 누르기 (Claude in Chrome은 새 창 못 닿음)
 *   modal-search    버튼 → 같은 페이지 대화상자 안 검색               버튼 → 대화상자 입력 → 검색 → 결과 누르기 → 닫힘 확인
 *   native-dialog   alert/confirm/prompt                              가로채서 기록. confirm은 우리가 연 동작(줄 추가 등)만 확인, 삭제 확인은 취소
 * [구조 버튼] ("+" 하나도 역할이 여러 가지 — 주변 구조로 나누고, 모르면 눌러서 생긴 변화로)
 *   add-row         줄 추가 (+ 추가, 항목 추가, 반복 묶음 끝의 +)       프로필 항목이 줄보다 많을 때만 → 새 줄 생김 확인 → 다시 관찰
 *   remove-row      줄 삭제 (−, 삭제, ×)                              누르지 않음 (내가 만든 빈 줄 되돌릴 때만)
 *   stepper         숫자칸 옆 + / −                                   number 절차 안에서만
 *   expand          접힌 섹션 펼치기 (+, ▼, 펼치기, aria-expanded=false)   대상 칸이 접힌 곳에 있으면 누르기
 *   tag-add         태그 입력 옆 +/추가                               tags 절차 안에서만
 *   load-more       목록/검색 결과 "더보기"                            찾는 항목이 없을 때만
 *   clear           입력칸 안 × (값 지우기)                            잘못 넣은 값 고칠 때만
 *   search-button   검색 아이콘                                       autocomplete/modal-search 절차 안에서만
 *   popup-button    팝업 여는 버튼                                    popup 절차 안에서만
 *   tab             탭                                                현재 탭 끝나면 다음 탭
 *   help            ?, 도움말, 툴팁                                    누르지 않음
 *   button          기타                                              누르지 않음 (필요하면 probe)
 * [사람 몫 · 금지]
 *   forbidden       저장/임시저장/다음/이전/제출/지원하기               절대 누르지 않음
 *   consent         약관·개인정보 동의 체크                            사람 (자동으로 동의하지 않음)
 *   file            파일 첨부(사진, 증빙)                              사람
 *   password        비밀번호                                          사람
 *   captcha         캡차                                              사람
 *   auth            본인인증 / 로그인 / 인증번호                        사람
 * [그 외]
 *   prefilled       읽기전용 + 값 (계정에서 가져온 이름 등)              건드리지 않음
 *   disabled        잠긴 칸 — 앞 칸을 고르면 풀리는 경우 많음             건너뛰고, 앞 칸 뒤 다시 관찰
 *   unknown         구조로 판단 불가                                   probe
 *
 * 환경 처리 (모든 종류 공통)
 *   - 스크롤: 페이지·안쪽 스크롤 상자·가상 목록(안 보이는 항목은 목록을 내려야 생김)·가로 스크롤 표
 *   - iframe(같은 출처)·shadow DOM 안 요소도 찾는다
 *   - 고를 때마다 다시 관찰: 조건부 칸(있음 → 칸 생김), "직접입력" 보기 → 입력칸 생김, 잠긴 칸 풀림
 *   - 입력 후 오류문구(aria-invalid, role=alert, 칸 옆 경고)가 생기면 실패로 보고 → 형식 바꿔 재시도
 *   - 표 모양 폼(tr/td), 반복 묶음(…01, …02) 구조
 *   - 세션 연장 대화상자 등 예상 못 한 대화상자 → 멈추고 사람에게
 */
(() => {
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const norm = s => clean(s).replace(/\s/g, '').toLowerCase();
  // 시간 재기: 일부러 기다린 시간 합계 (JAFAuto 결과의 timing.wait)
  const T = window.__jafT || (window.__jafT = { wait: 0 });
  const sleep = ms => { T.wait += ms; return new Promise(r => setTimeout(r, ms)); };
  const OWN = el => el.closest && el.closest('#jaf-hud, #jaf-marks');
  const attr = (el, a) => (el && el.getAttribute && el.getAttribute(a)) || '';
  const vis = el => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); const st = getComputedStyle(el); return r.width > 1 && r.height > 1 && st.visibility !== 'hidden' && st.display !== 'none' && +st.opacity !== 0; };
  const textOf = el => clean(el.innerText || el.value || attr(el, 'aria-label') || attr(el, 'title') || (el.querySelector && el.querySelector('img[alt]') ? el.querySelector('img[alt]').alt : ''));

  // ---------- 버튼 글자 (UI 동사: 사이트가 달라도 거의 같음) ----------
  const RX = {
    forbidden: /^(임시\s*저장|저장(하기)?|다음(\s*단계)?|이전(\s*단계)?|제출(하기)?|최종\s*제출|지원(하기|서\s*제출|\s*완료)?|접수(하기)?|submit|save|next|prev(ious)?|back|apply|send|finish|확인\s*및\s*제출)$/i,
    addRow: /^(\+|＋)?\s*(항목|행|줄|경력|학력|자격(증)?|어학|활동|수상)?\s*(추가|더하기|등록\s*추가)\s*(\+|＋)?$|^add(\s+(more|row|item|another))?$|^(\+|＋)$/i,
    removeRow: /^(−|-|–|ー)?\s*(항목|행|줄)?\s*(삭제|제거|빼기)$|^(remove|delete)(\s+(row|item))?$|^(−|-|–)$/i,
    clear: /^(×|✕|x|지우기|clear|초기화)$/i,
    expand: /^(펼치기|더\s*보기\s*▼?|열기|접기|▼|▲|∨|∧|expand|collapse|show\s*more)$/i,
    loadMore: /^(더\s*보기|더\s*불러오기|load\s*more|see\s*more|more)$/i,
    popup: /우편\s*번호|주소\s*(검색|찾기)|postcode|zip|학교\s*(검색|찾기)|전공\s*(검색|찾기)|기관\s*(검색|찾기)/i,
    search: /^(검색|찾기|조회|search|🔍)$/i,
    help: /^(\?|도움말|help|안내|i|info|툴팁)$/i,
    auth: /본인\s*인증|휴대폰\s*인증|인증\s*(번호|요청|하기)|로그인|login|sign\s*in|아이핀|ipin/i,
    consent: /동의|약관|개인\s*정보.*(수집|이용|제공)|agree|consent|terms/i,
    captcha: /captcha|캡차|자동\s*입력\s*방지|보안\s*문자/i,
  };

  // 칸 하나를 감싸는 작은 묶음 (구조로: 이 요소와 옆 버튼/아이콘이 같이 들어 있는 가장 작은 조상)
  function wrapOf(el) {
    const r0 = el.getBoundingClientRect();
    let w = el.parentElement;
    for (let i = 0; i < 4 && w; i++, w = w.parentElement) {
      const r = w.getBoundingClientRect();
      if (r.height > r0.height * 3 + 40) break;
      if (w.querySelector('button, [role=button], svg, img, i, a') && w !== el) return w;
    }
    return el.parentElement || el;
  }
  // 한 줄(라벨 + 칸들) — 높이가 한 칸 정도인 조상
  function rowOf(el) {
    const r0 = el.getBoundingClientRect();
    let w = el.parentElement, best = w;
    for (let i = 0; i < 6 && w; i++, w = w.parentElement) {
      const r = w.getBoundingClientRect();
      if (r.height > Math.max(r0.height * 2.6, r0.height + 70)) break;
      best = w;
    }
    return best;
  }
  const typableInputs = root => [...root.querySelectorAll('input, textarea')].filter(x => !['radio', 'checkbox', 'button', 'submit', 'hidden', 'file', 'image', 'reset', 'range', 'color'].includes((x.type || '').toLowerCase()) && vis(x) && !OWN(x));
  const buttonsNear = el => { const w = wrapOf(el); return w ? [...w.querySelectorAll('button, [role=button], input[type=button], a')].filter(b => b !== el && vis(b)) : []; };
  function proxyOfHiddenSelect(sel) {
    let w = sel.parentElement;
    for (let i = 0; i < 3 && w; i++, w = w.parentElement) {
      const b = [...w.querySelectorAll('button, [role=combobox], [aria-haspopup], [tabindex]:not([tabindex="-1"])')].find(x => x !== sel && vis(x) && !OWN(x));
      if (b) return b;
    }
    return null;
  }
  const looksDate = el => /date|calendar|picker|birth/i.test(`${el.type} ${attr(el, 'name')} ${attr(el, 'id')} ${el.className}`)
    || /^(yyyy|yy)[\s.\-/년]*(mm)?|^\d{4}[.\-/]\d{2}|년\s*월/i.test(el.placeholder || '');
  const isMasked = el => /_{2,}|#{2,}|9{3,}/.test(el.placeholder || '') || !!attr(el, 'data-mask') || !!attr(el, 'data-inputmask');
  // 숫자칸 옆 +/− (stepper)
  const stepperOf = el => { const bs = buttonsNear(el); const plus = bs.find(b => /^(\+|＋|▲|up|increase|증가)$/i.test(textOf(b))); const minus = bs.find(b => /^(−|-|–|＋|▼|down|decrease|감소)$/i.test(textOf(b))); return plus || minus ? { plus, minus } : null; };

  // ---------- 분류 ----------
  function classify(el) {
    const tag = el.tagName, t = (el.type || '').toLowerCase(), role = attr(el, 'role');
    const hasPopup = attr(el, 'aria-haspopup'), auto = attr(el, 'aria-autocomplete'), expanded = attr(el, 'aria-expanded');
    const ro = el.readOnly || attr(el, 'aria-readonly') === 'true';
    // 꾸민 라디오/체크: 진짜 input은 숨기고 라벨만 보임 (2026-11-20 실사이트 보훈·장애) → 보이는 라벨이 대상
    const labelBox = x => { const l = (x.id && document.querySelector(`label[for="${CSS.escape(x.id)}"]`)) || x.closest('label'); return l && vis(l) ? l : x; };
    const R = (kind, why, box = el, extra = {}) => ({ kind, why, box: /radio|checkbox|consent/.test(kind) && box === el && !vis(el) ? labelBox(el) : box, ...extra });
    const near = clean((rowOf(el) || el).innerText).slice(0, 120);

    if (el.disabled || attr(el, 'aria-disabled') === 'true') return R('disabled', '잠긴 칸 (앞 칸 뒤 다시 관찰)');
    if (role === 'tab') return R('tab', 'role=tab');
    if (t === 'password') return R('password', '비밀번호 → 사람');
    if (t === 'file' || (role === 'button' && /첨부|업로드|upload|파일/i.test(textOf(el)))) return R('file', '파일 첨부 → 사람');
    if (RX.captcha.test(`${attr(el, 'name')} ${attr(el, 'id')} ${el.placeholder || ''}`) || (el.closest && el.closest('iframe[src*=captcha], .g-recaptcha, [class*=captcha]'))) return R('captcha', '캡차 → 사람');

    // select 계열
    if (tag === 'SELECT') {
      if (el.multiple) return R('multi-select', '<select multiple>');
      const row = rowOf(el), sibs = [...row.querySelectorAll('select')];
      const chain = sibs.length >= 2 && sibs.some(s => s !== el && s.options.length <= 1);
      if (sibs.length >= 2 && /년|월|일|year|month|day/i.test(sibs.map(s => s.options[0] && s.options[0].text).join(' ') + ' ' + near) && sibs.every(s => [...s.options].slice(1, 4).every(o => /^\d+/.test(clean(o.text)))))
        return R('date-split', '년/월/일 select 여러 개', el, { group: sibs });
      if (vis(el)) return R(chain ? 'chain-select' : 'native-select', chain ? '같은 줄 select 연쇄(뒤 칸 보기 비어 있음)' : '보이는 <select>');
      const p = proxyOfHiddenSelect(el);
      return p ? R(chain ? 'chain-select' : 'dropdown', '숨은 <select> + 보이는 대리 버튼', p) : R('native-select', '숨은 <select> (대리 없음 → 값 직접)');
    }
    // 고르기 계열
    // 묶음 컨테이너 (Ant Design 데모에서 확인): radiogroup → radio, 체크 묶음 → checkbox, 글자 없는 아이콘 보기 줄 → 별점
    const iconOnly = x => !clean(x.innerText) && x.querySelector('svg, img, i');
    if (role === 'radiogroup' || role === 'group' && el.querySelector('input[type=checkbox], [role=checkbox]')) {
      const items = [...el.querySelectorAll('input[type=radio], [role=radio], input[type=checkbox], [role=checkbox]')];
      if (items.length >= 3 && items.every(x => iconOnly(x.closest('li, label') || x))) return R('rating', '글자 없는 아이콘 보기 줄 (별점)');
      return R(el.querySelector('input[type=checkbox], [role=checkbox]') ? 'checkbox' : 'radio', `보기 묶음 (${items.length}개)`, el, { items });
    }
    if (role === 'radio' && iconOnly(el) && el.parentElement && el.parentElement.parentElement.querySelectorAll('[role=radio]').length >= 3) return R('rating', '글자 없는 아이콘 보기 (별점)');
    if (t === 'radio' || role === 'radio') {
      if (RX.consent.test(near) && /동의/.test(textOf(el.closest('label') || el) + near)) return R('consent', '동의 라디오 → 사람');
      return R('radio', 'radio');
    }
    if (t === 'checkbox' || role === 'checkbox' || role === 'menuitemcheckbox') {
      const lab = clean(((el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest('label') || {}).textContent || '');
      if (RX.consent.test(lab) || /전체\s*동의/.test(lab)) return R('consent', `동의 체크 "${lab.slice(0, 20)}" → 사람`);
      return R('checkbox', 'checkbox');
    }
    if (role === 'switch') return R('switch', 'role=switch');
    if (t === 'range' || role === 'slider') return R('slider', 'range / role=slider');
    if (role === 'radiogroup' && el.querySelectorAll('[role=radio], svg, [class*=star]').length >= 3 && /별|star|rating|점/i.test(attr(el, 'aria-label') + el.className)) return R('rating', '별점');
    if (role === 'spinbutton' || t === 'number') return R('number', 'spinbutton / type=number', el, { stepper: stepperOf(el) });
    if (t === 'date' || t === 'month' || t === 'datetime-local' || t === 'week') return R('date', `input type=${t}`);
    if (t === 'time') return R('time', 'input type=time');

    // 버튼 계열
    if (tag === 'BUTTON' || role === 'button' || role === 'link' || t === 'button' || t === 'submit' || t === 'reset' || (tag === 'A' && (el.href || attr(el, 'onclick'))) || role === 'menuitem') {
      const txt = textOf(el);
      if (RX.forbidden.test(txt) || t === 'submit' && !txt) return R('forbidden', `저장/제출/이동 "${txt}"`);
      if (RX.auth.test(txt)) return R('auth', `인증/로그인 "${txt}" → 사람`);
      if (hasPopup === 'listbox' || hasPopup === 'menu' || role === 'combobox') return R('dropdown', '버튼 + aria-haspopup');
      if (hasPopup === 'dialog') return R('modal-search', '버튼 + aria-haspopup=dialog');
      if (expanded === 'false' && attr(el, 'aria-controls')) return R('expand', 'aria-expanded=false (접힌 영역)');
      if (expanded === 'true' && attr(el, 'aria-controls')) return R('button', '이미 펼친 영역 버튼');
      // "+" / "−": 숫자칸 옆이면 stepper, 태그 입력 옆이면 tag-add, 펼침 표시면 expand, 그 밖은 줄 추가
      const nearInput = wrapOf(el).querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio])');
      if (/^(\+|＋|−|-|–)$/.test(txt)) {
        if (nearInput && (nearInput.type === 'number' || attr(nearInput, 'role') === 'spinbutton' || /^\d+$/.test(nearInput.value || ''))) return R('stepper', '숫자칸 옆 +/−');
        if (nearInput && wrapOf(el).querySelector('[class*=tag], [class*=chip], [role=listitem]')) return R('tag-add', '태그 입력 옆 +');
        if (/^(−|-|–)$/.test(txt)) return R('remove-row', '줄 빼기 −');
        return R('add-row', '+ (반복 묶음 추가로 추정 — 눌러서 새 줄 확인)');
      }
      if (RX.addRow.test(txt)) return R('add-row', `줄 추가 "${txt}"`);
      if (RX.removeRow.test(txt)) return R('remove-row', `줄 삭제 "${txt}"`);
      if (RX.clear.test(txt) && nearInput) return R('clear', '입력칸 지우기 ×');
      if (RX.loadMore.test(txt) && el.closest('[role=listbox], ul, ol, table, [class*=list], [class*=result]')) return R('load-more', `목록 더보기 "${txt}"`);
      if (RX.expand.test(txt)) return R('expand', `펼치기 "${txt}"`);
      if (RX.popup.test(txt)) return R('popup-button', `팝업 여는 버튼 "${txt}"`);
      if (RX.search.test(txt) || (!txt && el.querySelector('svg, i, img') && nearInput)) return R('search-button', '옆 입력칸 검색 버튼');
      if (RX.help.test(txt)) return R('help', '도움말');
      if (RX.loadMore.test(txt)) return R('load-more', `더보기 "${txt}"`);
      return R('button', `기타 버튼 "${txt.slice(0, 15)}"`);
    }

    // 입력 계열
    const typable = (tag === 'INPUT' && !['radio', 'checkbox', 'button', 'submit', 'hidden', 'file', 'image', 'reset', 'range', 'color'].includes(t)) || tag === 'TEXTAREA' || el.isContentEditable;
    if (typable) {
      if (RX.auth.test(`${el.placeholder || ''} ${attr(el, 'name')}`) && /인증|code|otp/i.test(`${el.placeholder || ''} ${attr(el, 'name')}`)) return R('auth', '인증번호 칸 → 사람');
      if (el.isContentEditable && tag !== 'INPUT' && tag !== 'TEXTAREA') return R('rich-editor', 'contenteditable 편집기');
      // combobox인데 글자를 못 치면 검색 없는 드롭다운 (Ant Design 데모에서 확인)
      // 여러 개 고르는 combobox: 칸 안에 고른 항목 칩(× 달린 작은 조각)이 쌓이는 구조 (Ant Design mode=multiple/tags)
      if ((role === 'combobox' || auto) && el.closest('[class*=multiple], [class*=tags], [class*=chips]')) return R('tags', '여러 개 고르는 combobox (칩)', wrapOf(el));
      if ((role === 'combobox' || auto) && ro) return R('dropdown', '읽기전용 combobox', wrapOf(el));
      if (auto === 'list' || auto === 'both' || role === 'combobox' || attr(el, 'list')) {
        if (el.closest('[role=listbox], [role=dialog], [class*=dropdown], [class*=popover]') && el.closest('[role=dialog], [class*=dropdown], [class*=popover]') !== document.body) return R('searchable', '펼친 목록 안 거르기 입력');
        return R('autocomplete', 'aria-autocomplete / combobox 입력');
      }
      if (wrapOf(el).querySelector('[class*=tag], [class*=chip], [role=listitem] [aria-label*=remove i]')) return R('tags', '칩/태그 입력');
      if (ro) {
        if (looksDate(el) || buttonsNear(el).some(b => /calendar|date|달력|날짜/i.test(textOf(b) + b.className))) return R('date-picker', '읽기전용 + 날짜 모양/달력 버튼');
        if (hasPopup === 'dialog') return R('modal-search', '읽기전용 + haspopup=dialog');
        if (hasPopup) return R('dropdown', '읽기전용 + haspopup');
        if (buttonsNear(el).some(b => RX.popup.test(textOf(b)) || RX.search.test(textOf(b)))) return R('popup', '읽기전용 + 옆 검색/팝업 버튼');
        if (el.value) return R('prefilled', '읽기전용 + 값 → 건드리지 않음');
        if (buttonsNear(el).length) return R('popup', '읽기전용 + 옆 버튼');
        return R('unknown', '읽기전용, 버튼 없음 → 눌러 보기');
      }
      if (looksDate(el)) return R(isMasked(el) ? 'date-picker' : 'date-picker', '날짜 모양 (입력 → 안 되면 달력)');
      if (isMasked(el)) return R('masked-text', '입력 마스크');
      if (tag === 'TEXTAREA') return R('textarea', '여러 줄');
      // 한 줄에 입력칸이 여러 개 + 사이에 - @ . / 같은 구분자 → 나눠진 칸
      const row = rowOf(el), parts = typableInputs(row);
      if (parts.length >= 2 && parts.length <= 4 && parts.every(p => p.tagName === 'INPUT') && /[-@.~/]|년|월|일/.test(clean(row.innerText)))
        return R('split-text', `한 줄에 칸 ${parts.length}개 (구분자 사이)`, el, { group: parts, index: parts.indexOf(el) });
      if (t === 'search' || /search|검색|찾기/i.test(`${attr(el, 'name')} ${el.placeholder || ''}`) && buttonsNear(el).length) return R('autocomplete', '검색형 입력');
      return R('text', '빈 네모 입력칸');
    }
    if (role === 'combobox' || hasPopup === 'listbox' || hasPopup === 'true') return R('dropdown', 'combobox / aria-haspopup');
    if (role === 'listbox') return R(attr(el, 'aria-multiselectable') === 'true' ? 'multi-select' : 'dropdown', 'listbox');
    if (role === 'textbox') return R('rich-editor', 'role=textbox');
    if (tag === 'IFRAME') return R('rich-editor', 'iframe (편집기 가능성)');
    return R('unknown', '구조로 판단 불가 → 눌러 보기');
  }

  // ---------- 눌러 보고 재분류 (모르는 칸 / "+" 확인) ----------
  const countInputs = () => document.querySelectorAll('input:not([type=hidden]), select, textarea').length;
  async function probe(el) {
    const SEL = '[role=listbox], [role=option], [role=dialog], [role=grid], [role=menu], ul, table, [class*=calendar], [class*=picker]';
    const before = new Set([...document.querySelectorAll(SEL)].filter(vis));
    const n0 = countInputs(), wins = window.length, exp0 = attr(el, 'aria-expanded');
    el.click(); await sleep(450);
    const appeared = [...document.querySelectorAll(SEL)].filter(x => vis(x) && !before.has(x) && !OWN(x));
    let kind = 'unknown', why = '눌러도 변화 없음';
    if (appeared.find(x => (x.innerText.match(/\b([1-9]|[12]\d|3[01])\b/g) || []).length >= 20)) { kind = 'date-picker'; why = '눌렀더니 달력'; }
    else if (appeared.some(x => /listbox|option|menu/.test(attr(x, 'role')) || x.tagName === 'UL')) { kind = 'dropdown'; why = '눌렀더니 목록'; }
    else if (appeared.some(x => attr(x, 'role') === 'dialog')) { kind = 'modal-search'; why = '눌렀더니 대화상자'; }
    else if (window.length > wins) { kind = 'popup'; why = '눌렀더니 새 창'; }
    else if (countInputs() > n0) { kind = 'add-row'; why = `눌렀더니 칸 ${countInputs() - n0}개 늘어남`; }
    else if (exp0 === 'false' && attr(el, 'aria-expanded') === 'true') { kind = 'expand'; why = '눌렀더니 펼쳐짐'; }
    else if (document.activeElement === el && (el.tagName === 'INPUT' || el.isContentEditable)) { kind = 'text'; why = '눌렀더니 커서'; }
    if (kind !== 'add-row' && kind !== 'expand') { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
    await sleep(150);
    return { kind, why, box: el };
  }

  // ---------- 실행 도구 ----------
  const setNative = (el, v) => { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); };
  const fire = (el, types) => { types.forEach(t => el.dispatchEvent(new Event(t, { bubbles: true }))); if (window.jQuery) { try { window.jQuery(el).trigger('change'); } catch (e) {} } };
  const realClick = el => { const r = el.getBoundingClientRect(); const o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, view: window }; ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(t => el.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, o))); };
  const key = (el, k) => ['keydown', 'keypress', 'keyup'].forEach(t => el.dispatchEvent(new KeyboardEvent(t, { key: k, code: k === 'Enter' ? 'Enter' : undefined, bubbles: true })));
  const typeKeys = async (el, s) => { el.focus(); for (const ch of String(s)) { key(el, ch); setNative(el, (el.value || '') + ch); el.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch, inputType: 'insertText' })); await sleep(15); } fire(el, ['change']); };
  const scrollableParent = el => { for (let p = el.parentElement; p; p = p.parentElement) { const st = getComputedStyle(p); if (/(auto|scroll)/.test(st.overflowY) && p.scrollHeight > p.clientHeight + 4) return p; } return null; };
  function ensureInView(el) {
    const sp = scrollableParent(el);
    if (sp) { const r = el.getBoundingClientRect(), pr = sp.getBoundingClientRect(); if (r.top < pr.top || r.bottom > pr.bottom) sp.scrollTop += r.top - pr.top - pr.height / 3; }
    const r = el.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 100) el.scrollIntoView({ block: 'center' });
  }
  const OPT_SEL = '[role=option], [role=menuitem], [role=treeitem], [role=listbox] li, ul li, [class*=option]:not(select):not(option)';
  const optionsVisible = () => [...document.querySelectorAll(OPT_SEL)].filter(x => vis(x) && !OWN(x) && clean(x.textContent) && clean(x.textContent).length < 80);
  const same = (a, b) => norm(a) === norm(b);
  // 오류문구: 칸이 aria-invalid가 되거나, 칸 주변에 role=alert / error·invalid 표시가 새로 보임
  // 오류문구 판정: 옆 드롭다운(aria-live 목록) 등 칸을 품은 요소는 제외 (2026-11-20 실사이트 평점 칸 오판)
  const errorNear = el => { if (attr(el, 'aria-invalid') === 'true') return '형식 오류(aria-invalid)'; const row = rowOf(el); const e = row && [...row.querySelectorAll('[role=alert], [aria-live], [class*=error], [class*=invalid], [class*=warn]')].find(x => vis(x) && clean(x.textContent) && clean(x.textContent).length < 80 && !x.querySelector('input, select, button, [role=combobox], [role=listbox]')); return e ? clean(e.textContent).slice(0, 40) : null; };

  // 후보 목록 기다리기: 맞는 항목이 보이면 바로, 목록이 멈췄는데(같은 목록 3번 연속) 없으면 기다리지 않고 끝
  //   2026-12-08 사용자 "검색이 너무 오래 걸림": 예전엔 못 찾으면 매번 250ms×12~20(3~5초)를 다 기다림
  async function waitList(pick, max = 3000) {
    let sig = '', stable = 0; const t0 = Date.now();
    while (Date.now() - t0 < max) {
      await sleep(100);
      const items = optionsVisible(), hit = pick(items);
      if (hit) return hit;
      const now = items.map(x => clean(x.textContent)).join('|');
      if (now && now === sig) { if (++stable >= 3) return null; } else stable = 0;
      sig = now;
    }
    return null;
  }

  // 목록에서 항목 찾기: 보이는 것 → 목록 안 스크롤(가상 목록) → 더보기
  async function findOption(value, rounds = 12) {
    for (let i = 0; i < rounds; i++) {
      const opts = optionsVisible();
      const hit = opts.find(x => same(x.textContent, value)) || opts.find(x => same((x.querySelector('[data-name]') || x).dataset.name || '', value));
      if (hit) return hit;
      const list = opts[0] && scrollableParent(opts[0]);
      if (list && list.scrollTop + list.clientHeight < list.scrollHeight - 2) { list.scrollTop += list.clientHeight * 0.8; await sleep(200); continue; }
      const more = [...document.querySelectorAll('button, a')].find(b => vis(b) && RX.loadMore.test(textOf(b)) && opts[0] && b.closest('[role=listbox], ul, [class*=list], [class*=result]'));
      if (more) { realClick(more); await sleep(400); continue; }
      await sleep(120);
    }
    return null;
  }

  // 값 나누기 (split-text, date-split): 프로필 값 "010-1234-5678", "a@b.com", "2000-01-01", "2015.03"
  const splitValue = (v, n) => { const p = String(v).split(/[-@./\s~]+/).filter(Boolean); return p.length === n ? p : null; };

  // 확인(confirm) 대화상자: 우리가 연 동작(줄 추가 등)만 확인, 나머지(삭제 확인 등)는 취소. alert는 기록만
  const dialogLog = [];
  let allowConfirm = false;
  if (!window.__jafDialogs) {
    window.__jafDialogs = true;
    const oa = window.alert, oc = window.confirm, op = window.prompt;
    window.alert = m => { dialogLog.push(['alert', String(m)]); };
    window.confirm = m => { dialogLog.push(['confirm', String(m), allowConfirm]); return allowConfirm && !/삭제|delete|remove|초기화/i.test(String(m)); };
    window.prompt = m => { dialogLog.push(['prompt', String(m)]); return null; };
    window.__jafRestoreDialogs = () => { window.alert = oa; window.confirm = oc; window.prompt = op; };
  }

  // ---------- 새 창 (JS만으로 — 앱 WebView에서도 동작, 2026-11-20 사용자 "JS 자체도 할 수 있게, 앱 출시") ----------
  // window.open을 가로채 사이트가 연 창의 참조를 잡는다
  const openedWindows = window.__jafOpened || (window.__jafOpened = []);
  if (!window.__jafOpenHook) {
    window.__jafOpenHook = true;
    const origOpen = window.open;
    window.open = function (...a) { const w = origOpen.apply(this, a); if (w) openedWindows.push({ w, url: String(a[0] || ''), t: Date.now() }); return w; };
  }
  // 잡은 창에 작업 전달 → 결과/화면 요약 받기. 같은 출처면 popup_task를 직접 설치, 다른 출처면 postMessage 약속(그 창에 주입돼 있어야 응답)
  async function runInWindow(w, job, filled) {
    const id = `jaf${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
    let acked = false, result = null;
    const onMsg = e => { const d = e.data; if (!d || d.id !== id) return; if (d.type === 'jaf-popup-ack') acked = true; if (d.type === 'jaf-popup-result' && (!result || d.result.ok)) { result = d; acked = true; } };
    window.addEventListener('message', onMsg);
    const t0 = Date.now();
    try {
      while (Date.now() - t0 < 20000) {
        if (filled()) break;
        if (w.closed) { await sleep(300); break; }
        try { if (w.document && w.document.readyState !== 'loading' && !w.__jafPopupTask && window.JAFInstallPopupTask) window.JAFInstallPopupTask(w); } catch (_) { /* 다른 출처 */ }
        if (!acked) { try { w.postMessage({ type: 'jaf-popup-task', id, job }, '*'); } catch (_) {} }
        if (!acked && Date.now() - t0 > 6000) break;                 // 아무도 약속에 답하지 않음 (다른 출처 + 주입 없음)
        if (result && !result.result.ok && result.result.error && !/검색칸 없음/.test(result.result.error)) break;
        await sleep(400);
      }
    } finally { window.removeEventListener('message', onMsg); }
    const snapshot = result && result.snapshot;
    if (filled()) return { ok: true, how: `새 창: ${result ? result.result.how : '창이 값을 넣고 닫힘'}`, snapshot };
    if (!acked) { try { w.close(); } catch (_) {} return { ok: false, error: '새 창이 작업을 못 받음 (다른 출처, 주입 없음) → 창 닫음' }; }
    return { ok: false, error: `새 창: ${(result && result.result.error) || '결과 없음'}`, snapshot };
  }

  async function act(el, info, value) {
    const { kind, box } = info;
    const HUMAN = { forbidden: '금지 버튼', consent: '동의는 사람', file: '파일 첨부는 사람', password: '비밀번호는 사람', captcha: '캡차는 사람', auth: '인증은 사람', prefilled: '이미 채워짐', disabled: '잠김 — 앞 칸 뒤 다시 관찰', help: '도움말', 'remove-row': '삭제는 하지 않음', clear: '지우기는 고칠 때만' };
    if (HUMAN[kind]) return { ok: false, skip: true, error: HUMAN[kind] };
    ensureInView(box); await sleep(120);
    const done = (ok, how, extra = {}) => { const err = ok ? errorNear(el) : null; return err ? { ok: false, error: `입력 후 오류문구: ${err}`, how } : { ok, how, ...extra }; };

    switch (kind) {
      case 'text': case 'textarea': case 'date': case 'time': case 'number': {
        el.focus(); realClick(el); setNative(el, value); fire(el, ['input', 'keyup', 'change']); el.blur(); await sleep(150);
        if (el.value === String(value)) return done(true, '값 입력');
        await typeKeys(el, value); el.blur(); await sleep(150);   // 마스크·키 이벤트만 받는 칸
        if (el.value.replace(/\D/g, '') === String(value).replace(/\D/g, '') && el.value) return done(true, '키 입력');
        if (kind === 'number' && info.stepper) return { ok: false, error: '숫자 입력 거부 — stepper 필요' };
        if (el.maxLength > 0 && String(value).length > el.maxLength) return { ok: false, error: `글자수 초과 (최대 ${el.maxLength})` };
        return { ok: false, error: '값이 안 들어감' };
      }
      case 'masked-text': { setNative(el, ''); await typeKeys(el, value); el.blur(); await sleep(150); return done(!!el.value, '키 입력(마스크)'); }
      case 'split-text': case 'date-split': {
        const group = info.group || [el]; const parts = splitValue(value, group.length);
        if (!parts) return { ok: false, error: `값을 ${group.length}칸으로 못 나눔` };
        for (let i = 0; i < group.length; i++) {
          const g = group[i];
          if (g.tagName === 'SELECT') { const o = [...g.options].find(o => same(o.text, parts[i]) || +clean(o.text).replace(/\D/g, '') === +parts[i]); if (o) { setNative(g, o.value); fire(g, ['change']); } }
          else { g.focus(); setNative(g, parts[i]); fire(g, ['input', 'keyup', 'change']); }
          await sleep(80);
        }
        return done(group.every((g, i) => g.tagName === 'SELECT' ? g.selectedIndex > 0 : g.value === parts[i]), `${group.length}칸에 나눠 입력`);
      }
      case 'rich-editor': {
        const target = el.tagName === 'IFRAME' ? el.contentDocument && el.contentDocument.body : el;
        if (!target) return { ok: false, error: '편집기 접근 불가(다른 출처 iframe)' };
        target.focus(); target.innerText = value; target.dispatchEvent(new InputEvent('input', { bubbles: true })); await sleep(150);
        return done(clean(target.innerText).includes(clean(value).slice(0, 10)), '편집기 입력');
      }
      case 'native-select': case 'chain-select': {
        if (el.tagName === 'SELECT' && vis(el)) { const o = [...el.options].find(o => same(o.text, value)); if (!o) return { ok: false, error: `보기 없음: ${value}` }; setNative(el, o.value); fire(el, ['input', 'change']); await sleep(300); return done(el.value === o.value, '보기 선택 (연쇄면 다시 관찰)'); }
      } // 숨은 select면 dropdown 절차로
      // falls through
      case 'dropdown': case 'searchable': {
        if (el.tagName === 'SELECT' && ![...el.options].some(o => same(o.text, value))) return { ok: false, error: `보기 없음: ${value}` };
        realClick(box); if (el.focus) el.focus(); await sleep(350);
        const filter = [...document.querySelectorAll('input')].find(x => vis(x) && x !== el && x.closest('[role=listbox], [role=dialog], [class*=dropdown], [class*=popover], [class*=select]') && document.activeElement === x);
        if (filter || kind === 'searchable') { const f = filter || el; setNative(f, value); fire(f, ['input']); await sleep(400); }
        const item = await findOption(value);
        if (!item) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return { ok: false, error: '열린 목록에 항목 없음' }; }
        realClick(item.querySelector('a, button') || item); await sleep(300);
        const ok = el.tagName === 'SELECT' ? same(el.options[el.selectedIndex] && el.options[el.selectedIndex].text, value) : norm(clean((box.innerText || '') + ' ' + (el.value || ''))).includes(norm(value));
        return done(ok, '열기 → 항목');
      }
      case 'multi-select': {
        const vals = Array.isArray(value) ? value : String(value).split(/[,;]\s*/);
        if (el.tagName === 'SELECT') { for (const o of el.options) o.selected = vals.some(v => same(o.text, v)); fire(el, ['change']); return done(true, '여러 개 선택'); }
        for (const v of vals) { const it = [...el.querySelectorAll('[role=option]')].find(x => same(x.textContent, v)); if (it && attr(it, 'aria-selected') !== 'true') { realClick(it); await sleep(150); } }
        return done(true, '여러 개 선택');
      }
      case 'cascader': {
        const path = Array.isArray(value) ? value : String(value).split(/\s*[>/›]\s*|\s+/);
        realClick(box); await sleep(350);
        for (const p of path) { const it = await findOption(p, 6); if (!it) return { ok: false, error: `단계 항목 없음: ${p}` }; realClick(it); await sleep(350); }
        return done(true, '단계별 고르기');
      }
      case 'autocomplete': {
        el.focus(); realClick(el); setNative(el, value); fire(el, ['input']); key(el, String(value).slice(-1));
        if (window.jQuery) { try { window.jQuery(el).trigger('keyup'); } catch (e) {} }
        let hit = null;
        const DIRECT = /직접\s*(입력|등록)|추가하기/;   // '○○ 직접 입력' 항목은 이름이 같아도 진짜 항목이 아님 (2026-12-08 연습 지원서: 경영학과 직접 입력을 골라 버림)
        const named = v => items => items.find(x => !DIRECT.test(x.textContent) && (same(x.textContent, v) || same((x.querySelector('[data-name]') || x).dataset.name || '', v)));
        let direct = null;   // 첫 목록에 "직접 입력"이 있으면 기억 (꼬리 떼기도 실패하면 다시 치지 않고 바로 씀)
        hit = await waitList(items => { const h = named(value)(items); if (!h) direct = items.find(x => /직접\s*입력|직접\s*등록|추가하기|add\s*"/i.test(x.textContent)) || direct; return h; });
        // 같은 항목이 없으면 끝의 일반 꼬리(학과·과·전공·학부·학교)를 떼고 다시 검색 → 뗀 이름과 같은 항목만 (비슷한 것은 안 고름)
        //   2026-11-20 실사이트: 프로필 "경영학과" ↔ 목록 "경영학" (경영학과로 치면 "파이낸스경영학과"만 뜸)
        //   순서: "과/부"만 뗌(경영학과→경영학, 경영학부→경영학) → 그래도 없으면 "학과/학부/전공"(전자학과→전자)
        //   (처음엔 /(학과|…|과)$/ 하나로 떼서 "경영학과"→"경영"이 됐음 — 실사이트에서 실패 확인 후 수정)
        const alts = [...new Set([String(value).replace(/(과|부)$/, ''), String(value).replace(/(학과|학부|전공)$/, '')])].filter(a => a && a !== String(value));
        for (const alt of alts) {
          if (hit) break;
          setNative(el, alt); fire(el, ['input']); key(el, alt.slice(-1)); if (window.jQuery) { try { window.jQuery(el).trigger('keyup'); } catch (e) {} }
          hit = await waitList(named(alt));
        }
        // 꼬리 떼기도 실패 → 원래 값으로 다시 치고 "○○ 직접 입력" 항목. 목록이 다시 그려지는 동안 옛 항목을 누르지 않게
        //   같은 항목이 두 번 연속 보일 때(목록이 멈춤) 누른다 (2026-11-20 자격증 명 실패 후 수정)
        if (!hit && direct && !alts.length && direct.isConnected) hit = direct;   // 다시 칠 필요 없음 (목록 그대로)
        if (!hit) {
          setNative(el, String(value)); fire(el, ['input']); key(el, String(value).slice(-1)); if (window.jQuery) { try { window.jQuery(el).trigger('keyup'); } catch (e) {} }
          let prev = null;
          for (let i = 0; i < 25 && !hit; i++) { await sleep(120); const cur = optionsVisible().find(x => /직접\s*(입력|등록)|추가하기/.test(x.textContent) && norm(x.textContent).includes(norm(value))); if (cur && cur === prev && cur.isConnected) hit = cur; prev = cur; }
        }
        if (!hit) { const sb = buttonsNear(el).find(b => RX.search.test(textOf(b)) || (!textOf(b) && b.querySelector('svg, i, img'))); if (sb) { realClick(sb); await sleep(800); hit = await findOption(value, 4); } }
        if (!hit) return el.value === String(value) ? done(true, '후보 없음 — 입력값 유지') : { ok: false, error: '후보 없음' };
        realClick(hit.querySelector('a, button') || hit); await sleep(300);
        // 확인은 칸 값으로만 (예전엔 옆 "검색" 글자까지 성공으로 봐서 빈칸을 성공으로 보고함 — 2026-11-20 자격증 명)
        if (!el.value) { await sleep(400); }
        return done(!!el.value, /직접|추가/.test(hit.textContent) ? '직접 입력 항목' : '후보 선택');
      }
      case 'tags': {
        const vals = Array.isArray(value) ? value : String(value).split(/[,;]\s*/);
        for (const v of vals) { el.focus(); setNative(el, v); fire(el, ['input']); key(el, 'Enter'); await sleep(200); const add = buttonsNear(el).find(b => /^(\+|＋|추가|add)$/i.test(textOf(b))); if (el.value && add) { realClick(add); await sleep(200); } }
        return done(true, `태그 ${vals.length}개 입력`);
      }
      case 'radio': case 'checkbox': case 'switch': {
        const want = kind === 'switch' ? !!value : true;
        const isOn = () => ('checked' in el ? el.checked : attr(el, 'aria-checked') === 'true');
        if (isOn() === want) return { ok: true, how: '이미 그 상태' };
        const lab = (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest('label') || el;
        realClick(lab); await sleep(150); if (isOn() !== want) { el.click(); await sleep(120); }
        return done(isOn() === want, '보기 누르기');
      }
      case 'slider': {
        const min = +(el.min || attr(el, 'aria-valuemin') || 0), max = +(el.max || attr(el, 'aria-valuemax') || 100), v = Math.max(min, Math.min(max, +value));
        if (el.tagName === 'INPUT') { setNative(el, String(v)); fire(el, ['input', 'change']); return done(+el.value === v, '값 설정'); }
        el.focus(); key(el, 'Home'); for (let i = min; i < v; i++) { key(el, 'ArrowRight'); await sleep(10); }
        return done(+attr(el, 'aria-valuenow') === v, '키보드로 맞춤');
      }
      case 'rating': { const items = [...el.querySelectorAll('[role=radio], button, label, svg')]; const it = items[Math.max(0, Math.min(items.length, +value) - 1)]; if (!it) return { ok: false, error: '별 없음' }; realClick(it); return done(true, `${value}번째 누르기`); }
      case 'date-picker': {
        if (!el.readOnly) { el.focus(); setNative(el, value); fire(el, ['input', 'keyup', 'change']); el.blur(); await sleep(150); if (el.value === String(value)) return done(true, '값 입력'); await typeKeys(el, value); el.blur(); await sleep(150); if (el.value) return done(true, '키 입력'); }
        setNative(el, value); fire(el, ['input', 'change']); await sleep(150);              // 읽기전용이어도 값 설정이 먹는 사이트가 많음
        if (el.value === String(value) && !errorNear(el)) return { ok: true, how: '읽기전용 날짜에 값 설정 (확인 필요)' };
        return { ok: false, error: '달력 조작 필요 (년/월 이동 → 일)' };
      }
      case 'expand': case 'add-row': case 'load-more': case 'tab': {
        const n0 = countInputs(); allowConfirm = kind === 'add-row'; realClick(el); await sleep(450); allowConfirm = false;
        if (kind === 'add-row') return { ok: countInputs() > n0, how: `줄 추가 (칸 ${countInputs() - n0}개 생김)`, dialogs: dialogLog.slice(-2) };
        return { ok: true, how: '누르기 → 다시 관찰' };
      }
      case 'popup': case 'popup-button': case 'modal-search': {
        // value: 문자열(찾을 말) 또는 {query, match, daum} — match는 결과 확인용(우편번호 등), daum은 Daum 우편번호 응답 객체
        const job = typeof value === 'object' && value ? value : (/^\s*\{/.test(String(value)) ? JSON.parse(value) : { query: String(value) });
        const btn = kind === 'popup' ? buttonsNear(el)[0] : el;
        if (!btn) return { ok: false, error: '팝업 버튼 없음' };
        const watch = [...rowOf(el).querySelectorAll('input:not([type=hidden])')];
        const before = watch.map(x => x.value).join('|');
        const filled = () => watch.some(x => x.value) && watch.map(x => x.value).join('|') !== before;
        const tried = [];
        const n0 = openedWindows.length, dlg0 = new Set([...document.querySelectorAll('[role=dialog], dialog')].filter(vis));
        realClick(btn); await sleep(700);
        // ① 같은 페이지 대화상자(레이어)
        const dlg = [...document.querySelectorAll('[role=dialog], dialog, [class*=modal], [class*=layer]')].find(d => vis(d) && !dlg0.has(d) && d.querySelector('input'));
        if (dlg) { const q = typableInputs(dlg)[0]; setNative(q, job.query); fire(q, ['input']); key(q, 'Enter'); const sb = [...dlg.querySelectorAll('button')].find(b => RX.search.test(textOf(b))); if (sb) realClick(sb); await sleep(800); const it = await findOption(job.match || job.query, 4) || [...dlg.querySelectorAll('li, tr, a, button')].find(x => vis(x) && norm(x.textContent).includes(norm(job.match || job.query))); if (it) { realClick(it.querySelector('a, button') || it); await sleep(500); if (filled()) return { ok: true, how: '대화상자 검색 → 결과' }; } tried.push('대화상자: 결과 없음'); }
        // ② 새 창: window.open을 가로채 잡은 창에 작업 전달 (같은 출처면 직접 설치, 다른 출처면 postMessage — 그 창에 popup_task.js가 주입돼 있어야 함)
        const opened = openedWindows.length > n0 ? openedWindows[openedWindows.length - 1].w : null;
        if (opened) {
          const r = await runInWindow(opened, job, filled);
          if (r.ok) return r;
          tried.push(r.error);
        } else if (!dlg) tried.push('새 창 안 열림');
        // ③ 사이트 팝업 API 가로채기 (한국 지원서에서 가장 흔한 다른 출처 팝업 = Daum 우편번호): 팝업 대신 사이트 완료 함수를 프로필 주소로 호출
        if (job.daum && window.daum && window.daum.Postcode) {
          const Orig = window.daum.Postcode; let ran = false;
          window.daum.Postcode = function (opts) { const fin = () => { ran = true; opts.oncomplete && opts.oncomplete(job.daum); opts.onclose && opts.onclose('COMPLETE_CLOSE'); }; return { open: fin, embed: fin }; };
          try { realClick(btn); } finally { window.daum.Postcode = Orig; }
          await sleep(500);
          if (ran && filled()) return { ok: true, how: `Daum 우편번호 API 가로채기 (${tried.join(' / ')})` };
          tried.push('API 가로채기 실패');
        }
        return { ok: false, error: `사람이 골라야 함 — ${tried.join(' / ')}` };
      }
      case 'stepper': case 'tag-add': case 'search-button': return { ok: false, skip: true, error: '다른 절차 안에서만 사용' };
      default: return { ok: false, error: `절차 없음: ${kind} → probe` };
    }
  }

  // ---------- 찾기: 문서 + 같은 출처 iframe + shadow DOM ----------
  const SCAN_SEL = 'input, select, textarea, button, a[href], a[onclick], [role=button], [role=link], [role=combobox], [role=listbox], [role=tab], [role=radio], [role=checkbox], [role=switch], [role=slider], [role=spinbutton], [role=textbox], [aria-haspopup], [aria-expanded], [contenteditable=true], iframe';
  let rootsCache = null, rootsAt = 0;
  function allRoots() {
    if (rootsCache && Date.now() - rootsAt < 2000) return rootsCache;   // 사라진 root는 vis()에서 걸러짐
    const roots = [document];
    for (const f of document.querySelectorAll('iframe')) { try { if (f.contentDocument) roots.push(f.contentDocument); } catch (e) {} }
    const walk = root => root.querySelectorAll('*').forEach(n => { if (n.shadowRoot) { roots.push(n.shadowRoot); walk(n.shadowRoot); } });
    roots.slice().forEach(walk);
    rootsCache = roots; rootsAt = Date.now();
    return roots;
  }
  function scan() {
    const out = [], proxies = new Set(), seen = new Set();
    for (const root of allRoots()) {
      for (const s of root.querySelectorAll('select')) if (!vis(s)) { const p = proxyOfHiddenSelect(s); if (p) proxies.add(p); }
      for (const el of root.querySelectorAll(SCAN_SEL)) {
        if (OWN(el) || (el.type || '') === 'hidden' || proxies.has(el) || seen.has(el)) continue;
        if (el.closest('header, footer, nav, [role=banner], [role=navigation], [role=contentinfo]')) continue;   // 사이트 머리/바닥(검색창 등)은 지원서 아님
        seen.add(el);
        const c = classify(el);
        if (!vis(c.box) && el.tagName !== 'SELECT') continue;
        if (el.tagName === 'SELECT' && !vis(el) && !proxyOfHiddenSelect(el)) continue;
        out.push({ el, ...c });
      }
    }
    return out;
  }

  // ---------- 다음 행동 (내용 무관) ----------
  const FILL = new Set(['text', 'split-text', 'masked-text', 'textarea', 'rich-editor', 'number', 'native-select', 'multi-select', 'dropdown', 'searchable', 'autocomplete', 'cascader', 'chain-select', 'tags', 'radio', 'switch', 'slider', 'rating', 'date', 'date-picker', 'date-split', 'time', 'popup', 'modal-search', 'unknown']);
  function isFilled(el, kind) {
    if (el.dataset && el.dataset.jafSkip) return true;
    if (el.tagName === 'SELECT') return el.multiple ? el.selectedOptions.length > 0 : el.selectedIndex > 0 && !!el.value;
    if (el.dataset && el.dataset.jafDone) return true;            // 이번 실행에서 이미 정한 칸
    // 라디오: 페이지 기본값(defaultChecked)으로만 체크된 것은 빈칸으로 본다 → 값 단계가 프로필과 비교
    //   (2026-11-20 실사이트 부/복수전공: 기본 "해당없음" 체크, 프로필은 "부전공")
    if (kind === 'radio') { const grp = el.name ? [...el.ownerDocument.querySelectorAll(`input[name="${CSS.escape(el.name)}"]`)] : [el]; const on = grp.find(x => x.checked); if (on) return !on.defaultChecked; return attr(el, 'aria-checked') === 'true'; }
    if (kind === 'rich-editor') return !!clean(el.tagName === 'IFRAME' ? (el.contentDocument && el.contentDocument.body.innerText) : el.innerText);
    if (kind === 'switch' || kind === 'slider' || kind === 'rating' || kind === 'unknown') return !!(el.dataset && el.dataset.jafDone);
    if ('value' in el) return !!el.value;
    return !!clean(el.textContent);
  }
  function nextStep() {
    const all = scan();
    const todo = all.filter(x => FILL.has(x.kind) && !isFilled(x.el, x.kind)).map(x => ({ ...x, top: x.box.getBoundingClientRect().top })).sort((a, b) => a.top - b.top);
    // 2026-12-08 사용자 "스크롤이 너무 오래 걸림": 칸은 DOM에 이미 있으므로 화면 밖이어도 위에서부터 첫 빈 칸을 바로 고른다
    //   (act가 그 칸만 화면 가운데로 가져와 사용자는 계속 진행을 봄). 예전: 화면 안 칸만 → 절반씩 스크롤 + 450ms 대기 반복
    const target = todo.find(x => x.top > 60 && x.top < innerHeight - 120) || todo[0];
    if (target) return { action: '입력', el: target.el, kind: target.kind, why: target.why, procedure: KINDS[target.kind] };
    const collapsed = all.find(x => x.kind === 'expand' && attr(x.el, 'aria-expanded') === 'false');
    if (collapsed) return { action: '버튼', el: collapsed.el, kind: 'expand', procedure: KINDS.expand };
    if (scrollY + innerHeight < document.documentElement.scrollHeight - 50) return { action: '스크롤', procedure: '맨 아래로 한 번 (늦게 그려지는 칸 확인)', amount: document.documentElement.scrollHeight };
    return { action: '완료', procedure: '이 화면 빈 칸 없음 → 다음 탭. 저장/다음/제출은 사람. 줄 추가는 프로필 항목 수를 보고 2단계가 정함' };
  }

  const KINDS = {
    text: '누르기 → 입력 → 확인 (오류문구 → 형식 바꿔 재시도)', 'split-text': '값을 나눠 칸마다 입력', 'masked-text': '한 글자씩 키 입력', textarea: '입력 → 글자수 확인', 'rich-editor': '편집 영역 찾아 입력', number: '입력, 안 되면 +/−',
    'native-select': '보기 선택', 'multi-select': '여러 개 선택', dropdown: '열기 → 목록 안 스크롤/더보기 → 항목', searchable: '열기 → 거르기 입력 → 항목', autocomplete: '입력 → 후보 대기 → 같은 항목 / 직접 입력 / 검색 버튼', cascader: '열기 → 단계별 항목', 'chain-select': '앞 칸부터, 고를 때마다 다시 관찰', tags: '입력 → Enter/추가 반복', radio: '보기 누르기', checkbox: '누르기', switch: '원하는 상태로', slider: '화살표 키/값', rating: 'n번째 누르기',
    date: '값 입력', 'date-picker': '값 입력 → 안 되면 달력', 'date-split': '년/월/일 나눠 고르기', time: '값 입력',
    popup: '옆 버튼 → 팝업 검색 → 결과', 'modal-search': '대화상자 검색 → 결과', 'native-dialog': '가로채 기록, 우리가 연 동작만 확인',
    'add-row': '프로필 항목이 더 있을 때만 → 새 줄 확인', 'remove-row': '누르지 않음', stepper: 'number 절차 안에서만', expand: '접힌 곳에 대상 있으면 누르기', 'tag-add': 'tags 절차 안에서만', 'load-more': '항목 못 찾을 때만', clear: '고칠 때만', 'search-button': '검색칸 절차 안에서만', 'popup-button': 'popup 절차 안에서만', tab: '현재 탭 끝나면', help: '누르지 않음', button: '누르지 않음 (필요하면 probe)',
    forbidden: '절대 누르지 않음', consent: '사람', file: '사람', password: '사람', captcha: '사람', auth: '사람', prefilled: '건드리지 않음', disabled: '앞 칸 뒤 다시 관찰', unknown: 'probe',
  };

  // ---------- 즉시 입력 (2026-12-08 사용자 아이디어 2: 같은 종류는 기다리지 않고 한 번에) ----------
  //   텍스트·날짜 값·보이는 select·라디오는 값 설정이 바로 반영되므로 대기(sleep) 없이 넣고 바로 확인.
  //   확인이 안 되면 null → 원래 절차(act)로. 측정: 연습 지원서에서 대기가 페이지 시간의 87%였음
  const QUICK = new Set(['text', 'textarea', 'date', 'date-picker', 'number', 'native-select', 'radio']);
  function quick(el, info, value) {
    const { kind } = info; if (!QUICK.has(kind)) return null;
    if (kind === 'native-select') {
      if (el.tagName !== 'SELECT' || !vis(el) || el.disabled) return null;
      const o = [...el.options].find(o => same(o.text, value)); if (!o) return null;
      setNative(el, o.value); fire(el, ['input', 'change']); return el.value === o.value ? { ok: true, how: '즉시 선택' } : null;
    }
    if (kind === 'radio') {
      const grp = el.name ? [...el.ownerDocument.querySelectorAll(`input[name="${CSS.escape(el.name)}"]`)] : [el];
      const lab = x => clean(((x.id && x.ownerDocument.querySelector(`label[for="${CSS.escape(x.id)}"]`)) || x.closest('label') || {}).textContent || x.value);
      const t = grp.find(x => same(lab(x), value)); if (!t) return null;
      t.click(); return t.checked ? { ok: true, how: '즉시 선택' } : null;
    }
    if (el.disabled) return null;
    setNative(el, String(value)); fire(el, ['input', 'keyup', 'change']);
    return el.value === String(value) ? { ok: true, how: '즉시 입력' } : null;
  }

  window.JAFWidget = { classify, probe, act, quick, QUICK, scan, nextStep, isFilled, KINDS, ensureInView, findOption, dialogLog, errorNear };
  return `widget_policy loaded (${Object.keys(KINDS).length} kinds)`;
})()
