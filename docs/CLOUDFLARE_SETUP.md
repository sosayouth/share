# 변경 안내 (2026-12-11)
Cloudflare Realtime 결제 등록 및 SFU/TURN 활성화 중단. Workers Free 제어/신호 서버만 검토한다. [무료 우선 설계 결정](FREE_FIRST_ARCHITECTURE.md) 참조. 아래는 이전 연구 기록이며 실행 지시가 아니다.

# 외부 네트워크 실증 준비 체크리스트
현재 외부 Cloudflare 계정 연결/배포 기능 없음. 기관 계정 소유자가 https://dash.cloudflare.com/ 에서 계정과 무료 운영조건을 확인해야 한다. 유료 플랜 가입·결제정보 등록·실제 중계 트래픽 생성은 하지 않는다.
- Workers Free와 SQLite Durable Objects 사용 가능 여부 및 별도 무료 한도 확인.
- Realtime SFU/TURN 무료 전송량의 계정 전체 합산 범위, 과금 주기, 초과 단가, 공급자 hard cap/차단 기능과 계정 상태 확인. 무료 한도와 무과금 보장은 구별한다.
- 기관 외부 중계 사용 승인, 비민감 시험 자료, 데이터 경로·서비스 약관 검토.
- Worker 배포는 기본 disabled 및 공개 routes 없음. Wrangler 로컬 실제 runtime 검증 후 관리자가 별도 개발환경을 설정한다. Cloudflare 비밀값은 secret 저장 기능을 사용하고 채팅이나 GitHub에 넣지 않는다.
- 다음 게이트: 실제 SFU/TURN 호출 전 journal과 provider I/O 연결, 자원 회수/비용 검증, 직원 인증, 단일 수신 5분 이내 시험 및 종료 확인.
- 공급자 계정과 이용 한도가 확인되지 않으면 외부 연결을 활성화하지 않는다.
