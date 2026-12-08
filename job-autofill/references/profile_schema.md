# 프로필 형식 (profile.json / draft.json)

`draft.json`(Claude가 쓰는 초안)과 `profile.json`(사용자가 저장한 프로필)은 같은 형식이다.
초안에는 **사용자가 알려 준 것만** 적는다. 모르는 칸은 키째로 빼고, 값을 지어내지 않는다.

```json
{
  "personal": {
    "name_ko": "홍길동", "gender": "남",
    "name_en_last": "HONG", "name_en_first": "GILDONG",
    "birthdate": "2000-01-01", "phone": "010-1234-5678",
    "email": "gildong@example.com",
    "zipcode": "06236", "address1": "서울 강남구 테헤란로 123", "address2": "101동 1001호",
    "military_status": "군필", "veteran": "비대상", "disability": "비대상"
  },
  "education": {
    "highest_level": "학사",
    "high_school": { "school_name": "서울고등학교", "graduation_status": "졸업", "start_ym": "2015-03", "end_ym": "2018-02" },
    "bachelor": {
      "school_name": "서울대학교", "graduation_status": "졸업예정", "start_ym": "2018-03", "end_ym": "2026-02",
      "major": "경영학과", "gpa": "3.8", "gpa_max": "4.5", "minor_type": "부전공", "minor_major": "경제학과"
    }
  },
  "language": [ { "language": "영어", "test_name": "TOEIC", "score": "900", "grade": "", "test_date": "2025-06-01", "cert_no": "" } ],
  "license":  [ { "name": "컴퓨터활용능력 1급", "grade": "1급", "no_grade": false, "acquired_date": "2024-08-30", "issuer": "대한상공회의소", "cert_no": "" } ],
  "career":   [ { "company": "(주)한빛물류", "department": "", "position": "인턴", "employment_type": "인턴",
                  "start_date": "2024-07-01", "end_date": "2024-12-31", "is_current": false, "duty": "입출고 관리" } ]
}
```

(위 값은 전부 예시용 가짜 값)

## 키

| 묶음 | 키 | 값 |
|---|---|---|
| personal | name_ko, name_en_last, name_en_first | 영문은 대문자 |
| | gender | 남 / 여 |
| | birthdate | YYYY-MM-DD |
| | phone | 010-0000-0000 |
| | email | 저장할 때 email_id, email_domain이 자동으로 생김 |
| | zipcode, address1, address2 | 우편번호·기본 주소·상세 주소. 양식에서 우편번호 검색으로 고르면 `address_daum`(Daum 응답 객체)도 저장됨 |
| | military_status | 군필 / 미필 / 복무중 / 면제 / 해당없음 |
| | veteran, disability | 비대상 / 대상 |
| education | highest_level | 고등학교 / 전문학사 / 학사 / 석사 / 박사 |
| education.{high_school, associate, bachelor, master, doctor} | school_name, graduation_status, start_ym, end_ym | 졸업 구분: 졸업 / 졸업예정 / 재학 / 휴학 / 수료 / 중퇴. 연월 YYYY-MM |
| (고등학교 제외) | major, gpa, gpa_max | 만점: 4.5 / 4.3 / 4.0 / 100 |
| education.bachelor | minor_type, minor_major | 없음 / 부전공 / 복수전공 / 이중전공 + 그 학과 |
| language[] | language, test_name, score, grade, test_date, cert_no | 점수형은 score, 등급형(OPIc 등)은 grade |
| license[] | name, grade, no_grade, acquired_date, issuer, cert_no | 등급 없는 자격증은 no_grade: true |
| career[] | company, department, position, employment_type, start_date, end_date, is_current, duty | 재직 중이면 is_current: true, end_date 없음 |

## 받지 않는 정보
주민등록번호·여권번호 같은 식별번호, 비밀번호, 계좌·카드 번호는 초안에도 프로필에도 적지 않는다. 사용자가 알려 줘도 적지 않고 이유를 말한다.

## 날짜
초안에는 `2024.08.30`, `2024-08`처럼 사람이 적은 형식 그대로 써도 된다 (양식이 칸 형식으로 바꿔 보여 줌).
지원서에 넣을 때 형식은 그 사이트 칸(placeholder·보기)에 맞춘다 → value_rules.md.
