# claude-cite-info-filled-skills

## job-autofill — 채용 지원서 자동입력 Claude 스킬

한국 기업 채용 지원서의 **인적사항·학력·어학·자격·경력** 칸을 내 프로필로 채워 주는 Claude 스킬입니다.
Claude가 Claude in Chrome으로 지원서 화면을 직접 채우고, **저장·다음·제출은 누르지 않습니다.** 최종 확인과 제출은 직접 하세요.

### 이렇게 동작합니다

1. **프로필 만들기**: 처음 쓰면 내 PC에 프로필 양식이 자동으로 열립니다.
   이력서를 붙여 넣거나 정보를 말해 주면 Claude가 양식에 옮겨 적고(주황색 표시), 내가 확인한 뒤 **저장**합니다.
   프로필은 내 PC(`~/.job-autofill/profile.json`)에만 저장되고, 저장하기 전에는 아무 데도 쓰이지 않습니다.
2. **지원서 채우기**: 지원서 화면을 열고 "이 지원서 채워줘"라고 하면, 화면 위에서부터 빈 칸을 찾아 채웁니다.
   - 칸을 **어떻게 조작할지**는 칸의 생김새(구조)로 정합니다. 텍스트, 드롭다운, 검색해서 고르는 칸(자동완성), 달력, 라디오, 우편번호 팝업, 항목 추가(+) 등 40여 종을 구분하고, 화면 밖 칸도 HTML(DOM) 순서로 바로 찾아 그 칸만 화면으로 가져옵니다.
   - **무슨 값을 넣을지**는 Claude가 프로필에서 정합니다. 사이트마다 다른 표현도 맞춥니다 (군필 ↔ 복무완료, 비대상 ↔ 해당없음, 날짜·전화번호 형식 등).
   - 화면 왼쪽에 진행 기록이 뜹니다.

### 직접 하셔야 하는 것

- 로그인, 본인인증, 약관 동의, 보안문자
- 직무·계열사 선택 (사이트에 따라 바꾸면 작성 내용이 지워짐)
- 자기소개서, 파일 첨부
- 마지막 검토와 **저장·제출**

주민등록번호 같은 식별번호, 비밀번호, 계좌 정보는 받지 않습니다.

### 설치

필요한 것:
- [Claude Code](https://claude.com/claude-code) 또는 스킬을 쓸 수 있는 Claude 앱
- [Claude in Chrome](https://claude.com/chrome) 확장 (지원서 화면 조작용)
- Python 3 (설치만 되어 있으면 됨, 추가 패키지 없음)

이 저장소를 받아서 `job-autofill` 폴더를 스킬 폴더에 복사합니다.

```bash
git clone https://github.com/EuroMinyoung186/claude-cite-info-filled-skills.git
cp -r claude-cite-info-filled-skills/job-autofill ~/.claude/skills/
```

Windows는 `C:\Users\<사용자>\.claude\skills\` 아래에 복사하면 됩니다.

### 사용 예

- "내 프로필 만들어 줘" + 이력서 붙여넣기 → 양식이 열리고 Claude가 채움 → 확인 후 저장
- "토익 점수 바뀌었어, 950점이야" → 양식에서 그 칸만 바뀜 → 확인 후 저장
- (지원서 화면을 연 뒤) "이 지원서 채워줘" → 채운 칸 / 정보가 없어 비운 칸 / 직접 하셔야 하는 칸을 정리해 알려 줌

### 폴더 구성

`job-autofill/` 안:

| 파일 | 내용 |
|---|---|
| `SKILL.md` | Claude가 따르는 절차와 규칙 |
| `scripts/widget_policy.js` | 칸 종류 판별 + 종류별 조작 절차 (지원서 페이지에 넣는 코드) |
| `scripts/value_policy.js` | 값 정하기 코드 정책 (섹션·라벨·보기 규칙) — 못 정한 칸만 Claude |
| `scripts/widget_driver.js` | `JAFAuto`(페이지 안에서 끝까지 자동) / `JAFFill`(Claude 답 한 번에), 화면 왼쪽 진행 기록 |
| `scripts/popup_task.js` | 새 창(학교·주소 검색 팝업) 안에서 검색하고 결과 고르기 |
| `scripts/profile_server.py` | 내 PC 전용(127.0.0.1) 프로필 양식 서버 |
| `assets/profile_form.html` | 프로필 양식 |
| `references/` | 프로필 형식, 칸 → 값 규칙 |

### 알려진 한계

- Claude in Chrome은 사이트가 새 창으로 띄운 팝업(학교 검색 등)에 직접 닿지 못합니다. 같은 페이지 대화상자와 다음(카카오) 우편번호는 자동으로 처리하고, 그 밖의 새 창은 직접 골라야 할 수 있습니다.
- 사이트마다 만듦새가 달라 일부 칸은 실패할 수 있습니다. 실패한 칸은 끝에 따로 알려 드립니다.
- 반드시 제출 전에 모든 칸을 직접 확인하세요.
