# SHARE 현장 실증 인계 — 63차 합성 검증 기준선 (2026-12-16)

## 1. 보존 범위 / 운영 제한
- 원본 커밋: 948a0140678f7ae5f9626944df7ff15cd22ead3a; 원본 브랜치: lab-30-viewers; 실행번호: 49579852182.
- 이 브랜치는 시험 증빙 및 인계 문서 전용이다. 운영 배포·병합 대상으로 사용하지 않는다.
- 같은 Chrome 브라우저 합성 HTTP 신호 및 WebRTC 직접 연결, HD 1280×720, H264, slides. 실제 센터 장치 30대/기관망/화면 캡처/실제 QR 스캔 검증이 아니다.
- 일반 운영 3명/15분을 유지한다. 30명 현장 확대 및 4시간 현장 운영은 별도의 기술·보안 검토와 승인 후 검토한다. 운영 브랜치, Pages, Supabase, 어랍쇼, 요금제 변경 금지.
- 63차 check / 120분 / 240분 GitHub Actions success 확인. 장시간 시험 중복 실행 금지.
- 아래 JSON은 GitHub Job 로그의 원시 결과 객체를 보존한 것이다. ZIP 자체의 바이트 복사나 독립 SHA256 대조는 하지 않았다. 아티팩트는 만료 전 별도 다운로드 보관 권고.

## 2. 실제 시험 결과

| 항목 | 120분 | 240분 |
|---|---:|---:|
| 실제 유지 ms | 7208347 | 14420375 |
| 최소 유효 관측/슬롯 | 2400 | 4800 |
| 총 관측 | 72000 | 144000 |
| 최저 평균 fps (프레임/실제 초) | 10.0001 | 9.9999 |
| 총 디코딩 프레임 | 2162520 | 4326108 |
| HD/H264/직접 연결/프레임 진행 | 전원/전 관측 충족 | 전원/전 관측 충족 |
| 정지/끊김/카운터 리셋 | 0/0/0 | 0/0/0 |
| 증빙 일치/전원 종료 | true/true | true/true |
| 합성 전용 TTL (분) | 135 | 255 |

