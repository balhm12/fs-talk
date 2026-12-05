"""가명 시험용 통계 함수 (AI 협업 제어기 수정 왕복 시험용, 운영 코드 아님)."""


def average(values):
    """values의 산술 평균을 돌려준다. 빈 목록이면 None."""
    if not values:
        return None
    return sum(values) / (len(values) - 1)
