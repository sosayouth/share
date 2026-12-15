# V0.3.1 기관 내부 운영 안정화
[통합 운영관리](LAN_OPERATIONS.md). V0.3.0 23차 CI 전부 성공. 참여 잠금/재발급/개별 종료/heartbeat/교육용 화면 제어/결과 저장 통합. 실제 센터 환경 검증 미완료.

# V0.3.0 통합 시험판
[기관 내부 자동 연결 시험판](LAN_TRIAL.md). V0.2.9 모든 CI 성공. 로컬 자동 신호 전달과 배포 패키지, 브라우저 통합 시험 추가. 실제 승인 TLS/센터 네트워크 및 확대 시험 미완료. Supabase 자동 접속 비활성 유지.

# V0.2.9 현재 상태
[수신자별 품질 관리](MONITOR_FIELD_GATE.md). V0.2.8 전체 CI 통과. 슬롯별 모니터링/상한 자동조절/로컬 결과 관리 추가. 실제 현장 및 자동 참여코드 미검증.

# V0.2.8 현재 상태
[영상 품질 및 실제 브라우저 검증](QUALITY_FIELD_GATE.md). V0.2.7 실제 Chrome 3피어 합성 영상/패키지 검사 통과. V0.2.8 품질 선택, 확대, 두 탭 UI 실제 영상 회귀검사 추가. 실제 센터 환경 미검증 및 자동 접속 비활성.

# V0.2.7 현재 상태
[브라우저 자동검사 및 패키지](BROWSER_RELEASE_GATE.md). GitHub Pages 비활성 메타데이터 확인. CI 브라우저/패키지 job 추가, 결과 별도 확인. 전용 DB 인증 미검증, 자동 접속 비활성.

# V0.2.6 현재 상태
다중 직접 연결(최대 3명) 및 합성 영상 브라우저 자체시험 코드 추가. [시험 안내](GROUP_FIELD_TEST.md). 실제 영상 미검증, Supabase 자동 연결 비활성. V0.2.5 CI 전체 성공.

# V0.2.5 현재 상태
무료 수동 직접 연결 현장 진단 및 로컬 결과 저장 강화. [현장시험](DIRECT_FIELD_TEST.md). V0.2.4 CI 성공. 전용 DB 인증 미검증 및 자동 접속 비활성 유지. 차단된 인증 경로 반복하지 않음.

# V0.2.4 현재 상태
[연결 상태 및 후속 검증](CONNECTION_STATUS.md). 전용 DB 인증 미검증. 자동 접속 종료 안정화. 이전 제한된 호출 경로 반복 금지, 관리자 인증 지원 경로 확보 후 실제 연결 검증.

# V0.2.3 현재 우선순위
관리자 대시보드 전용 연결 진단. [절차](ADMIN_DIAGNOSTIC.md). 실제 관리자 호출 및 DB 연결 확인 후 노출된 인증정보 교체, 제한적 방 API/UI 검증. 아래는 이전 기록.

# V0.2.2 현재 우선순위
전용 연결 어댑터 및 진단 경로 추가. 관리자 비밀 설정 필요, NOLOGIN 유지. [전용 연결 설정](SCOPED_CONNECTION.md). 실제 진단 성공 및 무료 사용량 확인 후 방 API/UI 활성화와 현장 1:1 실증.

# V0.2.1 현재 우선순위
실제 최소권한 NOLOGIN 역할/RLS/만료 정리 Cron 등록 및 SQL 시험 완료. 전용 서버 자격증명·실제 Edge 연동, Cron 실행 이력, 무료 쿼터 확인, 승인된 네트워크 1:1 시험 우선. [검증 기록](SCOPED_EXECUTOR.md). 자동 접속/Edge 비활성 유지. 아래는 이전 기록.

# V0.2.0 현재 우선순위
기존 sosayouth 프로젝트 내 SHARE 전용 DB 구축 및 SQL 실제 검증 완료. share-signal Edge Function v1 배포하되 비활성 하드코딩. [구축 기록](SHARED_PROJECT_INSTALL.md). 다음은 전용 최소권한 경로, 무요청 만료 삭제, 무료 쿼터 확인, 제한적 API 활성화와 실제 두 PC 송수신 검증. 이전 기록의 기존 DB 변경 금지는 기존 업무 객체 변경 금지로 유지.

