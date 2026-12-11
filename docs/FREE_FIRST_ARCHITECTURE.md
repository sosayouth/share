# 후속 변경 (V0.1.7)
Cloudflare Workers도 우선 운영 경로에서 제외하고 GitHub Pages + WebRTC P2P 수동 연결문 교환으로 첫 현장시험을 준비한다. Supabase Free 신호 서버 후보는 별도 프로젝트 확보 및 무료 조건 확인 후 도입한다. 기존 프로젝트 수정 없음. 아래 Workers 계획은 이전 검토 기록이며 적용 지시가 아니다.

# SHARE — 무료 우선 설계 결정 (2026-12-11)
## 결정
Cloudflare Realtime SFU/TURN의 결제수단 등록 및 사용량 초과 과금 가능성 때문에 해당 서비스 활성화 중단. 자동 과금형 제품, 결제수단 등록, 유료 전환을 기본 경로에서 제외한다. 계정별 실제 무료 상태 확인과 기관 승인 전 외부 배포 금지. 무료 정책은 변경 가능하며 한도 도달 시 서비스 중단을 허용한다.
## 우선 아키텍처
GitHub Pages(HTTPS UI) + Cloudflare Workers Free / SQLite Durable Objects Free(권한·방·WebRTC 신호만 전달) + 브라우저 WebRTC P2P(영상 직접 전송). Workers Free 가입 상태 및 결제 요구 여부 확인. 기존 제어 모듈과 발표자·수신자 UI 재사용. 신호는 인증된 방의 상대에게만 전달; 크기·빈도·TTL 제한, 영상 및 음성 데이터의 서버 업로드 금지, 로그에 SDP/ICE 정보 저장 금지. STUN은 이용조건을 검토하여 승인된 무료 서버를 사용; TURN은 기본 미설정. 기관 네트워크 정책에 따르며 무단 우회 금지.
## 제한과 보완
P2P는 AP isolation, NAT, UDP 차단 등에서 실패할 수 있다. 접속 성공을 보장하지 않는다. 발표자 업로드는 수신자 수에 비례: 1Mbps × 20명 = 20Mbps(프로토콜 오버헤드 제외). 최초 1:1, 3명, 5명 순으로 실측 후 확대. 20명/4h와 50명/8h는 검증되지 않은 장기 목표로 유지.
중계 필요 시 LiveKit Cloud Build를 별도 선택형 시험 후보로 검토. 공식 무료 한도: 5000 participant-minutes, downstream 50GB, 동시 100명. Build는 한도 초과 시 신규 요청 실패(공식 문서). 20명 수신+발표자 1명은 5000/(21×60)≈3.97h/월; 1Mbps/수신자에 20% 여유를 반영한 50GB 한도는 50/(20×0.45×1.2)≈4.63h/월. 따라서 월 40h 전체 중계용으로 부적합. 무료 계정 상태 확인 전 연동하지 않음. 자동 유료 전환 금지. 장시간 중계가 필요하면 기관 승인된 기존 장비의 오픈소스 SFU/TURN을 검토(전력·통신·관리 비용 별도).
## 실행 우선순위
1. Workers Free 활성화 확인 및 P2P 전용 신호 서버 개발. 별도 Realtime 가입 불필요.
2. 1:1 서로 다른 PC 실제 송수신, 센터 유선↔공공 Wi-Fi, 승인된 외부망 실증. 실패 시 후보 유형·연결 상태 진단.
3. 3→5→10→20명 시험. 접속 링크/QR, 교육 특화 화면, 상태 확인.
4. 직접 연결 실패 시 LiveKit Build 별도 시험 또는 기관 승인 자체 중계 검토. 무료 한도 초과 시 종료/접속 거절.
## 기존 코드
V0.1.6 보존. worker/wrangler.jsonc disabled 유지. SFU/TURN 어댑터는 연구용 보존, 배포 경로에서 호출하지 않는다. 이 결정은 설계 변경이며 실제 신호 서버/외부 연결을 구현·배포한 것이 아니다.
## 근거
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://developers.cloudflare.com/workers/platform/limits/
- https://docs.livekit.io/deploy/admin/quotas-and-limits/
- https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Protocols
