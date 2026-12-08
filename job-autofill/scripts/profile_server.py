"""
profile_server.py — 내 PC 전용(127.0.0.1) 프로필 서버. 표준 라이브러리만 사용.

  python scripts/profile_server.py --open      # 서버 켜고 기본 브라우저에 프로필 양식 띄우기
  python scripts/profile_server.py --status    # 프로필·초안 파일 위치와 있는지만 출력

  GET  /                    프로필 양식 (assets/profile_form.html)
  GET  /api/profile         저장된 프로필 (없으면 {})
  POST /api/profile         프로필 저장 (양식의 "저장" 버튼). 저장하면 초안은 지움
  GET  /api/draft           Claude가 쓴 초안 (없으면 {}) — 양식이 2초마다 읽어 칸에 채우고 표시
  GET  /scripts/<이름>.js    페이지 주입 코드 (widget_policy / widget_driver / popup_task)

데이터 위치: 환경변수 JOB_AUTOFILL_HOME, 없으면 ~/.job-autofill/
  profile.json  사용자가 확인하고 저장한 프로필 (자동입력에 쓰는 것은 이것뿐)
  draft.json    Claude가 대화·이력서에서 옮겨 적은 초안 (사용자가 양식에서 확인 후 저장해야 프로필이 됨)
"""
import argparse
import json
import os
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
HOME = Path(os.environ.get("JOB_AUTOFILL_HOME") or Path.home() / ".job-autofill")
PROFILE, DRAFT = HOME / "profile.json", HOME / "draft.json"
FORM = SKILL / "assets" / "profile_form.html"
SCRIPTS = {p.name: p for p in (SKILL / "scripts").glob("*.js")}


def read_json(p: Path):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


class H(BaseHTTPRequestHandler):
    def _send(self, code, body: bytes, ctype: str, extra=None):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _json(self, obj, code=200):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")

    def do_OPTIONS(self):   # 지원서 페이지가 주입 코드를 불러올 때 (Chrome 로컬 네트워크 접근 사전 확인)
        self._send(204, b"", "text/plain", {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Private-Network": "true",
                                            "Access-Control-Allow-Methods": "GET"})

    def do_GET(self):
        path = self.path.split("?")[0]
        if path in ("/", "/index.html"):
            return self._send(200, FORM.read_bytes(), "text/html; charset=utf-8")
        if path == "/api/profile":
            return self._json(read_json(PROFILE))
        if path == "/api/draft":
            return self._json(read_json(DRAFT))
        if path.startswith("/scripts/") and path[9:] in SCRIPTS:
            return self._send(200, SCRIPTS[path[9:]].read_bytes(), "text/javascript; charset=utf-8",
                              {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Private-Network": "true"})
        self._json({"error": "not found"}, 404)

    def do_POST(self):
        if self.path.split("?")[0] != "/api/profile":
            return self._json({"error": "not found"}, 404)
        if self.headers.get("Origin") not in (None, f"http://127.0.0.1:{self.server.server_port}", f"http://localhost:{self.server.server_port}"):
            return self._json({"error": "다른 사이트에서는 저장할 수 없음"}, 403)   # 지원서 페이지 등 외부 출처가 프로필을 덮어쓰지 못하게
        try:
            data = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("utf-8"))
            assert isinstance(data, dict)
        except (ValueError, AssertionError):
            return self._json({"error": "JSON 객체가 아님"}, 400)
        HOME.mkdir(parents=True, exist_ok=True)
        PROFILE.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        DRAFT.unlink(missing_ok=True)
        self._json({"ok": True, "path": str(PROFILE)})

    def log_message(self, *a):
        pass


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--open", action="store_true", help="기본 브라우저에 프로필 양식 띄우기")
    ap.add_argument("--status", action="store_true", help="파일 위치·존재 여부만 출력")
    a = ap.parse_args()
    url = f"http://127.0.0.1:{a.port}/"
    if a.status:
        print(json.dumps({"profile": str(PROFILE), "profile_exists": PROFILE.exists(), "draft": str(DRAFT),
                          "draft_exists": DRAFT.exists(), "form_url": url}, ensure_ascii=False, indent=1))
        return
    try:
        srv = ThreadingHTTPServer(("127.0.0.1", a.port), H)
    except OSError:   # 이미 켜져 있음
        print(f"이미 실행 중으로 보임 → {url}", flush=True)
        if a.open:
            webbrowser.open(url)
        return
    print(f"프로필 양식: {url}  (프로필 {PROFILE})", flush=True)
    if a.open:
        webbrowser.open(url)
    srv.serve_forever()


if __name__ == "__main__":
    main()