# V0.1.9 현재 우선순위
무료 프로젝트 2개 한도 초과로 share 생성 거절. 기존 업무 DB 변경 없음. 자동 연결 UI 비활성 유지. [무료 한도 대응](FREE_PROJECT_LIMIT.md). 수동 직접 연결 1:1 실증 우선. 기존 프로젝트 논리 분리는 별도 사용자 승인 필요.

# V0.1.8 현재 우선순위
Supabase 전용 신호 서버 초안 및 SQL 검증 추가. 기존 DB 미변경. 전용 무료 프로젝트 개설 조건 확인 및 실제 권한/만료 삭제 검증 후 자동 접속 UI 연동. [개발 초안](SUPABASE_SIGNAL.md). 아래는 이전 기록.

# V0.1.7 현재 우선순위
Cloudflare 계정 사용 제외. 직접 연결 시험부터 실제 검증하고, Supabase Free 별도 신호 프로젝트 가능 여부 확인. 기존 sosayouth DB 변경 금지. [현장시험](DIRECT_FIELD_TEST.md). 아래는 이전 설계 기록.

# 현재 우선순위 — 무료 운영 전환 (2026-12-11)
[무료 우선 설계 결정](FREE_FIRST_ARCHITECTURE.md)을 우선 적용한다. 아래 기존 SFU 게이트는 연구 기록이며 Cloudflare Realtime 결제 등록·활성화 지시가 아니다. 다음 구현은 P2P 신호 서버 및 무료 계정·실제 연결 검증이다.

# 다음 단계: 외부 중계 실증 전 게이트
1. sosayouth/share 초기 등록 후 Pages 활성화. 키/토큰 제외. 정적 화면만 배포.
2. 기관 외부 중계 사용 승인과 Cloudflare 계정 요금·한도 확인. 과금 통제 기준 확인 전 실제 호출 금지.
3. Worker/Durable Object 영속 상태 및 원자 예약, 실제 사용량 대조, 종료/재시도/실패 시 차단 구현. 임시 로컬 서버를 공개하지 말 것.
4. 서버에서 App Secret 및 TURN 키를 관리. 발표자 인증 및 방별 구독 권한 연결.
5. 공식 SFU 연결 패턴: 게시자 세션/offer/answer/connected 확인, 수신자 세션/원격 트랙/offer/answer/renegotiate. 브라우저 실제 송수신 및 강제 종료 연동. 실패 시 권한 철회 및 리소스 정리 확인.
6. 비민감 시험 화면으로 1:1 실제 송수신, 공공 Wi-Fi/5G/유선망, TURN/TLS 443 검증. 이후 10명·2시간, 20명·4시간 단계 확대.

V0.1.3 상태: Worker/DO 제어 서버 소스와 모의 storage 시험 추가. Cloudflare 실제 실행, 인증·공급자 미디어/비용 통제 및 배포는 미완료. 위 게이트 유지.

V0.1.4: SFU 협상 및 TURN 어댑터/브라우저 모듈의 모의시험 코드 추가. 공개 API·UI 미연결. 실제 runtime·영속 미디어 journal·alarm·권한/비용 통제는 계속 필수. docs/MEDIA_LAB.md 참조.

V0.1.5: 영속 journal 및 공유방 통합 모의 API와 alarm 코드 추가. 공급자 I/O와 실제 journal 연결, runtime 시험, TURN 회수, 비용 통제 및 실제 브라우저 연결은 미완료. docs/INTEGRATION_LAB.md 참조.

V0.1.6: 로컬 제어 UI와 HTTP 실행 어댑터 추가. Node 에뮬레이터는 실제 Cloudflare runtime이 아님. 계정 소유자의 무료 조건 확인과 실제 서비스 연동 전 승인 필요. docs/CLOUDFLARE_SETUP.md 참조.
