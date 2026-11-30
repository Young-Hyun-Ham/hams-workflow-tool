# Vercel 샘플 API 연결

작성일 2026-11-30 (한국시간)

- Vercel의 `/api/sample` 진입점인 `api/sample.mjs`를 추가했다. `src/api/sample.mjs`에서 기존 Node.js 샘플 서버와 API 처리 로직을 공유한다.
- `src/api/server.mjs`와 `README.md`를 갱신했다. DB 변경 없음.
- 기존 `localhost:3000` Vercel 개발 서버와 별도로 시작한 Node.js 샘플 서버에서 GET, HEAD, POST, PUT, DELETE, PATCH를 실제 HTTP 요청으로 검증했다.
