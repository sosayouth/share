# SHARE V0.4.0 현장 배포 후보 인계 기록 (2026-12-16)

## 1. 기준선 및 승인 범위
- 30명 HD 4시간 합성 검증: run 49579852182, commit 948a0140678f7ae5f9626944df7ff15cd22ead3a. 별도 FIELD_HANDOFF_63.md에 보존.
- 통합 기능 합격 기준선: field-quality-candidate, commit 40bb497eedeb85960afc55102461d617ccb865b3, run 49667074904 (70차). 실제 9개 검증 작업 성공, 단위시험 168/168, 패키지 36개 파일. 최종 후보 집계 작업은 해당 차수에서 skipped.
- 최종 후보 생성용 소스: field-quality-candidate, commit 1cefd8a53d26a8d203fbbfe08f34ebe0c2c2b8aa, run 49668335562 (71차). 작성 시점 5개 작업 성공, 4개 실행 중. 최종 후보 확정 전이다.
- 두 기준선은 서로 다른 커밋이다. 이전 30명 합성 결과를 최신 배포 소스의 30명/4시간 시험으로 표현하지 않는다.
- 일반 시험 상한 3명/15분. 실제 센터 장치·기관망 미검증. 정식 운영 승인 및 운영 브랜치 병합 금지.

## 2. 70차 실제 로그 요약
| 항목 | 관측시간 ms | 최소 평균 FPS | 최소 관측/수신자 | 직접 연결/전 관측 프레임 증가/증빙 일치/종료 |
|---|---:|---:|---:|---|
| 10명 표준 | 60037 | 9.9938 | 20 | 충족 |
| 20명 표준 | 120071 | 9.9941 | 40 | 충족 |
| 20명 1080p | 300565 | 9.6418 | 100 | 충족 |
10명 표준 시험은 발표자·수신자 503 오류 각각 1회 주입 및 복구 성공. 20명 1080p 품질 게이트 성공. 69차 20명 detail 실패는 슬롯 20의 진행 관측 99/100회; 원인 미확정. 기존 기준 완화 없이 70차 합격.