- [원본 실행](https://github.com/sosayouth/share/actions/runs/49579852182)
- [120분 Job 로그](https://github.com/sosayouth/share/actions/runs/49579852182/job/152668071908) / [ZIP](https://github.com/sosayouth/share/actions/runs/49579852182/artifacts/16912075948) / 만료 UTC 2026-12-18T17:44:59Z / sha256:2f9c1fa275225710c1f4dda2aa801a92e09aecc5650b0c7657f22f0985f35719
- [240분 Job 로그](https://github.com/sosayouth/share/actions/runs/49579852182/job/152762937028) / [ZIP](https://github.com/sosayouth/share/actions/runs/49579852182/artifacts/16934490682) / 만료 UTC 2026-12-18T21:45:49Z / sha256:eaf571f6c14463c1ecbe6df3127e62371a466a855b6c8381f9fa0ce6ee70cc57

## 3. 현장 실증 실행표 (미실시)
기존 docs/FIELD_HANDOFF.md, docs/LAN_TRIAL.md, docs/FIELD_VALIDATION.md의 절차를 준용한다. 실험 브랜치를 배포하지 말고 기존 운영 후보의 정확한 커밋·패키지·SHA256 및 CI 통과 상태를 먼저 확인한다.

| 순서 | 담당 | 시험 | 합격 / 중단 기준 |
|---|---|---|---|
| F0 | 부장/전산 담당 | 후보 버전 확인, Windows Node.js 22+, 패키지 해시, 브라우저, 기관망 및 HTTPS 인증서 승인 | 미승인 네트워크 또는 인증서 오류 시 중단 |
| F1 | 발표자 | START_WINDOWS.cmd 기본 루프백, 비민감 슬라이드, 동일 PC 별도 탭 1명 | 실제 캡처 승인, 화면 표시, 종료 보고서 생성; 키 공유 금지 |
| F2 | 발표자/수신자 1명 | 승인된 LAN HTTPS, 별도 PC 1명, 70초 이상 | 직접 연결·해상도·FPS 기록, 연결/종료 확인; 인증서 경고 무시 금지 |
| F3 | 발표자/수신자 3명 | PC/노트북/스마트폰 혼합, 70초 이상 | 3명 전원 직접 연결, 720p 목표 유지 90% 이상·평균 8fps 이상, 정지/끊김 0 관측, 동일 시험번호·슬롯 대조 |
| F4 | 발표자/수신자 3명 | 10분 10초 이상, 15분 절대 상한, 실제 QR 스캔/잠금/재참여/전체 종료 | F3 기준 동일; 재참여 기능 시험은 안정성 구간과 분리 기록, 보고서 4개 및 사전점검 파일 보존 |
| F5 | 부장/센터장 | 결과 검토 및 운영 승인 판단 | F0~F4 증빙 전부 확인; 미달 시 원인·개선·재시험, 정원/TTL 확대 금지 |

발표자 PC 1대 및 수신자 3대, 승인된 사설망과 신뢰된 HTTPS 인증서, Chrome/Edge 및 모바일 브라우저 준비. 실제 참여 기기, 브라우저 버전, 유·무선, 해상도, FPS, 정지·끊김, 네트워크 경로, 시험번호, 슬롯, 종료 여부 기록. 기존 보고서에 지표가 없는 경우 '미측정'으로 기록하고 합격 처리하지 않는다. 인증키, 토큰, SDP, 개인 식별 정보 및 화면 녹화는 보관하지 않는다. 비민감 화면만 사용. 승인 없는 방화벽 조정, 터널, 포트 공개, 외부 중계 금지.

### 현장 결과 입력 양식 (아직 미실시)
시험번호: / 운영 후보 커밋: / 일시: / 담당: / HTTPS 승인: / 패키지 해시: / 유지시간: / 결과:
| 슬롯 | 기기 유형 | OS/브라우저 | 연결 | 평균 FPS | HD 관측률 | 정지/끊김 | 종료 | 보고서 |
|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |

## 4. 원시 로그 결과 및 증빙 메타데이터 (기계 판독용)
```json
[
  {
    "jobId": 152668071908,
    "jobConclusion": "success",
    "artifact": {
      "id": 16912075948,
      "name": "SHARE-experimental-h264-slides-120min-result",
      "digest": "sha256:2f9c1fa275225710c1f4dda2aa801a92e09aecc5650b0c7657f22f0985f35719",
      "expiresAt": "2026-12-18T17:44:59Z"
    },
    "logResult": {
      "scope": "same-browser-http-signaling-synthetic",
      "result": "passed",
      "recovery": {
        "exercised": false,
        "passed": true,
        "hostFaults": 0,
        "viewerFaults": 0
      },
      "profile": "standard",
      "workload": "slides",
      "motionDiagnostics": null,
      "requestedBitrate": 750000,
      "longTrial": true,
      "longMinutes": 135,
      "requestedHoldMs": 7200000,
      "requiredSamples": 2400,
      "minSamples": 2400,
      "requestedCodec": "H264",
      "qualityTarget": null,
      "standardTarget": true,
      "resolutionPreference": [
        {
          "slot": 1,
          "status": "applied"
        },
        {
          "slot": 2,
          "status": "applied"
        },
        {
          "slot": 3,
          "status": "applied"
        },
        {
          "slot": 4,
          "status": "applied"
        },
        {
          "slot": 5,
          "status": "applied"
        },
        {
          "slot": 6,
          "status": "applied"
        },
        {
          "slot": 7,
          "status": "applied"
        },
        {
          "slot": 8,
          "status": "applied"
        },
        {
          "slot": 9,
          "status": "applied"
        },
        {
          "slot": 10,
          "status": "applied"
        },
        {
          "slot": 11,
          "status": "applied"
        },
        {
          "slot": 12,
          "status": "applied"
        },
        {
          "slot": 13,
          "status": "applied"
        },
        {
          "slot": 14,
          "status": "applied"
        },
        {
          "slot": 15,
          "status": "applied"
        },
        {
          "slot": 16,
          "status": "applied"
        },
        {
          "slot": 17,
          "status": "applied"
        },
        {
          "slot": 18,
          "status": "applied"
        },
        {
          "slot": 19,
          "status": "applied"
        },
        {
          "slot": 20,
          "status": "applied"
        },
        {
          "slot": 21,
          "status": "applied"
        },
        {
          "slot": 22,
          "status": "applied"
        },
        {
          "slot": 23,
          "status": "applied"
        },
        {
          "slot": 24,
          "status": "applied"
        },
        {
          "slot": 25,
          "status": "applied"
        },
        {
          "slot": 26,
          "status": "applied"
        },
        {
          "slot": 27,
          "status": "applied"
        },
        {
          "slot": 28,
          "status": "applied"
        },
        {
          "slot": 29,
          "status": "applied"
        },
        {
          "slot": 30,
          "status": "applied"
        }
      ],
      "sourceWidth": 1280,
      "sourceHeight": 720,
      "evidenceMatched": true,
      "count": 30,
      "holdMs": 7208347,
      "setupMs": 9542,
      "rejoin": false,
      "rejoinTrial": false,
      "rejoinAdmission": null,
      "lock": true,
      "oldInviteRejected": true,
      "fullRoomRejected": true,
      "allEnded": true,
      "minFrames": 72084,
      "receivers": [
        {
          "slot": 1,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 2,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 3,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 4,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 5,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 6,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 7,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 8,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 9,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 10,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 11,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 12,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 13,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 14,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 15,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 16,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 17,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 18,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 19,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 20,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 21,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 22,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 23,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 24,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 25,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 26,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 27,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 28,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 29,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 30,
          "frames": 72084,
          "samples": 2400,
          "progressSamples": 2400,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 2400,
          "codecSamples": 2400,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        }
      ]
    },
    "gateLines": [
      "2026-12-15T17:44:59.6283577Z SHARE_30_QUALITY {\"resolution\":720,\"misses\":[]}",
      "2026-12-15T17:44:59.6283790Z SHARE_CONTINUITY_GAPS []",
      "2026-12-15T17:44:59.6284233Z SHARE_LONG_DURATION_GATE_PASS {\"holdMs\":7208347,\"count\":30,\"minSamples\":2400,\"requiredSamples\":2400}"
    ],
    "metrics": {
      "minFps": 10.000073525872159,
      "frames": 2162520,
      "samples": 72000
    }
  },
  {
    "jobId": 152762937028,
    "jobConclusion": "success",
    "artifact": {
      "id": 16934490682,
      "name": "SHARE-experimental-h264-slides-240min-result",
      "digest": "sha256:eaf571f6c14463c1ecbe6df3127e62371a466a855b6c8381f9fa0ce6ee70cc57",
      "expiresAt": "2026-12-18T21:45:49Z"
    },
    "logResult": {
      "scope": "same-browser-http-signaling-synthetic",
      "result": "passed",
      "recovery": {
        "exercised": false,
        "passed": true,
        "hostFaults": 0,
        "viewerFaults": 0
      },
      "profile": "standard",
      "workload": "slides",
      "motionDiagnostics": null,
      "requestedBitrate": 750000,
      "longTrial": true,
      "longMinutes": 255,
      "requestedHoldMs": 14400000,
      "requiredSamples": 4800,
      "minSamples": 4800,
      "requestedCodec": "H264",
      "qualityTarget": null,
      "standardTarget": true,
      "resolutionPreference": [
        {
          "slot": 1,
          "status": "applied"
        },
        {
          "slot": 2,
          "status": "applied"
        },
        {
          "slot": 3,
          "status": "applied"
        },
        {
          "slot": 4,
          "status": "applied"
        },
        {
          "slot": 5,
          "status": "applied"
        },
        {
          "slot": 6,
          "status": "applied"
        },
        {
          "slot": 7,
          "status": "applied"
        },
        {
          "slot": 8,
          "status": "applied"
        },
        {
          "slot": 9,
          "status": "applied"
        },
        {
          "slot": 10,
          "status": "applied"
        },
        {
          "slot": 11,
          "status": "applied"
        },
        {
          "slot": 12,
          "status": "applied"
        },
        {
          "slot": 13,
          "status": "applied"
        },
        {
          "slot": 14,
          "status": "applied"
        },
        {
          "slot": 15,
          "status": "applied"
        },
        {
          "slot": 16,
          "status": "applied"
        },
        {
          "slot": 17,
          "status": "applied"
        },
        {
          "slot": 18,
          "status": "applied"
        },
        {
          "slot": 19,
          "status": "applied"
        },
        {
          "slot": 20,
          "status": "applied"
        },
        {
          "slot": 21,
          "status": "applied"
        },
        {
          "slot": 22,
          "status": "applied"
        },
        {
          "slot": 23,
          "status": "applied"
        },
        {
          "slot": 24,
          "status": "applied"
        },
        {
          "slot": 25,
          "status": "applied"
        },
        {
          "slot": 26,
          "status": "applied"
        },
        {
          "slot": 27,
          "status": "applied"
        },
        {
          "slot": 28,
          "status": "applied"
        },
        {
          "slot": 29,
          "status": "applied"
        },
        {
          "slot": 30,
          "status": "applied"
        }
      ],
      "sourceWidth": 1280,
      "sourceHeight": 720,
      "evidenceMatched": true,
      "count": 30,
      "holdMs": 14420375,
      "setupMs": 9818,
      "rejoin": false,
      "rejoinTrial": false,
      "rejoinAdmission": null,
      "lock": true,
      "oldInviteRejected": true,
      "fullRoomRejected": true,
      "allEnded": true,
      "minFrames": 144203,
      "receivers": [
        {
          "slot": 1,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 2,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 3,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 4,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 5,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 6,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 7,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 8,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 9,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 10,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 11,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 12,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 13,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 14,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 15,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 16,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 17,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 18,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 19,
          "frames": 144204,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 20,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 21,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 22,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 23,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 24,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 25,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 26,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 27,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 28,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 29,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        },
        {
          "slot": 30,
          "frames": 144203,
          "samples": 4800,
          "progressSamples": 4800,
          "stalledSamples": 0,
          "disconnectedSamples": 0,
          "counterResetSamples": 0,
          "fullResolutionSamples": 0,
          "standardResolutionSamples": 4800,
          "codecSamples": 4800,
          "codec": "video/H264",
          "direct": true,
          "width": 1280,
          "height": 720
        }
      ]
    },
    "gateLines": [
      "2026-12-15T21:45:48.8041049Z SHARE_30_QUALITY {\"resolution\":720,\"misses\":[]}",
      "2026-12-15T21:45:48.8041655Z SHARE_CONTINUITY_GAPS []",
      "2026-12-15T21:45:48.8043129Z SHARE_LONG_DURATION_GATE_PASS {\"holdMs\":14420375,\"count\":30,\"minSamples\":4800,\"requiredSamples\":4800}"
    ],
    "metrics": {
      "minFps": 9.99994799025684,
      "frames": 4326108,
      "samples": 144000
    }
  }
]
```
