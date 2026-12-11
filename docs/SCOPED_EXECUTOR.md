# V0.2.1 — 실제 SHARE 최소권한 및 만료 정리
2026-12-11, sosayouth 프로젝트. 실제 migration 20261211052032 (share_signal_cleanup_and_role_v1). 기존 업무 객체 변경 없음.
- share_signal_executor: NOLOGIN, NOINHERIT, NOSUPERUSER, NOBYPASSRLS, NOCREATEROLE. SHARE 전용 SELECT/UPDATE 및 RPC EXECUTE. RLS id=1 정책 2개. 기존 public/private 업무 테이블 SELECT/UPDATE 0개, 다른 public/private RPC 실행 가능 0개 확인. anon/authenticated RPC 실행 차단 유지. 기존 service_role 권한 유지; 아직 Edge와 연결하지 않음.
- share_private.expire_signal(): SECURITY INVOKER, 빈 search_path, 일반/서버/전용 역할 실행권한 없음. pg_cron을 새로 활성화(프로젝트 수준 확장)하고 postgres 소유 share-expire-signal-v1 작업을 5분 주기로 등록. 만료 신호 및 토큰만 삭제. Cron 실행 기록은 별도 확인 필요. 288회/일, 프로젝트 자원 및 실행이력 저장량을 공유하므로 추후 모니터링 필요. DB 중지/장애 시 예정 시간 실행 보장 없음. P2P 영상 강제 종료 기능과 다름.
- 실제 DB 롤백 시험: 정리 함수 정상 방 보호, 협상 만료, 전체 만료, 멱등성 성공. 새 역할 SET ROLE 최초 시도는 권한 부족으로 거절. 테스트 트랜잭션 내 임시 SET 권한 부여 후 기존 lifecycle 시험 성공, 롤백 및 SET 권한 원상태 확인. 활성 방/시험 데이터 없음. 기존 공개 객체 fingerprint 동일(54개), 기존 Edge Functions 3개 버전/해시 동일. 보안 advisor의 SHARE 지적 없음; 기존 Auth 경고 변경하지 않음.
- CI는 기본 PostgreSQL에서 role/cleanup SQL 및 기존 lifecycle을 재시험하며 pg_cron은 실제 Supabase에서만 등록 검증. 실제 정기 실행 이력 및 HTTP 호출 미검증.
## 다음 활성화 게이트
공용 service_role 키에 의존하지 않는 SHARE 전용 서버 자격증명 및 인증 경로 확정(전용 로그인·비밀값은 승인된 관리자 비밀 저장소에서 생성/관리, 채팅/GitHub에 미기록). 최소권한 경로를 실제 Edge 런타임에서 검증. 기존 서비스의 DB 연결 및 무료 쿼터 확인. 실험용 발표자 권한과 일회용 참여코드, 호출 제한, 15분 종료를 실제 브라우저에서 검증. 현재 Edge v1 및 auto-config.js는 비활성 유지. 공공 Wi-Fi P2P 실패 가능성은 실제 네트워크 시험으로 확인. QR은 실제 참여 링크 활성화 뒤 구현.
