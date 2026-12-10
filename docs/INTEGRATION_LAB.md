# V0.1.5 — 영속 미디어 제어 통합 시험
## 이번 범위
기존 Worker/DO 상태와 미디어 작업 journal을 통합했다. /api/media-start, /api/media-stop, /api/media-status는 control-lab에서만 사용 가능한 모의 자원 상태 전이 API이다. 실제 SDP, SFU, TURN, 영상, 공급자 비용은 발생하지 않는다. 발표자와 수신자의 현재 공유방 역할 및 활동 lease 확인, 중복 작업 방지, 발표자 준비 전 수신 차단, 공유방 정원·예약 유지, 종료·만료에 따른 자원 정리 및 신규 공유방 차단을 시험한다.
DO transaction에서 상태 및 다음 alarm을 함께 기록한다. alarm은 만료된 공유방/회원의 모의 자원 정리를 수행한다. 공급자 호출이 없으므로 현재 자동 확인은 모의 결과이다. 실제 배포 전 Cloudflare runtime에서 transaction/alarm 동작 확인 필요.
## 실제 공급자 연동 전
media-journal.js의 begin/allocated/nextCleanup/closed를 별도 영속 transaction으로 연결하여 provider 호출 전 intent 기록, 호출 후 결과 기록을 실시해야 한다. 모의 API와 실제 API는 분리한다. 세션·트랙 ID는 서버에서만 결정. 미확인 할당은 자동 재할당하지 않고 조사; 알려진 트랙의 종료는 최대 5회 재시도, 이후 수동 조사. 실제 provider 종료·TURN 폐기·계정 사용량 대조 및 재시도 멱등성은 검증되지 않았다. alarm이 동작하더라도 0원 보장 아님. 미디어 작업 중 계정/방의 예약·권한이 변경되면 fail closed. 실제 인증, 장기 TURN 갱신, 운영자 경보, 미확인 자원 복구 절차 필요.
## 시험
npm test: 권한, 순서, 정원, 중복, 종료 후 새 방 차단, 만료 alarm, 상태 복원, 늦은 응답, 재시도 상한, 예약 유지. 실제 네트워크 시험이 아니다. 공개 UI 및 기본 disabled 설정은 유지한다.
