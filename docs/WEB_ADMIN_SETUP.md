# SHARE 운영 인증정보 준비 — 1회 관리자 작업
현재 실제 서비스는 비활성. 아래 내용은 신규 SHARE 영역만을 대상으로 하는 관리자 준비 절차이다. 승인되지 않은 경우 실행하지 않는다.

## 1. 준비 화면
- 프로젝트 sosayouth (yopweozdrvhfiiqohkwe) > Connect > Transaction pooler.
- 프로젝트 Edge Functions > Secrets: https://supabase.com/dashboard/project/yopweozdrvhfiiqohkwe/functions/secrets
- SQL Editor: https://supabase.com/dashboard/project/yopweozdrvhfiiqohkwe/sql/new

## 2. 현재 상태 및 선행 검토
- 기존 무료 플랜 유지. 97차 필수 10개 합격, 98차 실제 JWT 게이트웨이의 미인증 요청 거부 및 PostgreSQL 연계 영상 검증 합격. 98차 및 99차 20명 고화질 지속시험 미달(99차 20번 수신자 7.05fps). 99차 웹 브라우저·격리 PostgreSQL·번들·미인증 게이트웨이 시험 합격.
- 기존 어랍쇼 및 share-signal 함수는 변경 금지. 신규 share-web-signal v18은 소스 상 비활성 인터록, JWT 검사 유지. 신규 share_web_executor NOLOGIN 유지. 실제 사용량 및 기관 외부통신 승인 확인 전 활성화 금지.
- 두 공개용 키(legacy anon JWT 및 publishable)가 활성 상태임을 관리자 API에서 확인했다. 실제 공개용 anon JWT 및 publishable 키만 CI 검증 스크립트에 제한적으로 포함했다. 발표자 키·DB 비밀번호·서비스 역할 키는 저장하거나 출력하지 않는다. 새 transport는 public anon JWT의 Authorization 헤더를 선택적으로 처리하며 privileged role 및 다른 프로젝트 키를 거부한다. 100차 hosted-staging-check에서 미인증 거부, legacy 공개 JWT 및 publishable+legacy 혼합 헤더의 비활성 런타임 접근을 모두 확인했다.
- 연결 도구에는 Edge Function Secrets 등록 기능이 없다. 운영자가 직접 Dashboard 또는 승인된 공식 관리 절차로 등록해야 한다. 개인 액세스 토큰 또는 기존 서비스 키를 대화에 전송하지 않는다.

## 3. 관리자 준비 결과 (2026-12-16)
- SHARE_WEB_DB_URL: Transaction pooler의 실제 호스트, 6543 포트, postgres 데이터베이스, 사용자 share_web_executor.<project-ref> 및 별도로 생성한 DB 비밀번호. 기존 SHARE_DB_URL 재사용 금지.
- SHARE_WEB_HOST_KEY: 독립적으로 생성한 64자리 소문자 16진수 난수(32바이트). 발표자용 비밀 값, 공개 코드에 포함 금지.
- SHARE_WEB_MODE: disabled. 운영자 등록 화면 확인. 승인 후에만 approved-pilot로 전환하며 소스 인터록도 별도 유지.
- 운영자가 신규 DB URL 및 발표자 키 등록과 전용 계정 SCRAM 설정 실행을 보고했다. SQL 결과 및 관리자 조회에서 NOLOGIN·제한 권한·빈 초기 상태·정리 작업 활성 확인. 105차 실제 TLS pooler 연결, 전용 역할 및 상태 읽기 검증에 성공했다. LOGIN 허용은 별도 검증 및 승인 조건을 충족한 뒤 수행한다. 공유 DB 관리자 비밀번호 변경 금지. 최초 활성화 후 즉시 권한 및 종료 검증, 오류 발생 시 신규 역할 NOLOGIN 및 웹 활성화 해제.

