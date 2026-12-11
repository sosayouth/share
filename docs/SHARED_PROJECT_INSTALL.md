# V0.2.0 — 기존 sosayouth 프로젝트 내 SHARE 영역 구축 기록
2026-12-11. 사용자 승인에 따라 별도 신규 프로젝트 대신 기존 프로젝트 내 논리 분리 적용. 무료 신규 프로젝트 한도 초과로 별도 프로젝트 생성 불가. 구독 변경, 기존 프로젝트 정지, 기존 업무 데이터 수정 없음.
## 실제 반영
- migration 20261211051530 / share_private_signal_v1. 실제 적용 SQL은 supabase/applied/20261211051530_share_private_signal_v1.sql 보관. 최초 호출은 추가 검증문의 문자열 이스케이프 오류로 실패, 스키마 및 RPC 미생성 확인 후 수정 재실행 성공.
- share_private.signal_state (RLS 활성, 단일 상태행). public.share_signal_v1 (SECURITY INVOKER, 고정 search_path, service_role 전용 EXECUTE). anon/authenticated에는 스키마 및 RPC 권한 없음. 기존 객체의 권한·정의 미변경.
- Edge Function share-signal v1 ACTIVE, verify_jwt=true. 실제 배포 entrypoint는 enabled:false 하드코딩, DB 호출과 비밀키 없음. 활성화 초안은 activation-draft.ts에 보존하되 배포 금지.
## 실제 검증
공개 영역 기존 객체 54개 fingerprint 동일(신규 SHARE 함수 제외, 테이블/시퀀스/뷰 이름·RLS·ACL 및 함수 정의/ACL 범위). 공개 테이블 11개. 기존 practicum Edge Functions 3개 버전·소스 해시 동일. SHARE SQL lifecycle 시험을 실제 DB에서 롤백 트랜잭션으로 수행: 생성, 권한, 정원, 코드 일회사용, 세션 일치, 종료, 만료 통과. 상태행 1개, 활성방/참여자/신호 없음, 카운터 0 확인. 전체 기존 서비스의 브라우저 회귀시험은 미실시.
보안 advisor: share_private.signal_state RLS enabled no policy INFO — 일반 역할 접근 차단 의도, 서버 전용 경로. 기존 프로젝트 Auth leaked password protection disabled WARN도 확인; 기존 인증 설정 변경 없음.
## 제한
공유 프로젝트 쿼터 및 service_role 경계는 완전한 프로젝트 격리와 다름. 실제 Edge 호출·Data API gateway·사용량 검증 및 브라우저 송수신 미완료. 자동 접속 UI는 비활성, CSP connect-src none. 기존 수동 시험 유지. 무요청 상태에서도 만료 신호 삭제하는 별도 정리 기능, 전용 최소권한 서버 인증 설계, 기관 직원 인증, 사용량/호출 제한과 사용자 승인된 네트워크 실증을 마친 뒤 활성화. 현재 API endpoint 등록은 서비스 사용 가능 상태를 의미하지 않음. 결제/요금제 변경 금지. 별도 유료 서비스 없음.
