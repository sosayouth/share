# V0.1.3 — Cloudflare 제어 서버 시험판
현재 GitHub 소스만 등록. 실제 Cloudflare 배포/계정 연동 및 외부 영상 전송 없음.
## 구조
worker/index.js: Worker HTTP 경계, Origin 검사, 제한된 JSON 입력, 시험용 키 확인, 해시된 토큰 전달.
worker/control.js: 독립 상태 전이, 공유방 1개, 정원 10명, 최대 120분, 90초 활동 lease, 전송량 모의 예약. UTC 월말 넘는 방은 양쪽 월에 전체 예약. 예약은 종료 후에도 반환하지 않음. 800GB 자체 한도는 모의 계산이며 실제 과금 상한 아님.
ShareControl: SQLite-backed Durable Object의 KV storage transaction으로 상태 저장 및 직렬화. 단일 이름의 객체에서 계정 시험용 공유방/예약량 관리. 만료 및 정리는 후속 요청 시 시행(현재 영상 리소스 없음). 미디어 도입 전 alarm 및 공급자 track close/확인 필수.
## 배포 안전 기본값
wrangler.jsonc: SHARE_MODE=disabled, workers_dev=false, preview_urls=false. 자동 배포 없음. 실서비스로 전환하지 말 것. 기관 승인 및 무료 계정 확인 이후에만 별도 개발 환경에서 Wrangler로 로컬 시험. 예: worker 폴더에서 npx wrangler dev (Wrangler 별도 설치/검증 필요, 호스팅 비용 발생 가능성 확인). .dev.vars는 Git 제외. 로컬 시험용 설정 SHARE_MODE=control-lab 및 LAB_HOST_SECRET(32자 이상 임의 키), ALLOWED_ORIGIN은 로컬 클라이언트의 정확한 origin으로 지정. 공유 키는 기관 직원 인증의 대체품이 아니다. 이 버전은 SFU, TURN, SDP, media API가 없으므로 영상 통신을 활성화할 수 없음.
## 시험 API
GET /health: 버전/모드/미디어 비활성 상태.
POST /api/create: secret, viewers, minutes, mbps → token, code.
POST /api/join: code → viewer token.
POST /api/status, /api/heartbeat, /api/leave, /api/close: Authorization: Bearer token. heartbeat 30초 간격 권장, lease 90초. close 발표자만. 토큰·코드 원문은 저장하지 않으며 로그 출력 금지. Origin 검사는 브라우저 CORS 제한일 뿐 인증 대체 아님.
## 검증 한계
Node 모의 storage transaction 시험은 실제 Cloudflare runtime 검증과 별개. 서버 공개 금지. 공급자 실측 usage/청구량, hard cap 가능성, 실제 종료 및 장기 장애 복구, 인증 연동, CORS와 GitHub Pages origin 경계 점검 필요. 같은 origin의 다른 프로젝트도 접근 가능할 수 있으므로 운영 시 전용 origin 또는 적절한 인증 설계 필요. 전역 요청 제한은 실습용이며 공개 DDoS 방어 수단 아님.
## 공식 문서
https://developers.cloudflare.com/durable-objects/platform/pricing/
https://developers.cloudflare.com/realtime/sfu/platform/pricing/
https://developers.cloudflare.com/realtime/sfu/api/
https://developers.cloudflare.com/realtime/turn/
