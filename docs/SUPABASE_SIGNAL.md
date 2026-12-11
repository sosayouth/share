# V0.2.0 적용 기록
기존 sosayouth 프로젝트 내 논리 분리 승인에 따라 전용 SHARE DB 영역을 실제 구축했다. 기존 업무 데이터 수정 없음. Edge Function은 비활성 entrypoint로 배포했다. [실제 구축 기록](SHARED_PROJECT_INSTALL.md). 아래는 이전 독립 프로젝트 개발 초안이며 별도 프로젝트 생성 지시가 아니다.

# V0.1.8 — Supabase 신호 서버 개발 초안
Cloudflare 미사용. 기존 sosayouth 프로젝트와 어랍쇼는 변경하지 않는다. 신규 SHARE 전용 프로젝트에서만 검토하며 조직 Free 상태 및 무료 프로젝트 여유 확인 전 생성/배포하지 않는다. 현재 SQL은 drafts 폴더에 있으며 실제 migration이 아니다.
## 설계
1방/수신자 1명, 참여코드 128비트 난수 일회 사용, 역할 토큰 256비트 난수. Edge Function이 토큰 SHA-256 해시 및 시험용 발표자 키를 검사한다. DB RPC는 service_role만 실행 가능하며 SECURITY INVOKER, 고정 search_path, private schema와 RLS. 행 잠금으로 정원/신호 교환 직렬화. 영상·음성 중계 없음. 직접 연결을 위한 SDP만 임시 저장.
5분 협상/15분 방 만료, 요청당 100KB 상한, 분 120/일 5000 RPC 한도. 클라이언트는 4초 이상 간격으로 협상 중만 poll하는 후속 UI를 권장한다. 한도는 앱 RPC만 통제하고 실제 Edge invocation/egress 계정 하드캡이 아니다. 타 서비스와 무료 총량 공유 가능. 방 만료 시 후속 요청에서 삭제; 무요청 만료 데이터의 자동 삭제 스케줄과 데이터 보존 검토는 배포 전 필요. 브라우저 직접 영상 종료는 별도 구현 필요.
## 파일
supabase/drafts/share_signal.sql — 검토 SQL, 신규 전용 프로젝트만.
supabase/functions/share-signal/index.ts, handler.js — Edge 초안 및 서버 전용 RPC. SHARE_ENABLED 기본 꺼짐. 공개용 키와 서버 전용 신규 secret 키 분리. SHARE_RPC_KEY 및 SHARE_HOST_SECRET은 비밀 저장소에만. 실제 배포 전에 Edge의 JWT gateway 설정 및 custom capability 인증 검증, CORS/Origin 제한 외 rate limit과 기관 승인 필요.
src/signal-client.js — 실제 HTTPS 요청 어댑터, 기본 비활성. 기존 직접 연결 UI와 미연결.
## 검증
Node 모의 RPC 시험, 독립 PostgreSQL CI의 DDL/권한/상태 시험. Supabase API gateway, Edge runtime, 실제 브라우저/네트워크 실증은 별도. 기존 DB 및 계정에 쓰기 없음.
## 다음 단계
sosayouth 조직에 SHARE 전용 신규 프로젝트를 Free 조건에서만 개설할지 확인. 신규 프로젝트에서 SQL review/advisors, 실제 RPC 권한검증 및 Edge 비활성 배포, 만료 청소, 안전한 계정 한도 확인 이후 1:1 비민감 시험. 실제 사용량과 중계비 0원은 별도 확인. 무료 조건 불가 시 기존 수동 직접 연결을 유지하고 다른 운영안 검토.
