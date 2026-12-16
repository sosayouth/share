# SHARE 운영 인증정보 준비 — 1회 관리자 작업
현재 실제 서비스는 비활성. 아래 내용은 신규 SHARE 영역만을 대상으로 하는 관리자 준비 절차이다. 승인되지 않은 경우 실행하지 않는다.

## 1. 준비 화면
- 프로젝트 sosayouth (yopweozdrvhfiiqohkwe) > Connect > Transaction pooler.
- 프로젝트 Edge Functions > Secrets: https://supabase.com/dashboard/project/yopweozdrvhfiiqohkwe/functions/secrets
- SQL Editor: https://supabase.com/dashboard/project/yopweozdrvhfiiqohkwe/sql/new

## 2. 현재 상태 및 선행 검토
- 기존 무료 플랜 유지. 97차 필수 10개 합격, 98차 실제 JWT 게이트웨이의 미인증 요청 거부 및 PostgreSQL 연계 영상 검증 합격. 98차 20명 고화질 지속시험 미달.
- 기존 어랍쇼 및 share-signal 함수는 변경 금지. 신규 share-web-signal v1은 소스 상 비활성 인터록, JWT 검사 유지. 신규 share_web_executor NOLOGIN 유지. 실제 사용량 및 기관 외부통신 승인 확인 전 활성화 금지.
- 두 공개용 키(legacy anon JWT 및 publishable)가 활성 상태임을 관리자 API에서 확인했다. 값은 저장하거나 출력하지 않았다. 새 transport는 public anon JWT의 Authorization 헤더를 선택적으로 처리하며 privileged role 및 다른 프로젝트 키를 거부한다. 실제 게이트웨이 호환 검증은 별도 필요.
- 연결 도구에는 Edge Function Secrets 등록 기능이 없다. 운영자가 직접 Dashboard 또는 승인된 공식 관리 절차로 등록해야 한다. 개인 액세스 토큰 또는 기존 서비스 키를 대화에 전송하지 않는다.

## 3. 승인 후 준비할 값 (아직 실제 등록하지 않음)
- SHARE_WEB_DB_URL: Transaction pooler의 실제 호스트, 6543 포트, postgres 데이터베이스, 사용자 share_web_executor.<project-ref> 및 별도로 생성한 DB 비밀번호. 기존 SHARE_DB_URL 재사용 금지.
- SHARE_WEB_HOST_KEY: 독립적으로 생성한 64자리 소문자 16진수 난수(32바이트). 발표자용 비밀 값, 공개 코드에 포함 금지.
- SHARE_WEB_MODE: approved-pilot. 단독 설정으로 서버 활성화되지 않도록 소스 인터록 유지.
- 역할 LOGIN 허용 및 비밀번호 설정은 실제 Secrets 등록과 승인 완료를 확인한 뒤 수행한다. 공유 DB 관리자 비밀번호 변경 금지. 최초 활성화 후 즉시 권한 및 종료 검증, 오류 발생 시 신규 역할 NOLOGIN 및 웹 활성화 해제.

## 4. 완료 보고
비밀값 없이 'SHARE 전용 Secrets 설정 완료' 여부만 공유한다. 실제 배포 및 게이트웨이 요청 시험, 기관망 장치 간 검증은 별도 단계이다.
