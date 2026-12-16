# SHARE hosted activation gate (2026-12-16)

97차 필수 시험 10/10 통과. 신규 서버는 실제 배포되었으나 사용자 기능은 아직 비활성 상태이다.

## 운영 환경 확인
- sosayouth 조직: Free. 기존 practicum-invite v17, practicum-phone-login v11, practicum-observer-login v11, share-signal v18 유지.
- share-web-signal v1: JWT 게이트웨이 검증 유지, 소스 상 DEPLOYMENT_APPROVED=false.
- share_web_private.state: 초기 빈 객체, RLS 활성, anon/authenticated 접근 금지.
- share_web_executor: NOLOGIN, 제한된 권한, 정리 함수 실행 불가. 다른 스키마의 PUBLIC 권한 4건은 스키마 USAGE가 없어 접근 불가.
- share-web-expire-v1: 기존 pg_cron을 이용한 1분 주기 전용 정리. 운영 데이터와 분리.
- 실제 운영 DB에서 합성 만료 데이터의 삭제 및 트랜잭션 롤백으로 빈 상태 복구 확인.

## 운영 활성화의 필수 선행 조건
1. 기관의 외부 연결정보 처리 및 통신 승인, 실제 무료 사용량 잔여 확인.
2. 서버 전용 자격증명은 GitHub·브라우저·대화에 저장 금지. 승인 후 별도 DB 역할에 고엔트로피 비밀번호 설정 및 LOGIN 허용, Supabase Edge Function Secrets에 SHARE_WEB_DB_URL 및 SHARE_WEB_HOST_KEY를 등록한다. 현재 연결 도구에는 Secrets 설정 기능이 없다. 기존 SHARE_DB_URL/어랍쇼 비밀값을 재사용하거나 덮어쓰지 않는다.
3. Supabase JWT 게이트웨이와 브라우저의 요청 헤더 호환성 검증. 공개 API 키 자체는 사용자 JWT가 아니다. 기존 인증 설정을 완화하지 않는다. 공개 anon JWT의 실제 호환 여부는 별도 시험으로 확인하고, 불가하면 승인된 신규 함수 인증 방식 설계를 먼저 검토한다.
4. DEPLOYMENT_APPROVED=false 및 WEB_CONFIG.enabled=false 유지 상태에서 배포·권한·정리 확인. 운영 환경 승인 이후에만 단계별로 서버와 프런트엔드 활성화.
5. 최대 3명/15분, 비민감 시험 화면으로 실제 PC와 스마트폰 간 직결을 확인한다. 30명/4시간은 별도 확대 검증 대상으로 유지.

## 현재 비활성 서버 시험
scripts/check-hosted-disabled.mjs는 실제 배포 주소에 health만 요청한다. 인증 없는 호출 거부를 확인하며, 선택적으로 운영자가 제공한 공개 anon JWT로 503 비활성 응답을 확인한다. 어떤 경우에도 공유방을 만들거나 실제 영상이나 SDP를 전송하지 않는다. 무인 기본 CI에는 비밀값 및 실제 키를 등록하지 않는다.

공식 참고: https://supabase.com/docs/guides/functions/auth-headers
공식 참고: https://supabase.com/docs/guides/functions/secrets
