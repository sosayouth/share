# V0.2.2 — 전용 DB 연결 및 안전한 진단 단계
기존 SHARE 전용 역할 사용. 공용 service_role/secret API key 및 관리자 DB URL 미사용. 현재 NOLOGIN, 실제 자격증명 미등록.
- 이전 V0.2.1 GitHub Actions SUCCESS 확인. Cron 첫 성공 2026-12-11 14:25 KST 확인.
- 기존 public/private/auth/storage/vault 업무 테이블 접근 없음. cron/extensions 일부 PUBLIC SELECT ACL은 있으나 schema USAGE 없음. 기존 공통 권한 미변경.
- scoped-db.js: 서울 리전 transaction pooler, 전용 프로젝트/역할 URL 검증, 실제 current_user/session_user 및 권한 검사, 파라미터 바인딩. 모의시험 7건.
- index.ts: diagnostic 모드만 지원, 기본 disabled, JWT gateway 유지, 진단 키/Origin/빈 POST 검사. DB 역할만 확인, 실제 공유방 API 없음. npm:postgres@3.4.7 고정, max 1, prepare:false, TLS 인증서 검증. 인증서 검증 실패 시 차단. 실제 연결 미검증.
## 최초 관리자 설정 (미실시)
현재 연결 도구는 비밀 환경변수 등록을 지원하지 않는다. 관리자 승인 로컬 터미널 psql에서 DB 관리자 인증 후 \password share_signal_executor 명령으로 32자 이상 무작위 비밀번호 설정. 채팅/GitHub/SQL Editor 평문에 남기지 않는다. 이후 SHARE 역할만 변경:
ALTER ROLE share_signal_executor LOGIN CONNECTION LIMIT 2;
ALTER ROLE share_signal_executor SET statement_timeout = '5s';
ALTER ROLE share_signal_executor SET lock_timeout = '2s';
대시보드 Connect → Transaction pooler의 실제 호스트 확인. 사용자명 share_signal_executor.<project-ref>, DB postgres, 포트 6543, 비밀번호 URL 인코딩, 추가 query parameter 없음. Edge Functions → Secrets에 SHARE_DB_URL과 별도 무작위 32자 이상 SHARE_PROBE_KEY 등록. 마지막으로 SHARE_MODE=diagnostic 설정. 기존 프로젝트 키/설정 수정 금지. 실제 키를 채팅에 제공하지 않는다.
진단은 JWT gateway 인증을 충족하는 승인된 요청에서 Origin https://sosayouth.github.io, x-share-probe-key 헤더, 빈 POST로 호출. 영상/방 생성 없음. UI 비활성.
중단: SHARE_MODE=disabled, SHARE 역할 NOLOGIN, 해당 신규 secret 제거 및 기존 신규 연결 종료. 기존 업무 기능 미변경. 실제 무료 사용량/청구 확인 및 두 PC 시험 필요.
공식 문서: https://supabase.com/docs/guides/functions/secrets ; https://supabase.com/docs/guides/database/connecting-to-postgres
