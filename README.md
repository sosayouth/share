# SHARE V0.2.8 — 기술검증판
소사청소년센터 대면 교육·업무 지원용 화면 공유 시스템.

## 무료 운영 설계 변경 (2026-12-11)
Cloudflare Realtime SFU/TURN 결제 활성화 중단. GitHub Pages + WebRTC P2P 우선, Supabase Free 제어/신호 검토. Cloudflare 의존성 제외. 직접 연결 불가 시 LiveKit Build(하드캡 무료)의 제한적 시험 또는 기관 승인 자체 중계 검토. 수동 연결문 교환 기반 1:1 직접 연결 시험 코드 구현. 자동 신호 서버와 현장 검증 미완료. [무료 우선 설계 결정](docs/FREE_FIRST_ARCHITECTURE.md).

## V0.2.4 종료·재접속 안정화
자동 연결 종료 및 토큰 정리 경합 보완. 실제 DB 인증은 미검증이며 공개 자동 접속은 비활성. [현재 상태](docs/CONNECTION_STATUS.md).

## V0.2.3 관리자 진단 간소화
관리자 대시보드 역할 선택으로 전용 DB 연결 진단. 진단키 수동 입력 제거. 실제 방 API/UI는 비활성. [절차](docs/ADMIN_DIAGNOSTIC.md).

## V0.2.2 전용 연결 준비
전용 DB 연결 어댑터 및 제한 진단 경로 추가. 공용 관리자 키 미사용, 비밀값 미등록 및 NOLOGIN 유지. [연결 설정](docs/SCOPED_CONNECTION.md).

## V0.2.1 권한 및 자동 정리
실제 SHARE 전용 NOLOGIN 실행 역할 및 RLS 정책 2개, 5분 주기 신호 정리 Cron 등록, 실제 SQL 롤백 검증 완료. 기존 업무 데이터 접근 차단 확인. 전용 Edge 자격증명 연결 및 실제 자동 접속은 미완료. [권한·정리 구축 기록](docs/SCOPED_EXECUTOR.md).

## V0.2.0 실제 구축 현황
기존 sosayouth Supabase 프로젝트 내 share_private 스키마, signal_state 테이블, share_signal_v1 DB 함수 실제 생성 및 SQL 권한/lifecycle 검증 완료. share-signal Edge Function v1은 등록하였으나 enabled:false 및 JWT 검증 유지. 기존 업무 객체 및 Edge Function 구성 보존 확인. 자동 접속 UI 비활성, 실제 HTTP/영상 연결 미검증. [구축 기록](docs/SHARED_PROJECT_INSTALL.md).

## 현재 기능
무료 프로젝트 한도로 신규 프로젝트 생성 거절. 기존 DB 변경 없음. 참여코드 자동 연결 화면/세션 제어 코드 준비, 기본 비활성. docs/FREE_PROJECT_LIMIT.md 참조.

Supabase 전용 신호 서버 SQL/Edge Function/브라우저 HTTP 어댑터 개발 초안 추가. 기본 비활성, 기존 DB 변경 없음, 별도 PostgreSQL CI 권한 시험. 실제 Supabase 배포·자동 접속 UI 미연결. docs/SUPABASE_SIGNAL.md 참조.

직접 연결 시험 direct.html 추가. 두 PC의 offer/answer 교환, ICE 후보 수집, 연결 상태 및 경로 진단, 정지/복귀, 15분 시험 제한. 외부 STUN/TURN/중계/신호 서버 미사용. docs/DIRECT_FIELD_TEST.md 참조.

신규 서버 통합시험 화면, 동일 출처 로컬 API 클라이언트 및 실제 Worker 핸들러의 Node HTTP 실행 어댑터 추가. npm run control-lab → http://127.0.0.1:8788/control-lab.html. 영상 전송 없음. docs/CONTROL_UI_TEST.md 및 docs/CLOUDFLARE_SETUP.md 참조.

공유방과 영속 미디어 작업 journal 통합, 모의 미디어 시작/종료/상태 API, DO alarm 만료·정리 코드 및 미확인 종료 차단 추가. 실제 영상·공급자 호출은 없음. docs/INTEGRATION_LAB.md 참조.

SFU 송출/수신 협상, 단기 TURN 자격증명·TLS 443, 연결 종료 및 불확실한 종료 차단을 위한 독립 시험 모듈 추가. 모의시험만 가능하며 공개 API/UI와 미연결. docs/MEDIA_LAB.md 참조.

Cloudflare Worker/SQLite Durable Object 기반 제어 서버 소스 추가. 기본 비활성화, 모의 예약 및 역할별 권한·활동 lease·영속 상태 관리. 실제 Cloudflare 배포와 영상 중계 미연동. docs/WORKER_CONTROL_LAB.md 참조.

발표자·수신자 독립 화면, 같은 브라우저 프로필의 다른 탭으로 임시 참여 링크 전달, WebRTC 기반 로컬 탭 연결 코드(최대 3탭/120분). QR 및 외부 접속 미구현. 이전 단일 화면 시험은 loopback.html에 보존. 시험 절차: docs/LOCAL_TAB_TEST.md.

브라우저 화면 캡처, 동일 브라우저 내 WebRTC 송수신, 화면 정지·복귀·전체화면, 공유 종료, 브라우저 지원 점검, 월간 전송량 추정. 외부 SFU/TURN 및 실제 과금 통제는 미연동. 실제 개인정보 화면 대신 시험용 화면 사용.

