# AI 협업 제어기 수정 왕복 시험 (pilot-correction-2)

운영 코드가 아닌 합성 시험 폴더다. 비공개 제어기가 이 Draft PR에서
Claude 작업 → Codex 검토 → 수정 요청 → Claude 재작업 → Codex 재검토를 실제로 확인한다.
이 PR은 머지하지 않는다.

- `stats.py`: 가명 시험용 함수. 의도적으로 넣은 결함이 있다(Codex 검토 대상).

## 시험 기록
- 2026-12-05 · attempt 0 · 최초 작업 — 이 한 줄만 추가(stats.py 등 다른 파일 변경 없음, Claude Code 작성)
- 2026-12-05 · attempt 1 · 수정 1회차 — Codex 지적 1건 반영: `stats.py` `average` 가 `len(values)` 로 나누도록 수정(빈 목록은 None 그대로, Claude Code 작성)