## 4. 배포 확인 및 남은 검증
- 확인된 공유 pooler: aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres. 기존 관리자 계정이 아니라 전용 계정 사용.
- v18은 v6과 동일한 운영 비활성 번들로 복원했다. JWT 검사 및 비활성 인터록 유지, Authorization CORS 헤더 반영 확인. 이번 배포 대상은 신규 share-web-signal 하나뿐이다.
- 관리자 DB URL 및 전용 계정 비밀번호 재설정 완료. 105차 실제 서버 읽기 시험 HTTP 200/pass로 확인. 운영자가 추가로 등록할 비밀값은 현재 없음. 100차 실제 HTTPS 게이트웨이 인증 호환은 합격했다. 101차 로그 기반 진단은 결과를 확인하지 못했다. 102차 실제 연결 확인용 읽기 전용 진단은 HTTP 503(미검증)으로 종료했다. 일시적인 전용 역할 LOGIN(만료시간 설정)을 모두 NOLOGIN으로 복원하고 임시 진단 및 CI 코드를 제거했다. 103차 단계별 진단에서 mode 및 발표자 키 형식 검증 후 db-config 단계의 실패를 확인했다. 104차 연결 없는 URI 형식 세분 진단 결과 invalid-uri: SHARE_WEB_DB_URL 값이 비어 있지는 않으나 URL로 파싱할 수 없다. 네트워크나 TLS 오류로 판정할 근거가 없으며, 아직 인증 연결 단계에 도달하지 않았다. 운영자는 기존 동일한 생성 세션에서 DB 연결정보만 다시 복사해 해당 Secret의 값 전체를 교체한다. 생성 세션을 닫았다면 DB 비밀번호와 SCRAM 검증값의 일치를 위해 새 전용 DB URL과 전용 계정 SQL을 함께 갱신한다. 발표자 키는 재등록할 필요가 없다. 실제 값은 대화에 공유하지 않는다. 임시 진단은 제거하고 NOLOGIN 및 비활성 운영 상태를 복원했다. 동일 재시험을 반복하기보다 단계별 비밀값 미출력 진단 및 pooler 인증 캐시·유효기간 점검을 우선한다. 다음 연결 시험 시 전용 역할의 VALID UNTIL을 승인된 짧은 시험 기간에 맞춰 설정해야 한다. 기존 공유 DB 관리자 비밀번호 및 다른 함수는 변경 금지. 무료 호출량·기관망 승인 및 물리 장치 간 영상은 미검증이며 활성화 전 통과해야 한다.
- SQL 편집기에 인증 검증값을 저장하지 않는다. 공개 문서와 저장소에 비밀값 또는 SQL 인증 검증값을 포함하지 않는다.

- 100차 20명 합성 고화질 지속시험도 최종 합격했다. 100차 로컬 통합시험: 독립 브라우저 2개, HTTP 요청 38건, 합성 영상의 실제 전송 및 PostgreSQL 영속 상태 검증 성공. 실제 운영 서버 영상 전송은 아님.
- 자동시험 참조: 100차 49732510421, 101차 49732704117, 102차 49732954577, 103차 49733632130, 104차 49733747022. 102~104차 503 원인은 잘못 등록된 DB URI로 확인되었고, 105차(49736956066)에서 수정 후 해결되었다. 105차 일반 10·20명 시험과 웹 연동은 통과했으나 20명 고화질 지속시험은 실패했다.

## 5. 제한 시험 배포 준비
- scripts/prepare-web-pilot.mjs는 기본 비활성 빌드에서 분리된 dist/web-pilot 후보를 생성한다. 서버 및 기본 빌드는 변경하지 않는다. 공개용 anon/publishable 키는 scripts/public-web-client.mjs 한 곳에서 관리한다. 발표자 키, DB URL, SCRAM 검증값 및 서버 코드는 후보에 포함하지 않는다.
- 후보는 최대 3명/15분 제한의 UI·접속 점검·파일 해시 매니페스트를 포함한다. CI 통과 후에도 Pages에는 자동 게시하지 않는다.
- 배포 전 무료 호출량 잔여치 및 기관망 시험 승인 확인, 전용 계정 시간 제한 로그인, 서버 승인 인터록 및 SHARE_WEB_MODE의 별도 전환이 필요하다. 실제 운영 화면 전송은 승인된 장치에서 확인해야 한다.
- 105차 실제 DB 읽기 시험 이후 전용 계정 NOLOGIN, 상태 초기값 유지, 잔여 DB 세션 0개 확인. 현재 서버 비활성 상태 유지.

## 6. 검증 완료 및 배포 기준 (2026-12-16)
- 107차(49738836469) 필수 11개 시험 전부 합격: 브라우저 시작 차단/복구, 10·20명 일반 및 20명 고화질 지속시험, 격리 PostgreSQL, QR 및 합성 영상. 24개 파일 후보 ZIP(artifact 16969969525)의 매니페스트 SHA-256 및 파일 크기를 별도로 교차검증했다.
- 108차(49742586087) 실제 운영 Edge Function 및 제한 DB 계정을 통한 합성 방 생성, 3명 참여, 초과 참여 거부, 일시정지, 비밀값 비저장, 종료 및 트랜잭션 롤백 시험 HTTP 200/pass. 실제 영상·SDP·발표자 비밀값은 사용하지 않았다. 시험 후 운영 DB 빈 초기 상태, 임시 코드 제거, 전용 로그인 차단을 확인했다.
- Pages 기존 루트 및 web-pilot 브랜치와 main은 유지. 실제 웹 서비스 활성화 및 기관 기기간 영상 시험은 무료 호출량 잔여치, 외부 통신 승인 및 운영 모드 전환 확인 후 진행한다.

## 7. 완료 보고
비밀값 없이 'SHARE 전용 Secrets 설정 완료' 여부만 공유한다. 실제 배포 및 게이트웨이 요청 시험, 기관망 장치 간 검증은 별도 단계이다.
