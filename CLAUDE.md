# hams-visualization 프로젝트 안내

[AGENTS.md](AGENTS.md)의 작업 지침과 [README.md](README.md)의 실행 절차를 따른다.

- `src/main.js`가 그래프 선택, 노드 옵션과 차트 종류를 관리한다.
- `src/simulator.js`가 모달 조작과 실행 기록을 연결한다. 그래프 실행은 `src/workflow.js`, 변수 치환과 검증은 `src/workflow-values.js`, HTTP 요청은 `src/api-request.js`에서 처리한다.
- `src/graph.js`와 `src/chart.js`는 각 시각화의 SVG와 표시 상태를 담당한다. 공통 SVG 요소 생성은 `src/svg.js`에 있다.
- 예제 데이터는 로컬 모듈에서 읽는다. 설치 또는 빌드 단계 없이 정적 HTTP 서버에서 실행한다.

구현별 검증 결과는 [WORK_HISTORY.md](WORK_HISTORY.md)에서 확인한다.
