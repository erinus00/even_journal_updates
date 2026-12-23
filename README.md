# 감염 저널 새 논문 — Even Realities G2 앱 (프로토타입)

감염 전문 저널 8종의 새 논문(리뷰·오리지널 아티클만)을 한글 제목과
목적 / 연구 형태 / 결과 세 항목의 짧은 한글 요약으로 Even G2 안경
화면에서 넘겨 보는 Even Hub 플러그인 골격입니다. 요약은 초록에 있는
내용만으로 작성하고, 초록에 없는 내용은 지어내지 않습니다.

- 대상 저널: Lancet Infectious Diseases, Clinical Infectious Diseases,
  Journal of Antimicrobial Chemotherapy, Clinical Microbiology and Infection,
  Open Forum Infectious Diseases, Journal of Infectious Diseases,
  Infection Control & Hospital Epidemiology, American Journal of Infection Control
  (메이저 일반 저널과 Emerging Infectious Diseases는 제외)
- 조작: 탭/아래 스크롤 = 다음 논문, 위 스크롤 = 이전 논문, 더블 탭 = 종료,
  **길게 누르기 = 현재 논문의 상세 요약(목적/방법/결과/의의)을 안경
  화면에 바로 표시/짧은 요약으로 복귀 토글** (SDK 0.0.16의
  `LONG_PRESS_EVENT` 사용). 상세 화면에서는 탭/아래 스크롤이 다음 쪽,
  위 스크롤이 이전 쪽으로 넘어가고, 마지막 쪽 다음은 다음 논문으로
  이동합니다. 상세로 들어간 논문에는 ★ 표시와 요청 큐 기록이 남습니다.
  길게 누른 뒤 따라오는 클릭은 무시해 다음 논문으로 넘어가지 않습니다.
- 데이터: `src/data/articles.json`에 번들된 샘플 12편. 각 논문의
  `summaryKo`는 `{purpose, design, result}` 객체로 짧은 요약 세 줄을,
  `detailKo`는 목적/방법/결과/의의 상세 요약을 담습니다. 둘 다 PubMed
  초록에 있는 내용만으로 작성합니다.
  실제 운영에서는 매일 아침 Muse가 새 논문을 확인해 알리고,
  이 JSON을 갱신하는 방식을 예정합니다.

## 자세히 정리 요청 큐

- 요청한 논문은 폰 웹뷰 `localStorage`
  (키 `even-journal-detail-requests-v1`)에
  `{pmid, title, journal, requestedAt, status}` 큐로 저장됩니다.
- `src/main.ts`의 `DETAIL_REQUEST_ENDPOINT`에 백엔드 URL을 넣으면
  요청/취소 시 그 주소로 JSON을 POST합니다
  (`{action: "request"|"cancel", pmid, title, journal, requestedAt}`).
  전송 실패(오프라인 등) 시 항목은 `queued` 상태로 로컬에 남습니다.
  기본값은 빈 문자열이라 아무것도 전송되지 않습니다.
- 엔드포인트가 없는 동안은 웹뷰 콘솔에서 `exportDetailRequests()`로
  큐 JSON을 꺼내 수동으로 전달할 수 있습니다.
- 매일 아침 Muse의 새 논문 확인이 이 큐(또는 향후 백엔드)를 읽어,
  요청된 논문의 자세한 한글 요약을 채팅으로 전달하는 흐름을 예정합니다.
  자세한 요약도 목적 / 연구 형태 / 결과 틀을 유지하되 각 항목을
  초록 근거로 더 풀어 쓰고, 초록에 없는 내용은 넣지 않습니다.
  아직 큐를 자동으로 읽어 오는 경로는 연결되지 않았습니다.

## 실행 방법

사전 준비: Node.js, Even Hub 도구 설치

```bash
npm install -g @evenrealities/evenhub-cli @evenrealities/evenhub-simulator
npm install
```

시뮬레이터로 확인:

```bash
# 터미널 1: Vite 개발 서버
npm run dev

# 터미널 2: 시뮬레이터
evenhub-simulator http://localhost:5173
```

실제 안경에서 확인 (QR 사이드로드):

1. Even Realities 폰 앱에서 개발자 모드를 켜고 **Scan QR** 버튼이 보이는지 확인
2. 컴퓨터의 LAN IP 확인 후 QR 생성

```bash
evenhub qr --url "http://<컴퓨터-LAN-IP>:5173"
```

3. 폰 앱으로 QR을 스캔하면 안경에 앱이 뜹니다. 폰과 컴퓨터가 같은 네트워크에 있어야 합니다.

패키징(배포용 .ehpk)은 `evenhub pack`으로 하지만, 이 프로토타입은 아직
배포하지 않습니다.

## 상태와 남은 결정

- GitHub 업로드는 Kim이 저장소를 정한 뒤에 진행합니다. 아직 올리지 않았습니다.
- `app.json`의 `package_id`(`com.erinus00.journalalert`)와 `min_sdk_version`은
  실제 설치한 SDK 버전에 맞춰 확인이 필요합니다.
- 네트워크로 최신 JSON을 받아오려면 `app.json`에 network 권한과
  whitelist를 추가해야 합니다. 지금은 번들 데이터만 사용합니다.
  자세히 정리 요청을 엔드포인트로 POST할 때도 같은 권한이 필요합니다.
- 한글 텍스트가 G2 폰트에서 어떻게 보이는지, 길게 누르기 이벤트가
  실기기에서 어떻게 오는지(릴리스 시 클릭 동반 여부 포함)는
  실기기 확인이 필요합니다.
