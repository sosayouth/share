# SHARE 기본설계 및 다음 구현 계약
목적: 대면 교육·업무 지원. Zoom 대체 아님.
## 목표
표준 수신 20명, 4시간, 월 40시간; 최대 50명/8시간은 후속 확장 시험 별도. 문서 가독성 1080p 목표, 표준 15fps, 지연 1초 목표. 추가 지출 0원 목표; 5년 유지관리 가능한 구조. 무료 정책 영구 보장 없음. 외부 중계는 기관 보안 승인 전 사용 금지.
## 구조
GitHub Pages 정적 프론트엔드. V0.1은 빌드 의존성을 제거한 ES module, 후속 TypeScript/Vite 전환 검토. 현재 미디어 어댑터는 src/loopback.js만 존재. 정식 후보 Cloudflare Workers + Durable Objects(공유방/권한/사용량/종료), Realtime SFU + TURN. Supabase 직원 인증/통계는 필요한 경우만 추가. LiveKit 예비 후보. SFU App Secret 및 TURN 키 서버 보관. 짧은 수명의 클라이언트 토큰 사용.
## 서버 API 계약 (설계, 미구현)
- POST /rooms: 직원 인증, 원자적 사용량 예약, 방 생성 및 만료시간 설정. 초기 1방/10명/2시간.
- POST /rooms/{id}/join: 코드 검증, 무차별 대입 방지, 수신자 권한 및 인원 상한 검사.
- POST /rooms/{id}/publish: 발표자 권한 확인, SFU sessions/new 및 tracks/new(local)로 송신 SDP 교환.
- POST /rooms/{id}/subscribe: 서버가 방의 발표 세션/트랙 지정, 수신 세션 생성, tracks/new(remote)로 SFU offer 전달. 임의 SFU 트랙 지정 금지.
- PUT /rooms/{id}/negotiation: 세션 소유자 및 순서 검증, renegotiate; 불확실한 응답은 세션 교체.
- POST /rooms/{id}/heartbeat: 활동 확인 및 만료/비정상 종료 처리.
- DELETE /rooms/{id}: 발표자/관리자만 종료. SFU track close 및 세션 정리 확인, 토큰 폐기.
- GET /usage: 관리자 전용 계정 총량/예약량/청구 데이터 비교. 데이터 부족 시 신규 연결 거절.
- TURN: 인증된 멤버에 단기 자격증명 제공. TCP 443/TLS 검증 필수.
## 비용 통제
예상 GB = 수신자 × 시간 × Mbps × 0.45 × 1.2. 20명×40h×1.5Mbps=648GB. 자체 800GB 한도, 공급자 1000GB 중 200GB 예비. 500/700GB 경보, 800GB 도달 전 예약 거부 및 송출 정리. 계정 전체 SFU/TURN 사용량 합산. 청구 지연·실제 전송률 초과·종료 누락 대비 서버측 상한 강제 검증. 공급자 하드캡 없이는 추가 과금 가능성 존재. 무료 정책 또는 계정 조건 불확실 시 외부 시험 금지. Workers/DO/Supabase 요금 별도 확인. 현재 계산기는 강제 제한 기능이 아님.
## 공개 리소스
공식 API 및 WebRTC 표준 참조. 외부 저장소 코드 직접 복제 없음. 향후 라이선스 및 NOTICE 검토.
- https://developers.cloudflare.com/realtime/sfu/api/
- https://developers.cloudflare.com/realtime/sfu/get-started/connection-patterns/
- https://developers.cloudflare.com/realtime/sfu/platform/pricing/
- https://developers.cloudflare.com/realtime/turn/generate-credentials/
- https://github.com/cloudflare/realtime-examples
- https://github.com/webrtc/samples
