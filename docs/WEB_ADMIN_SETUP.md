# SHARE 운영 인증정보 준비 — 1회 관리자 작업
현재 실제 서비스는 비활성. 아래 내용은 신규 SHARE 영역만을 대상으로 하는 관리자 준비 절차이다. 승인되지 않은 경우 실행하지 않는다.

## 1. 준비 화면
- 프로젝트 sosayouth (yopweozdrvhfiiqohkwe) > Connect > Transaction pooler.
- 프로젝트 Edge Functions > Secrets: https://supabase.com/dashboard/project/yopweozdrvhfiiqohkwe/functions/secrets
- SQL Editor: https://supabase.com/dashboard/project/yopweozdrvhfiiqohkwe/sql/new

## 2. 현재 상태 및 선행 검토
- 기존 무료 플랜 유지. 97차 필수 10개 합격, 98차 실제 JWT 게이트웨이의 미인증 요청 거부 및 PostgreSQL 연계 영상 검증 합격. 98차 및 99차 20명 고화질 지속시험 미달(99차 20번 수신자 7.05fps). 99차 웹 브라우저·격리 PostgreSQL·번들·미인증 게이트웨이 시험 합격.
- 기존 어랍쇼 및 share-signal 함수는 변경 금지. 신규 share-web-signal v6은 소스 상 비활성 인터록, JWT 검사 유지. 신규 share_web_executor NOLOGIN 유지. 실제 사용량 및 기관 외부통신 승인 확인 전 활성화 금지.
- 두 공개용 키(legacy anon JWT 및 publishable)가 활성 상태임을 관리자 API에서 확인했다. 실제 공개용 anon JWT 및 publishable 키만 CI 검증 스크립트에 제한적으로 포함했다. 발표자 키·DB 비밀번호·서비스 역할 키는 저장하거나 출력하지 않는다. 새 transport는 public anon JWT의 Authorization 헤더를 선택적으로 처리하며 privileged role 및 다른 프로젝트 키를 거부한다. 100차 hosted-staging-check에서 미인증 거부, legacy 공개 JWT 및 publishable+legacy 혼합 헤더의 비활성 런타임 접근을 모두 확인했다.
- 연결 도구에는 Edge Function Secrets 등록 기능이 없다. 운영자가 직접 Dashboard 또는 승인된 공식 관리 절차로 등록해야 한다. 개인 액세스 토큰 또는 기존 서비스 키를 대화에 전송하지 않는다.

## 3. 관리자 준비 결과 (2026-12-16)
- SHARE_WEB_DB_URL: Transaction pooler의 실제 호스트, 6543 포트, postgres 데이터베이스, 사용자 share_web_executor.<project-ref> 및 별도로 생성한 DB 비밀번호. 기존 SHARE_DB_URL 재사용 금지.
- SHARE_WEB_HOST_KEY: 독립적으로 생성한 64자리 소문자 16진수 난수(32바이트). 발표자용 비밀 값, 공개 코드에 포함 금지.
- SHARE_WEB_MODE: disabled. 운영자 등록 화면 확인. 승인 후에만 approved-pilot로 전환하며 소스 인터록도 별도 유지.
- 운영자가 신규 DB URL 및 발표자 키 등록과 전용 계정 SCRAM 설정 실행을 보고했다. SQL 결과 및 관리자 조회에서 NOLOGIN·제한 권한·빈 초기 상태·정리 작업 활성 확인. 실제 비밀값 일치 및 pooler 로그인은 아직 미검증. LOGIN 허용은 별도 검증 및 승인 조건을 충족한 뒤 수행한다. 공유 DB 관리자 비밀번호 변경 금지. 최초 활성화 후 즉시 권한 및 종료 검증, 오류 발생 시 신규 역할 NOLOGIN 및 웹 활성화 해제.

## 4. 배포 확인 및 남은 검증
- 확인된 공유 pooler: aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres. 기존 관리자 계정이 아니라 전용 계정 사용.
- v6 배포 후 JWT 검사 및 비활성 인터록 유지, Authorization CORS 헤더 반영 확인. 이번 배포 대상은 신규 share-web-signal 하나뿐이다.
- 운영자가 추가로 설정할 항목은 현재 없음. 100차 실제 HTTPS 게이트웨이 인증 호환은 합격했다. 전용 pooler 로그인은 운영 기능 비활성 상태에서 시간 제한 읽기 전용 진단으로 검증한다. 무료 호출량·기관망 승인 및 물리 장치 간 영상은 미검증이며 활성화 전 통과해야 한다.
- SQL 편집기에 인증 검증값을 저장하지 않는다. 공개 문서와 저장소에 비밀값 또는 SQL 인증 검증값을 포함하지 않는다.

## 5. 완료 보고
비밀값 없이 'SHARE 전용 Secrets 설정 완료' 여부만 공유한다. 실제 배포 및 게이트웨이 요청 시험, 기관망 장치 간 검증은 별도 단계이다.
