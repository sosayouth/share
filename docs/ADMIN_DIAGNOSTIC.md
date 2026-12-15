# V0.2.3 관리자 진단 간소화
기존 SHARE_PROBE_KEY가 짧거나 노출되어 진단 실패가 발생한 경우에 대비해 대시보드 관리자 전용 진단 경로로 변경. 기존 probe-key 경로는 배포 entrypoint에서 제거. 공유방 기능은 계속 비활성.
- Gateway JWT 검증 유지. 서버에 내장된 기존 legacy service-role bearer와 요청 Authorization의 정확한 일치만 허용. 키를 공개 UI, 저장소, SQL 또는 사용자 입력으로 전달하지 않는다. DB 연결에는 이 키를 사용하지 않으며 SHARE_DB_URL의 전용 최소권한 계정만 사용한다.
- 대시보드 Test: POST, 기본 Request Body 그대로, 사용자 추가 헤더 제거, 하단 role selector service_role(관리자 전용 화면에서 선택만)로 Send Request. 역할 선택이 제공되지 않으면 키를 수동 복사하지 말고 중단. 실제 테스트는 아직 미실시.
- 200 ready=true: 실제 DB 연결 및 역할 검사 통과. 403: 관리자 인증 미충족. 503 stage MODE/DB_URL_INVALID/DRIVER_INIT/DB_AUTH/DB_PERMISSION/DB_TIMEOUT/DB_TLS/ROLE/DB_CONNECTION: 관리자용 제한 진단. 원본 오류/키 미출력. TLS 검증 유지.
- SQL 계정은 기존 진단용 유효기간 유지. 실제 연결 성공 후 노출된 verifier와 짧은 probe key를 교체 또는 제거하고 운영용 인증을 별도 설정한다. 기존 업무 시스템과 요금제 변경 없음.
- 모의시험 5건. 관리자 전용 진단 이외 경로, 공개 자동 접속, 영상 전송 미활성. 호출 제한은 인스턴스별 10초이며 계정 전체 하드캡 아님.