- [70차 실행](https://github.com/sosayouth/share/actions/runs/49667074904)
- [71차 실행](https://github.com/sosayouth/share/actions/runs/49668335562)
- [70차 일반 시험용 패키지](https://github.com/sosayouth/share/actions/runs/49667074904/artifacts/16940000992) (최종 후보 패키지 아님; 만료 2026-12-19 07:49:23 KST).
- 일반 시험용 패키지 아티팩트 ZIP의 GitHub 제공 digest: sha256:1868ed60d43dac5312515c93ead8fc6ba6f43a53eebba7a0abe438d85eaa41bb. 내부 LAN ZIP의 해시와 구분한다. 본 기록은 ZIP 바이트를 별도로 다운로드·대조한 것이 아니다.

## 3. 최종 후보 인수 체크리스트 (71차 성공 이후에만)
- [ ] 71차 정확한 HEAD와 9개 필수 작업 + verified-candidate 작업 success 확인
- [ ] verified-candidate 로그의 SHARE_RELEASE_GATE_PASS, 파일 7개, fieldApproved=false 확인
- [ ] SHARE-verified-field-candidate 아티팩트 ID 및 만료 확인
- [ ] VERIFIED_CANDIDATE.json의 commit/run/branch, scope, normalLimit=3, normalMinutes=15, fieldApproved=false 일치 확인
- [ ] 다운로드한 후보 ZIP 내부 SHARE-lan-trial.zip과 파일별 SHA256/길이를 명세와 대조 (Windows PowerShell Get-FileHash -Algorithm SHA256)
- [ ] 별도 승인된 폴더에 압축 해제, 원본 보존, 운영 배포 아님을 표시

## 4. 담당자별 현장 시험 체크리스트 (미실시)
발표자 Windows PC 1대, 수신자 PC/노트북/스마트폰 3대. 기존 운영 중인 업무 기기 또는 승인된 시험용 기기만 사용.

| 단계 | 담당 | 실시 절차 | 증빙 및 기준 |
|---|---|---|---|
| F0 | 부장/전산 담당 | 후보 커밋·해시, Node.js 22+, 브라우저·기관망 승인 확인 | 해시 일치, 승인 기록. 불일치 시 중단 |
| F1 | 발표자 | START_WINDOWS.cmd --check, --ready 후 더블클릭. http://127.0.0.1:8788 접속, 접속 환경 점검, 문서·도면 품질 선택, 움직이는 비민감 화면 공유, 동일 PC 다른 탭으로 참여 | 사전점검/발표자/수신자 JSON 저장, 종료, 콘솔 Ctrl+C |
| F2 | 전산 담당/발표자/수신자 | 승인된 사설 IPv4와 신뢰된 HTTPS 준비. 다른 물리 기기 1대에서 70초 이상 공유 | 60초 이상 유효 영상 관측, HD 90% 이상, 평균 8fps 이상, 직접 연결 전 관측, 정지/끊김 0 관측, 정상 종료 |
| F3 | 발표자/수신자 3명 | 승인된 HTTPS에서 서로 다른 기기 3대 동시 참여, 70초 이상 공유 | F2 기준 전원 충족, 동일 시험 번호/슬롯 |
| F4 | 발표자/수신자 3명 | 10분 10초 이상 공유(15분 절대 상한), 별도 구간에서 QR 물리 스캔·잠금·링크 재발급·수동 재참여·전체 종료 확인 | 600초 이상 유효 영상 관측, F2 기준 전원 충족, 기능별 결과 분리 |
| F5 | 부장/센터장 | field-review.html 종합관리, 담당자 확인 및 증빙 검토 | 품질·증빙 충족 시 인적 검토 제출, 자동 승인 아님. 미충족/미측정 시 보완 및 동일 기준 재시험 |

START_WINDOWS.cmd는 루프백만 실행한다. 다른 장치 접속은 전산 담당자가 docs/LAN_TRIAL.md의 승인된 SHARE_LAN, SHARE_NETWORK_APPROVED, SHARE_ORIGIN, SHARE_BIND, SHARE_TLS_CERT/KEY 설정으로 서버를 별도 실행해야 한다. 인증서 경고 무시, 공개 터널, 무단 방화벽 변경, 포트 공개 금지. 키/토큰/IP/SDP/화면 내용은 시험 증빙에 포함하지 않는다. 기관망에서의 실제 연결성·코덱·스마트폰 동작은 아직 미확인.

## 5. 결과 기록 (빈 양식)
후보 커밋 / 패키지 SHA256 / 시험 일시 / 단계 / 담당 / 기기 유형 및 브라우저 / 관측시간 / HD 비율 / 평균 FPS / 직접 연결 / 정지 및 끊김 / 종료 / 시험 번호 및 슬롯 대조 / 보완 조치 / 담당자 확인 / 승인권자 판단.
보고서는 서명되지 않았으며 자동 판정은 물리 장치 및 진위 인증을 대체하지 않는다.

## 6. 71차 최종 자동 검증 후보 확정 (2026-12-16 08:01 KST)
- 실제 10/10 jobs success, verified-candidate job 152988929887 success. 정확한 commit 1cefd8a53d26a8d203fbbfe08f34ebe0c2c2b8aa, run 49668335562.
- 로그: SHARE_RELEASE_GATE_PASS {"version":"0.4.0","files":7,"fieldApproved":false}. 입력 6개 아티팩트의 SHA256 검증 로그 및 최종 ZIP 업로드 확인.
- 최종 후보 [다운로드](https://github.com/sosayouth/share/actions/runs/49668335562/artifacts/16939792731), 113752 bytes, 만료 2027-01-15 08:01:17 KST, ZIP SHA256 4244cfbdbfa941cb5f3d86591827d08d374b40fde8949205ae33a2d5bf35bf35.
- [최종 검증 로그](https://github.com/sosayouth/share/actions/runs/49668335562/job/152988929887)

| 시험 | 유지 ms | 최저 FPS | 최소 관측/수신자 | 결과 |
|---|---:|---:|---:|---|
| 10명 표준 | 60020 | 9.9967 | 20 | 합격, 503 복구 시험 포함 |
| 20명 표준 | 120096 | 10.0003 | 40 | 합격 |
| 20명 1080p | 300534 | 9.5796 | 100 | 합격, 전원 100% 1080p/H264 관측 |

세 시험 모두 전원 직접 연결, 모든 관측 프레임 증가, 증빙 일치, 종료 확인. 최종 후보 ZIP의 내부 파일별 명세는 CI에서 생성했으나 본 기록 작성 시 별도로 ZIP 바이트를 다운로드하고 대조하지 않았음. 인수 단계에서 명세 및 내부 파일의 해시를 직접 대조해야 한다. 현장 승인 false, 실제 단말기/기관망 검증 미실시. 운영 소스 및 3명/15분 제한 유지. F0~F5 이후 운영 승인 여부 판단. 30명 HD 4시간 시험은 이전 별도 합성 기준선의 결과이며 이 후보의 실제 단말기 성능이 아님.
