# API 메서드별 입력과 변수 덮어쓰기

작성일 2026-11-30 (한국시간)

- API와 Slot의 변수명 중복을 허용했다. 실행 순서에 따라 마지막으로 저장한 값을 참조한다.
- HEAD는 JSON 요청 헤더, GET·DELETE는 쿼리 키·값, POST·PUT·PATCH는 JSON Payload를 표시한다. HEAD의 기본 Content-Type은 `application/json`이다.
- 변경 파일은 `index.html`, `src/main.js`, `src/workflow-values.js`, `src/workflow.js`, `src/api-request.js`, `src/api/server.mjs`, `README.md`다. DB 변경 없음.
- 로컬 HTTP로 여섯 메서드의 전송 형식과 Slot·API 사이의 변수 덮어쓰기를 검증했다. 브라우저의 입력란 전환은 확인이 남아 있다.
