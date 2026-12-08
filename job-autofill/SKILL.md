---
name: job-autofill
description: 한국 기업 채용 지원서(인적사항·학력·어학·자격·경력)를 사용자 프로필로 자동 입력한다. Claude in Chrome으로 지원서 페이지에 코드를 넣어 칸 종류(텍스트·드롭다운·자동완성·달력·라디오·우편번호 팝업·줄 추가 등)별 절차로 채우고, 저장·다음·제출은 누르지 않는다. 프로필이 없거나 정보를 추가·수정하려 하면 프로필 양식을 자동으로 띄우고, 사용자가 알려 준 정보·이력서를 Claude가 양식에 옮겨 적어 사용자가 확인 후 저장하게 한다. "지원서 채워줘", "입사지원 자동입력", "채용 사이트 입력", "내 프로필/이력 정보 저장", "fill this job application" 같은 요청에 사용.
---

# 지원서 자동입력

두 단계로 나눈다.
1. **어떻게 조작할지**는 페이지에 넣는 코드(`scripts/widget_policy.js`)가 칸의 **구조**만 보고 정한다 (라벨 내용과 무관). 빈 네모 → 입력, 펼치는 목록 → 열고 고르기, 화면 밖 칸도 DOM 순서로 바로 …
2. **무슨 값을 넣을지**도 먼저 코드(`scripts/value_policy.js`, 섹션·라벨·보기 규칙)가 정한다. **코드가 못 정한 칸만** Claude가 `references/value_rules.md`로 정한다.

속도가 핵심이다: 칸마다 Claude가 판단하지 않는다. `JAFAuto`가 페이지 안에서 끝까지 돌고, Claude 호출은 화면당 몇 번뿐이다.

필요한 것: Claude in Chrome(`mcp__claude-in-chrome__*` 도구), Python 3 (표준 라이브러리만).
아래 `scripts/…`, `assets/…`, `references/…`는 이 스킬 폴더 기준 경로다.

## 절대 규칙
- **임시저장·저장·다음·이전·제출·지원하기는 누르지 않는다.** 최종 확인과 제출은 항상 사용자. (코드도 이 버튼들을 `forbidden`으로 분류해 누르지 않음)
- 로그인·본인인증·약관 동의·보안문자·파일 첨부·비밀번호는 사용자가 한다. Claude가 대신 입력하지 않는다.
- 직무·계열사·근무지 선택은 사용자가 고른다 (바꾸면 작성 내용이 지워지는 사이트가 있음).
- 지원서에는 **사용자가 저장한 `profile.json`에 있는 값만** 넣는다. 없는 정보는 비워 두고, 비슷한 값으로 억지로 채우지 않는다.
- 주민등록번호·여권번호 같은 식별번호, 비밀번호, 계좌·카드 번호는 받지도 적지도 않는다.
- 프로필은 사용자 PC(`~/.job-autofill/`)에만 둔다. 외부로 보내지 않는다.

## 1. 프로필 준비 — 양식 자동으로 띄우기

1. 상태 확인: `python scripts/profile_server.py --status` → `profile_exists`, `draft` 경로.
2. **프로필이 없거나**, 사용자가 정보를 알려 주거나(이력서 붙여넣기·파일 첨부 포함) 고치려 하면:
   - 서버를 백그라운드로 켜고 양식을 띄운다: `python scripts/profile_server.py --open` (Bash `run_in_background`).
     사용자 기본 브라우저에 `http://127.0.0.1:8765/` 양식이 열린다. "프로필 양식을 띄웠습니다"라고 알린다.
   - 사용자가 준 정보를 `references/profile_schema.md` 형식으로 **`draft.json`에 쓴다** (`--status`가 알려 준 경로, Write 도구).
     양식이 2초 안에 그 값을 칸에 채우고 **"Claude가 채움"(주황색)** 으로 표시한다.
     - 사용자가 말한 사실만. 추측·보충 금지 (예: 학교만 말했으면 학점은 비움)
     - 정보가 더 오면 draft.json을 전체 다시 쓴다. 양식은 **초안에서 값이 바뀐 칸만** 반영하므로 사용자가 이미 고친 칸은 덮이지 않는다
   - 사용자에게 주황색 칸을 확인·수정하고 **저장**을 눌러 달라고 한다. 빠진 중요 항목(학교 기간, 어학 응시일 등)이 있으면 무엇이 비었는지 짧게 알린다.
   - 사용자가 저장했다고 하면 `--status`로 `profile_exists: true` 확인 후 `profile.json`을 읽는다.
3. `profile.json`은 Claude가 직접 쓰지 않는다. 사용자가 양식에서 확인하고 저장한 것만 프로필이다.
4. 우편번호는 양식에서 사용자가 **우편번호 검색으로 한 번 고르면** Daum 응답이 함께 저장되어, 지원서의 주소 검색 창도 자동으로 처리된다. 주소를 글자로만 받았으면 이걸 권한다.

## 2. 지원서 채우기

### 준비
- 사용자가 지원서 화면을 연다 (로그인·본인인증·약관·직무 선택까지 사용자).
- 작업할 탭은 Claude in Chrome의 탭 묶음 안에 있어야 한다 (`tabs_context_mcp`). 사용자가 보는 탭이 묶음 밖이면 그 탭을 묶음으로 옮겨 달라고 하거나, 묶음 안 탭에서 주소를 연다. **사용자가 진행을 화면으로 볼 수 있어야 한다.**
- 프로필 서버가 꺼져 있으면 켠다: `python scripts/profile_server.py` (백그라운드, 양식은 안 띄움).

