# 정보통신설비 현장 사진점검 (Android)

## 사용자 요청 구현
- 사이트명 직접 등록/선택
- `성능점검`, `설비점검 1회`, `설비점검 2회`, 연도별 기록 분리
- 34종 설비 선택, 첨부된 두 엑셀 양식의 설비별 점검항목 표시
- 점검항목 펼치기 → 직접 촬영/갤러리에서 사진 첨부 → 항목 아래 사진 확인/설명/삭제
- 각 점검항목 기본 사진 10칸, `+ 사진 10칸` 반복 확장
- 사진첩 Excel `.xlsx` 생성 (A4 세로, 사진 2×2/2×4/2×8), 사진 이미지가 엑셀에 삽입됨
- 사이트 단위 사진과 점검 결과 ZIP 백업/복원
- Android SAF(시스템 폴더 선택)로 Google Drive 등 문서 제공자의 폴더 선택 시 자동/수동 저장 시도
- 폴더 선택을 지원하지 않는 Drive 환경에서는 ZIP 공유·수동 저장

## 중요한 한계
- 앱은 로컬 오프라인 저장(웹뷰 IndexedDB)입니다. 앱 데이터 삭제/재설치 전에 ZIP 백업하세요.
- Google Drive는 시스템의 Storage Access Framework(SAF) 제공 여부에 따라 폴더 쓰기가 안 될 수 있습니다. 폴더 지정 후 파일 저장이 되는지 테스트해야 합니다. 완전한 Google Drive REST API/OAuth 백그라운드 동기화는 아닙니다.
- 자동 백업은 앱이 열려 있고 사진/점검내용이 변경될 때 시도합니다. 앱 종료 후 주기적 백그라운드 동기화는 구현되지 않았습니다.
- 사진첩 `2×8`은 A4 한 페이지에 16장을 배치하므로 인쇄 사진이 작습니다.
- Android APK 빌드 환경에서 컴파일·설치 시험이 필요합니다. 이 패키지는 Android Studio용 **소스 프로젝트**입니다.
- 점검표 원문에 결과 예시값이 있으나 앱에서는 점검판정을 *미점검*으로 시작합니다. 사진만으로 성능 합격을 자동 판정하지 않습니다.

## Android Studio
프로젝트 루트 폴더를 Android Studio에서 열고 Gradle sync 완료 후 **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

## GitHub Actions
프로젝트의 모든 파일(숨김 `.github` 디렉터리 포함)을 GitHub 저장소 루트에 올리면 `Actions > Build Android APK > Run workflow`에서 빌드됩니다.
성공 시 `telecom-photo-inspection-apk` artifact에서 `app-debug.apk`를 받습니다. 기존 비공개 현장 사진을 GitHub 저장소에 올리지 마세요.

## 브라우저용 시험
`app/src/main/assets/index.html`은 `data.js`, `zipxlsx.js`, `app.js`와 함께 제공됩니다. PC Chrome에서 로컬 파일로 열어 시험할 수 있습니다. 브라우저마다 로컬 저장 제한이 다를 수 있습니다.