## 실행
Node.js 22 권장. 저장소를 내려받아 npm test 및 npm run check 실행. npm run lab 실행 후 콘솔의 임시 발표자 키와 http://127.0.0.1:8787/room-lab.html 이용. 로컬 모의시험 서버를 외부에 공개하지 말 것. 별도 npm 패키지 없음.
정적 프론트엔드는 HTTPS 또는 localhost에서 작동하며 화면 선택 시 사용자 승인 필요.
GitHub Pages는 Settings → Pages → Deploy from a branch → main / (root) → Save. Pages에서는 로컬 공유방 API가 동작하지 않음.

## 운영 전 필수 검증
docs/ARCHITECTURE.md 및 docs/NEXT_GATE.md 참조. 실제 외부 중계, 기관 인증, 비용통제, 현장 실증 완료 전 정식 운영 금지. 영상 저장 없음.

## V0.2.5 현장 진단
수동 직접 연결 경로에서 기기 내 시험 결과 JSON 저장, 영상 전송률 및 연결·영상 확인 시간 기록, 재연결 시 시험시간 연장 방지. 외부 호출/개인정보 저장 없음. 실제 송수신은 미검증. 자동 접속 비활성 유지.

## V0.2.6 다중 직접 연결
발표자 1명·수신자 최대 3명 수동 연결 시험 및 같은 브라우저 합성 영상 자체시험 코드. 실제 브라우저 송수신 미검증, 자동 접속 비활성 유지. [시험 안내](docs/GROUP_FIELD_TEST.md).

## V0.2.7 배포 및 실제 브라우저 검사 준비
npm run build:portable / npm run test:browser (ChromeDriver 환경). GitHub Pages 비활성 확인, 공개 표준 runner에 별도 브라우저 검사 및 현장 ZIP 생성 job 추가. [검증 기준](docs/BROWSER_RELEASE_GATE.md).

## V0.2.8 영상 품질 및 수신자 편의
3단계 영상 품질 선택, 화면 확대/정지/복귀, 실제 Chrome 두 탭 UI 회귀검사 추가. [검증 기준](docs/QUALITY_FIELD_GATE.md).

## V0.2.9 수신자별 품질 관리
개별 통계, 선택 품질 상한 내 자동 조절, 로컬 다중 시험 결과 저장. [검증 기준](docs/MONITOR_FIELD_GATE.md).

## V0.3.0 기관 내부 자동 연결 시험판
Node.js 로컬 신호 서버, 발표자 인증, 참여 링크, 자동 WebRTC 협상, 로컬/승인 HTTPS 실행, 브라우저 회귀검사. [운영 안내](docs/LAN_TRIAL.md).

Windows 기본 실행용 배치 파일과 LAN 시험 안내 포함. Node.js 22 이상 필요, 기본 실행은 로컬 PC 한정. 승인된 기관 네트워크 설정은 별도 필요.

## V0.3.1 기관 내부 통합 운영관리
참여 잠금, 링크 재발급, 개별 종료, heartbeat, 수신자 화면 제어와 로컬 보고서. [운영 및 검증 안내](docs/LAN_OPERATIONS.md).

## V0.3.2 확대 시험 및 패키지 검증
5/10명 합성 시험, 20초 지속 프레임 관측, SHA256 파일 명세, 실제 패키지 로컬 서버 검사. [확대 및 현장 게이트](docs/CAPACITY_GATE.md).

## V0.3.3 자동 연결 지속시험 및 배포 사전검증
10명 CI 전용 합성 영상 HTTP 신호 전달 60초 시험, 이탈·재참여·정원 및 링크 잠금 검사, Windows 실행 전 로컬 파일 무결성 확인. [현장 준비](docs/FIELD_READINESS.md). 실제 운영 정원 3명 유지.

## V0.3.4 20명 합성 시험 및 QR 참여
20명 60초 합성 시험 및 로컬 QR 생성, 고정 버전 빌드 의존성, 배포 포함 및 디코딩 시험. [검증 기준](docs/QR_CAPACITY_GATE.md). 기본 운영 정원 3명 유지.

## V0.3.5 현장 실증 준비
20명 HTTP 자동협상 합성 120초 시험, HTTPS 신뢰 검증, 접속 환경 사전점검 및 현장 실증 기준. [현장 실증 기준](docs/FIELD_TRIAL_GATE.md). 실제 정원 3명 유지.

## V0.3.6 현장 배포 후보
5/10명 1080p 목표 실측, Windows 배포 파일 및 실행 배치 사전점검 검증, 로컬 현장 시험 증빙 종합 점검. [배포 후보 기준](docs/RELEASE_READINESS.md). 실제 운영 정원 3명 유지.

## V0.3.7 검증 보완
1080p 시험 선택 오류 수정, 수신 연속 프레임 관측과 현장 증빙 판정 보강. Windows CI 및 20명 자동 참여 기존 통과 기록.

## V0.3.8 현장 인계
30차 전체 CI 통과, 1080p 목표 미충족 기록. 해상도 유지 선호 요청 및 적용 여부 기록, [현장 시험 인계](docs/FIELD_HANDOFF.md). 실제 운영 정원 3명 유지.

## V0.3.9 현장 검증 후보
31차 5/10명 1080p 목표 충족. 20명 1080p 5분 합성 자동 참여 시험과 시험 번호·수신 슬롯 증빙 대조. [통합 검증](docs/FIELD_VALIDATION.md). 기본 정원 3명 유지.

## V0.4.0 현장 배포 후보
20명 1080p 5분 합성 시험 성공, 일시 신호 응답 오류 복구, 엄격한 후보 배포 검사 및 통합 산출물. [후보 기준](docs/RELEASE_CANDIDATE.md). 정식 운영 승인 아님.