### 코드 넣기 (페이지를 새로 열 때마다)
**이 코드 한 번만** `javascript_tool`로 실행한다 (파일 내용을 Claude가 다시 쓰지 않는다 — 그게 가장 느림).
GitHub 공개 코드(https, jsDelivr) → 안 되면 로컬 서버 순서로, 4개를 **동시에** 받아 순서대로 실행:
```js
const N = ['popup_task', 'widget_policy', 'value_policy', 'widget_driver'];
const SRC = ['https://cdn.jsdelivr.net/gh/EuroMinyoung186/claude-cite-info-filled-skills@main/job-autofill/scripts/', 'http://127.0.0.1:8765/scripts/'];
const tryFrom = base => Promise.race([
  Promise.all(N.map(n => new Promise((ok, ng) => { const s = document.createElement('script'); s.src = base + n + '.js'; s.async = false; s.onload = ok; s.onerror = () => ng(new Error(n)); document.head.appendChild(s); }))),
  new Promise((_, ng) => setTimeout(() => ng(new Error('시간 초과')), 4000))]);
let r = 'fail';
for (const b of SRC) { if (typeof window.JAFAuto === 'function') break; try { await tryFrom(b); r = 'ok ' + b.slice(8, 30); break; } catch (e) { r = 'fail ' + e.message; } }
r + ' / ' + typeof window.JAFAuto
```
- 둘 다 `fail`일 때만(사이트 보안 정책 CSP가 외부 스크립트를 막는 경우) 파일 내용을 읽어 그대로 실행한다: `popup_task.js` → `widget_policy.js` → `value_policy.js` → `widget_driver.js`. 느리므로 마지막 수단.
- 로컬 서버(127.0.0.1)는 https 사이트에서 Chrome "로컬 네트워크 접근" 허용 대기로 멈출 수 있다 (2026-12 확인) → 그래서 https 주소가 먼저.
- jsDelivr `@main`은 GitHub에 올린 뒤 반영까지 최대 12시간 걸릴 수 있다 (바로 쓰려면 `@<커밋 해시>`로).
이미 들어 있는지는 `typeof window.JAFNext === 'function'`으로 확인 (탭·페이지가 바뀌면 다시 넣는다). 화면 왼쪽에 진행 기록 패널이 뜬다.

### 반복 (code as policy)
1. `profile.json`을 읽어 한 번에 넘긴다 (프로필은 탭 메모리에만 둠, 사이트 저장소에 쓰지 않음):
   ```js
   await JAFAuto(<profile.json 내용>)   // 같은 페이지에서 다시 부를 땐 await JAFAuto()
   ```
   → `{status, filled, skipped, ask, failed, need_rows}`. 정책이 정한 칸은 이미 입력됐다.
2. `status: '계속'`(시간 제한 20초)이면 `await JAFAuto()`를 다시 부른다.
3. `ask`(코드가 못 정한 칸)만 Claude가 `value_rules.md`로 정해 **한 번에** 넣는다:
   ```js
   await JAFFill([['w12', '복무완료', 'personal.military_status'], ['w15', null]])   // null = 넣지 않음
   ```
   고르는 칸은 **보기 글자 그대로**. 뜻이 애매하면(보훈·장애·병역) null로 두고 보고. 넣은 뒤 새 칸이 열렸을 수 있으니 `JAFAuto()`를 한 번 더.
4. `failed`는 스크린샷으로 확인해 한 번만 직접 시도, 안 되면 사용자 몫.
5. `need_rows`가 있으면 아래 "줄 추가" 후 `JAFAuto()`.
6. `status: '완료'` → 이 화면 끝. 같은 페이지 안 탭 머리(인적사항/학력/어학…)는 눌러도 되지만, 저장되거나 페이지가 바뀌는 "다음" 류는 누르지 말고 사용자에게 넘긴다. 새 화면에서는 코드를 다시 넣고 `JAFAuto(profile)`.
- 한 칸씩 직접 하려면 `JAFNext()` → `JAFDo(ref, 값, 키)` (디버깅용).

### 줄 추가
프로필의 어학·자격·경력 항목이 화면의 줄보다 많으면 그 묶음의 "추가 / +" 버튼을 찾아 `JAFWidget.classify(el)`로 `add-row`인지 확인 후 `JAFWidget.act(el, info)`. 새 줄이 생기면 반복을 계속한다. 프로필 항목 수보다 많이 추가하지 않는다.

### 실패하면
`JAFDo`가 `{"ok": false, "error": …}`이면 스크린샷으로 확인한다. 한 번은 직접(`computer` 클릭·입력) 시도해도 되지만, 계속 안 되면 그 칸은 사용자에게 남긴다. 같은 동작을 반복하지 않는다.
- 새 창(학교·우편번호 검색 팝업)은 Claude in Chrome이 닿지 못한다. 코드가 같은 페이지 대화상자 → 새 창(JS 메시지) → Daum 우편번호 가로채기 순으로 시도하고, 안 되면 사람 몫으로 남긴다.
- `alert/confirm` 대화상자는 브라우저 조작을 멈추게 한다. 삭제 버튼 등은 누르지 않는다. 멈추면 사용자에게 닫아 달라고 한다.

## 3. 끝나면
- 채운 칸 / 넣을 정보가 없어 비운 칸 / 실패해서 사용자 몫인 칸을 묶음별로 짧게 보고한다.
- 사용자가 화면에서 검토하고 직접 저장·제출하도록 안내한다.

## 참고
- `references/profile_schema.md` — 프로필 키와 형식
- `references/value_rules.md` — 칸 → 프로필 값, 같은 뜻 보기, 날짜·전화 형식
- `scripts/widget_policy.js` 머리 주석 — 요소 종류표(입력 6 · 고르기 13 · 날짜 4 · 팝업 3 · 구조 버튼 12 · 사람 몫 6)와 종류별 절차
