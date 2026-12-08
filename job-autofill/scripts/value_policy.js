/*
 * value_policy.js — 2단계(무슨 값) 코드 정책: 칸 글자(섹션·라벨·placeholder·title·보기) → 프로필 키·보기·형식
 *   window.JAFValue.decide(field, flatProfile) → {group, key, option, value}
 *     key = 'none' : 프로필 정보 아님 / 프로필에 없음 → 건너뜀
 *     key = null 또는 (보기 칸인데 option = null) : 코드가 못 정함 → Claude가 정한다
 *   window.JAFValue.flat(profile)  → {"personal.name_ko": …, "language[0].test_name": …}
 *   window.JAFValue.format(field, key, value, el) → 칸 모양(type=date/month, placeholder YYYY.MM, 숫자만…)에 맞춘 값
 * 한국어 지원서에서 흔한 말의 규칙 (사이트별 정답표 아님). 원본: 로컬 tools/policy.py
 */
(() => {
  const SECTION_RULES = [   // 어학·자격·경력을 먼저: "어학사항"에 "학사"가 들어 있음
    [/어학|외국어|공인\s*영어/i, 'language'],
    [/자격|면허/i, 'license'],
    [/경력|재직|근무\s*이력/i, 'career'],
    [/석\s*박사\s*통합/i, 'education.master_integrated'],
    [/박사/i, 'education.doctor'],
    [/석사|대학원/i, 'education.master'],
    [/전문\s*대|전문\s*학사|[23]\s*[·,.]?\s*3?\s*년제/i, 'education.associate'],
    [/대학교|학사|학부|4\s*년제|대학(?!원)/i, 'education.bachelor'],
    [/고등\s*학교|고교/i, 'education.high_school'],
    [/자기\s*소개|자소서|지원\s*동기|에세이|직무\s*선택|지원\s*분야|모집\s*분야|동의|약관|추천인/i, 'other'],
    [/인적|기본\s*정보|개인\s*정보|신상|병역|보훈|장애|연락처/i, 'personal'],
    [/학력/i, 'education'],
  ];
  const OTHER_LABEL = /직무\s*선택|지원\s*(분야|직무|부문)|모집\s*(분야|부문)|희망\s*(직무|근무지)|근무\s*희망지|자기\s*소개|지원\s*동기|추천인/i;
  const PERSONAL_LABEL = /성명|이름|성별|생년|생일|휴대|연락처|전화|이메일|e-?mail|주소|우편|병역|보훈|장애/i;
  const NOISE = /오늘\s*하루|다시\s*보지|패밀리\s*사이트|회사\s*소개|추천인|동의합니다|수집.{0,3}이용/i;
  // 프로필에 없는 비슷한 칸: 비상연락처·자택전화 ≠ phone, 이수학점 ≠ gpa (value_rules.md 2)
  const NOT_PROFILE = /비상\s*연락|긴급\s*연락|보호자|자택\s*전화|집\s*전화|이수\s*학점|취득\s*학점|본\s*분교|소재지|군\s*별|계급|병과/i;

  const EDU_KEYS = [
    [/통합/i, 'integrated'],
    [/(부|복수)\s*\/?\s*(복수\s*)?전공\s*(명|학과|이름)|(부|복수)\s*\/?\s*(복수\s*)?전공.*학과/i, 'minor_major'],
    [/부\s*\/?\s*복수|복수\s*전공|부\s*전공/i, 'minor_type'],
    [/학교\s*명|학교/i, 'school_name'],
    [/졸업\s*(구분|여부)|학적|재학\s*(구분|상태)/i, 'graduation_status'],
    [/시작|입학/i, 'start_ym'],
    [/종료|졸업\s*(년|연|일)|졸업\s*\(|졸업$/i, 'end_ym'],
    [/기간/i, 'start_ym'],
    [/만점|기준/i, 'gpa_max'],
    [/평점|학점|gpa/i, 'gpa'],
    [/학과|전공/i, 'major'],
  ];
  const PERSONAL_KEYS = [
    [/last|family|surname|성\s*\(\s*영|(영문|영어|english).*성\s*\(/i, 'name_en_last'],
    [/first|given|이름\s*\(\s*영|(영문|영어|english).*이름\s*\(/i, 'name_en_first'],
    [/성명|이름/i, 'name_ko'],
    [/성\s*별/i, 'gender'],
    [/생년|생일/i, 'birthdate'],
    [/휴대|핸드폰|연락처|전화/i, 'phone'],
    [/도메인|@\s*뒤|(이메일|e-?mail).*직접\s*입력/i, 'email_domain'],
    [/아이디|@\s*앞|앞\s*자리/i, 'email_id'],
    [/이메일|e-?mail/i, 'email'],
    [/우편|zip/i, 'zipcode'],
    [/상세\s*주소|나머지\s*주소|동\s*\/\s*호|호수/i, 'address2'],
    [/주소/i, 'address1'],
    [/병역|군\s*복무|군필/i, 'military_status'],
    [/보훈/i, 'veteran'],
    [/장애/i, 'disability'],
  ];
  const LIST_KEYS = {
    language: [[/어학\s*(구분|종류)|언어|^\s*외국어\s*$|외국어\s*(종류|구분)/i, 'language'], [/시험\s*(명|종류)|어학\s*시험/i, 'test_name'],
      [/시험\s*일|응시\s*일|취득\s*일/i, 'test_date'], [/번호|등록/i, 'cert_no'], [/점수|성적/i, 'score'], [/등급|급수|레벨|level/i, 'grade']],
    license: [[/등급\s*없/i, 'no_grade'], [/자격\s*증?\s*명|종목|자격증\s*이름|면허\s*\/\s*자격|자격\s*\/\s*면허/i, 'name'], [/취득|합격\s*일|발급\s*일/i, 'acquired_date'],
      [/기관|발행|시행처/i, 'issuer'], [/번호/i, 'cert_no'], [/등급/i, 'grade']],
    career: [[/재직\s*중|현재\s*재직/i, 'is_current'], [/회사|직장|기업\s*명|근무\s*처/i, 'company'], [/입사|시작/i, 'start_date'],
      [/퇴사|종료/i, 'end_date'], [/기간/i, 'start_date'], [/업무|직무|담당/i, 'duty']],
  };
  const SAME = [
    ['비대상', '해당없음', '해당 없음', '없음', '무', '아니오', '아니요', 'n', 'no', '미대상', '비해당', '해당사항없음'],
    ['대상', '해당', '있음', '유', '예', 'y', 'yes'],
    ['군필', '복무완료', '필', '만기제대', '전역', '병역필', '역필'],
    ['미필', '예정', '복무예정', '입대예정'],
    ['면제', '병역면제'],
    ['복무중', '재복무', '복무 중'],
    ['남', '남성', '남자', 'm', 'male'],
    ['여', '여성', '여자', 'f', 'female'],
    ['졸업', '졸업완료'], ['졸업예정', '졸업 예정'], ['재학', '재학중', '재학 중'], ['중퇴', '자퇴'], ['수료'], ['휴학', '휴학중'],
    ['전문학사', '전문대졸', '초대졸'], ['학사', '대졸', '4년제'], ['석사'], ['박사'],
    ['부전공'], ['복수전공', '복수 전공'], ['이중전공', '이중 전공'],
  ];
  const NONE_OPTS = /^(선택|선택하세요|만점 기준|-+)$/;
  const norm = s => String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase();
  const first = (rules, text) => { for (const [re, v] of rules) if (re.test(text)) return v; return null; };
  const labelText = f => ['label', 'placeholder', 'title'].map(k => f[k] || '').join(' ');
  const realOpts = opts => (opts || []).filter(o => o && !NONE_OPTS.test(o));

  function groupOf(f) {
    const sec = f.section || '', lt = labelText(f);
    if (NOISE.test(`${sec} ${lt} ${(f.options || []).join(' ').slice(0, 80)}`)) return 'other';
    let g = first(SECTION_RULES, sec);
    if (g === null && OTHER_LABEL.test(lt)) return 'other';
    if (g === null && PERSONAL_LABEL.test(lt)) g = 'personal';
    if (['language', 'license', 'career'].includes(g)) { const m = sec.match(/(\d+)/); g = `${g}[${m && +m[1] > 0 ? +m[1] - 1 : 0}]`; }
    return g;
  }

  function keyOf(f, group) {
    const text = labelText(f), opts = realOpts(f.options);
    if (NOT_PROFILE.test(text)) return 'none';
    if (group === 'personal') {
      if (opts.length && opts.every(o => o.includes('.') || o === '직접입력') && /이메일|e-?mail/i.test(text)) return 'personal.email_domain';
      const k = first(PERSONAL_KEYS, text); return k ? `personal.${k}` : null;
    }
    if (group === 'education') return /최종\s*학력|학위/.test(text) ? 'education.highest_level' : null;
    if (group && group.startsWith('education.')) {
      if (opts.length && opts.every(o => /^[\d.]+$/.test(o))) return `${group}.gpa_max`;
      let k = first(EDU_KEYS, text);
      if (k === 'start_ym' && f.nth === 2 && !/시작|입학/.test(text)) k = 'end_ym';
      if (k === null && opts.some(o => /졸업|재학|중퇴/.test(o))) k = 'graduation_status';
      return k ? `${group}.${k}` : null;
    }
    const base = (group || '').split('[')[0];
    if (LIST_KEYS[base]) {
      if (base === 'language' && f.type === 'select' && /등급/.test(text) && !/점수\s*를|점수\s*입력/.test(text)) return `${group}.grade`;
      let k = first(LIST_KEYS[base], text);
      if (k === 'start_date' && f.nth === 2 && !/입사|시작/.test(text)) k = 'end_date';
      return k ? `${group}.${k}` : null;
    }
    return null;
  }

  function optionFor(value, options) {
    const opts = realOpts(options);
    if (!opts.length || value == null || value === '') return null;
    const v = norm(value);
    const exact = opts.find(o => norm(o) === v); if (exact) return exact;
    for (const grp of SAME) {
      const s = new Set(grp.map(norm));
      if (s.has(v)) { const hit = opts.find(o => s.has(norm(o))); if (hit) return hit; }
    }
    const contains = opts.filter(o => norm(o) && (v.includes(norm(o)) || norm(o).includes(v)));
    if (contains.length === 1) return contains[0];
    if (opts.includes('직접입력')) return '직접입력';
    return null;
  }

  function decide(f, pf) {
    const out = { group: groupOf(f), key: null, option: null, value: null };
    const g = out.group;
    if (g === null) return out;
    if (g === 'other') {
      out.key = 'none';
      if (/직무\s*선택|지원\s*(분야|직무|부문)|모집\s*(분야|부문)|희망\s*직무/.test(labelText(f)) && f.options) {
        const real = realOpts(f.options), want = pf['application.desired_job'];
        const pick = want ? optionFor(want, real) : (real.length === 1 ? real[0] : null);
        if (pick) Object.assign(out, { key: 'application.desired_job', option: pick, value: want || pick });
      }
      return out;
    }
    const k = keyOf(f, g);
    if (k === null || k === 'none') { out.key = k; return out; }
    if (!(k in pf)) {
      // 자격 등급이 비면 자격증 이름 끝(…1급, …2종, …기사)과 같은 보기
      const name = k.endsWith('.grade') ? pf[k.slice(0, k.lastIndexOf('.')) + '.name'] : null;
      if (name && f.options) {
        const hit = realOpts(f.options).filter(o => norm(name).endsWith(norm(o)));
        if (hit.length) { const o = hit.reduce((a, b) => (b.length > a.length ? b : a)); return Object.assign(out, { key: k, option: o, value: o }); }
      }
      out.key = 'none'; return out;
    }
    out.key = k; out.value = pf[k];
    if (f.options && f.options.length) out.option = optionFor(pf[k], f.options);
    return out;
  }

  function flat(p, prefix = '', out = {}) {
    if (Array.isArray(p)) p.forEach((v, i) => flat(v, `${prefix}[${i}]`, out));
    else if (p && typeof p === 'object') { for (const [k, v] of Object.entries(p)) if (!['version', 'updated_at', 'address_daum'].includes(k)) flat(v, prefix ? `${prefix}.${k}` : k, out); }
    else if (p !== null && p !== undefined && p !== '') out[prefix] = typeof p === 'string' ? p : JSON.stringify(p);
    return out;
  }

  // 칸 모양에 맞춘 형식 (value_rules.md 4). 모르는 모양이면 프로필 값 그대로
  const DATE_KEY = /(_ym|_date|birthdate)$/;
  function format(f, key, value, el) {
    let v = String(value);
    const ph = `${f.placeholder || ''} ${(el && el.title) || ''}`;
    if (DATE_KEY.test(key || '')) {
      const [y, m, d] = (v.match(/\d+/g) || []).map((x, i) => (i ? x.padStart(2, '0') : x));
      if (!y || !m) return v;
      const t = el && el.type;
      if (t === 'date') return `${y}-${m}-${d || '01'}`;
      if (t === 'month') return `${y}-${m}`;
      const pat = ph.match(/y{4}\s*([.\-/년]?)\s*m{2}\s*(?:([.\-/월]?)\s*d{2})?/i);
      if (pat) return `${y}${pat[1]}${m}` + (/d{2}/i.test(pat[0]) ? `${pat[2] || ''}${d || '01'}` : '');
      const max = el && el.maxLength > 0 ? el.maxLength : 0;
      if (max === 6) return `${y}${m}`;
      if (max === 8) return `${y}${m}${d || '01'}`;
      if (max === 7) return `${y}.${m}`;
      return v;
    }
    if (/(\.|^)phone$/.test(key || '') && (/숫자만|-\s*(없이|제외|빼고)|하이픈\s*(없이|제외)/.test(ph) || (el && el.maxLength > 0 && el.maxLength <= 11))) return v.replace(/\D/g, '');
    return v;
  }

  window.JAFValue = { decide, flat, format, optionFor, groupOf, keyOf };
  return 'value_policy loaded';
})()
