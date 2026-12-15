# V0.2.7 — 브라우저 자동검사 및 독립 실행용 현장 패키지
2026-12-15. V0.2.6 CI 전체 성공. GitHub repository metadata public, has_pages=false 확인. Pages는 현재 활성화 확인되지 않음; 저장소 코드 반영과 실제 홈페이지 배포는 구분.
- GitHub 공개 저장소의 표준 ubuntu-24.04 runner 및 기본 Chrome/ChromeDriver 사용. 별도 유료 브라우저 서비스 및 npm 추가 의존성 없음. private 저장소에서는 이 신규 job 실행하지 않음. 전용 CI에서 저장소의 합성 영상과 로컬 시험 페이지만 검증. 외부 인증 서버/관리자 사이트 호출 없음.
- browser-check: group.html 및 독립 실행용 group.html에서 3개 수신 피어의 디코딩 프레임(각 3개 이상), 직접 경로, 자동접속 비활성 확인. 실제 브라우저 검증은 CI 실행 결과로만 판단. 센터 네트워크 검증과 구분.
- build:portable: CSS/JS를 단일 HTML에 묶고 SHA256 CSP 해시, connect-src none, 외부 라이브러리 없음. dist/portable의 index.html/direct.html/group.html/START_HERE.txt ZIP 생성. 브라우저 file:// 환경 권한에 따라 화면공유 제한 가능, 실제 로컬 파일 열기 시험은 별도 필요. CI는 HTTP localhost에서 패키지 렌더링/자체시험을 검증하도록 구성. 결과 파일은 CI 통과 후 Actions artifact에서 받을 수 있음(3일 보관).
- Supabase/기존 업무 시스템 미변경. 자동 접속 기능 비활성. 인증 오류를 우회하지 않음. 공개 Pages 활성화는 저장소 설정 권한에서 필요한 경우 1회만 수행.
