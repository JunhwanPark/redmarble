# Redmarble · 레드마블

가족이 모바일에서 함께 즐길 도시 여행 보드게임. **한 기기를 돌려가며 2~4명이 플레이하는 정적 웹게임**으로 개발합니다. 현재는 간단한 규칙으로 플레이할 수 있는 개발 프로토타입입니다. 기존 게임의 로고·이미지·보드를 사용하지 않고 자체 화면을 사용합니다.

사이트를 열고 이름과 인원을 정한 뒤 시작하세요. 각자 주사위·도시 구매를 조작하고, 차례가 끝나면 다음 가족에게 기기를 건네면 됩니다. 게임 계산과 진행 상태는 해당 기기의 브라우저에서 처리합니다. 회원가입, 게임 서버, 데이터베이스와 API 키 없이 GitHub Pages에서 동작합니다.

## 시작하기

Node.js 22.18 이상과 npm이 필요합니다.

```sh
npm ci
npm run dev
```

PC에서 `http://localhost:5173/redmarble/`을 엽니다. 같은 Wi-Fi의 휴대폰에서는 `http://PC의-IP:5173/redmarble/`로 접속합니다. 필요하면 방화벽에서 개발 서버의 사설 네트워크 접근을 허용하세요. 개발 서버는 신뢰하는 네트워크에서 실행하세요.

```sh
npm test        # 게임 규칙 테스트
npm run build   # TypeScript 검사 + dist 생성
npm run check   # 테스트 + 빌드
npm run prepare:photos # 빌드 후 사진 내려받기 (인터넷 필요, 최초 실행은 수 분 소요 가능)
npm run preview # 사진을 포함한 빌드 결과 확인
```

빌드 미리보기 주소는 `http://localhost:4173/redmarble/`입니다.

## GitHub Pages 자동 배포

배포 대상 주소: **https://JunhwanPark.github.io/redmarble/**

저장소에서 최초 1회 다음 설정을 적용합니다.

1. GitHub 저장소의 **Settings → General → Danger Zone → Change repository visibility**에서 Public 여부를 확인합니다. 이미 Public이면 변경하지 않습니다.
2. **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 선택합니다. 브랜치 배포나 `gh-pages` 브랜치는 사용하지 않습니다.
3. 이 프로젝트의 파일을 `main` 브랜치에 커밋하고 push합니다. `.github/workflows/ci.yml`과 `package-lock.json`도 포함합니다.
4. **Actions → Check and deploy to GitHub Pages**에서 `build`, `deploy` 성공을 확인하고 위 주소로 접속합니다.

이후 `main`에 push할 때마다 `npm ci` → 규칙 테스트 → TypeScript 검사 → Vite 빌드 → 사진 다운로드/캐시 복원 → Pages 배포가 자동 실행됩니다. 테스트나 빌드가 실패하면 새 버전은 배포되지 않습니다. PR은 검증만 하고 공개 배포하지 않습니다. 수동 재배포는 Actions의 **Run workflow**에서 `main`을 선택해 실행합니다.

별도 PAT나 저장소 Secret 없이 GitHub가 발급하는 `GITHUB_TOKEN`과 OIDC 권한을 사용합니다. 조직 정책이나 `github-pages` 환경 보호 규칙으로 실행이 제한되면 해당 설정을 확인하세요. `package.json`의 `private: true`는 npm 패키지 게시 방지 설정이며 GitHub 저장소 공개 여부와 무관합니다.

`vite.config.ts`의 `base: '/redmarble/'`와 홈 링크가 저장소 하위 경로를 지원합니다. 저장소 이름이나 커스텀 도메인을 바꾸면 `base`도 수정하세요. `dist/`를 직접 커밋할 필요는 없습니다.

설정 근거: [Vite GitHub Pages 안내](https://vite.dev/guide/static-deploy.html#github-pages), [GitHub Pages 워크플로 안내](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

### Actions는 성공했지만 빈 화면이 나올 때

Pages의 Source가 `Deploy from a branch`로 되어 있으면 GitHub의 `pages build and deployment`가 원본 `index.html`을 게시할 수 있습니다. 이 파일은 개발용 `/src/main.ts`를 참조하므로 정적 사이트에서 실행되지 않습니다. 자체 배포도 성공할 수 있어 두 배포 중 나중에 끝난 결과에 따라 화면이 다시 비게 됩니다.

**Settings → Pages → Build and deployment → Source**를 반드시 **GitHub Actions**로 선택하고, 페이지를 새로고침해 선택이 유지됐는지 확인하세요. 이후 **Check and deploy to GitHub Pages → Run workflow → main**으로 다시 배포합니다. 새 템플릿을 만들거나 `pages build and deployment`를 수동 실행하지 않습니다. 기존 브랜치 배포가 진행 중이면 끝나거나 취소된 다음 자체 배포를 실행합니다.

정상 배포된 페이지 소스에는 `/redmarble/assets/…js`가 있어야 하며 `/src/main.ts`가 있으면 원본 소스가 게시된 상태입니다. 배포 워크플로는 Pages 설정의 `build_type`이 `workflow`인지 확인하고 잘못된 설정이면 명확한 오류로 중단합니다.

## 현재 기능과 제한

- 모바일 반응형 보드, 이름 입력, 2~4명 설정
- 주사위 2개, 화면 너비에 따른 20칸/36칸 보드, 도시 구매, 통행료, 출발 지원금
- 주사위를 굴리면 약 0.8초 동안 숫자와 주사위 모양이 바뀌고, 최종 결과 확인 후 말이 이동합니다. 미리보기 숫자는 게임 계산에 사용하지 않으며 동작 줄이기 설정에서는 애니메이션을 생략합니다.
- 70개 나라·127개 도시에서 새 게임마다 무작위로 도시를 선정합니다. 같은 게임 안에서는 도시가 중복되지 않고 다른 나라를 우선 선정합니다. 모바일은 도시 16개, 넓은 화면은 32개를 뽑습니다. 게임 중 구성·가격·소유권은 유지하며 가격과 통행료는 기존 칸별 균형을 따릅니다. 준비 화면은 기본 배치 미리보기이며 실제 도시는 시작할 때 추첨합니다.
- 선물/기금 이벤트, 탈락 처리, 마지막 생존자 승리, 여행 기록
- 더블도 첫 이동의 도착 칸 구매·통행료·이벤트를 먼저 처리합니다. 처리 결과 확인 → 추가 주사위 준비 → 다시 굴리기 → 두 번째 도착 칸 처리 순서로 진행합니다.
- 키보드 포커스, 입력 레이블, 규칙 안내
- 통행료·구매 안내와 관계없이 같은 위치에 표시되는 기본 행동 버튼
- 다음 여행자에게 기기를 전달하는 단계와 더블 후 추가 주사위를 준비하는 단계는 3초 후 자동으로 넘어갑니다. 버튼을 누르면 즉시 진행합니다. 더블이면 같은 여행자의 굴리기 단계로 이동하며 주사위는 직접 눌러 굴립니다. 구매·명소 건설 선택, 이동 중에는 카운트하지 않으며 규칙/명소 창이나 백그라운드에서는 잠시 멈춥니다.
- 구매한 도시는 소유 여행자 색상으로 표시하며, 랜드마크는 해당 도시 칸 바로 옆, 맵 안쪽 빈 공간의 🏛️ 배지로 구분합니다. 아래쪽 도시는 위, 위쪽 도시는 아래, 왼쪽 도시는 오른쪽, 오른쪽 도시는 왼쪽에 표시합니다.
- 127개 도시마다 실제 건축물·명소 이름을 연결했습니다. 구매·추가 건설·기록에 명소 이름을 표시하며, 지도에서 🏛️를 누르면 이름과 도시·소유자·통행료를 확인합니다. 일부 명소는 도시 인근 관광지를 포함합니다.
- Actions 빌드 머신에서 Wikipedia/Wikimedia의 대표 사진을 미리 내려받아 게임과 같은 GitHub Pages 주소에 함께 배포합니다. 휴대폰은 Wikipedia API나 Wikimedia 이미지 서버에 직접 연결하지 않습니다. 촬영자·라이선스·원본 출처를 유지하고, 사진을 구하지 못한 도시는 안내를 표시합니다. 처음 준비한 사진은 Actions 캐시로 재사용합니다. 원문·학습 링크는 외부 사이트이므로 지역에 따라 접속되지 않을 수 있습니다.
- 모바일 진행 화면은 보드 아래에 플레이어 정보를 2열로 압축하고 조작 버튼·구매 금액을 하단에 고정합니다. 여행 기록은 펼쳐 볼 수 있으며, 준비 화면에서는 이름·인원 설정을 먼저 표시합니다.
- 게임 중 스페이스 키로 현재 여행자 색상의 행동 버튼 실행(주사위 / 구매 / 다음 차례). 길게 눌러도 한 번만 실행하며, 이름 입력·규칙 창·다른 버튼에 포커스가 있을 때는 해당 조작을 우선합니다.

게임 시작 시 화면 너비가 768px 미만이면 한 변 6칸(도시 16개 + 코너 4개), 768px 이상이면 한 변 10칸(도시 32개 + 코너 4개)으로 준비됩니다. 코너는 출발·무인도·여행 선물·여행 기금입니다. 진행 중에는 화면 회전이나 창 크기 변경에도 판 크기와 소유권을 유지합니다. 새 여행을 시작하면 현재 너비에 맞춰 다시 선택합니다. 큰 판으로 시작한 뒤 화면을 줄였을 때만 보드를 좌우로 스크롤할 수 있습니다. 현재 도시 목록·가격·특수 칸 규칙은 프로토타입 구성입니다. 각자 3,000만 원으로 시작합니다. 출발점을 지나면 20만 원, 기금 칸에서는 최대 100만 원을 공동 적립합니다. 선물 칸에서는 그동안 적립된 금액 전부를 받고 적립액이 0원으로 초기화됩니다. 초기 적립액은 0원이며 기금 납부액과 선물 누적액을 보드에 표시합니다. 도시에는 해당 나라의 국기 이모지를 표시합니다(기기의 이모지 지원에 따라 모양이 다를 수 있습니다). 이동 후 잔액이 0원이면 탈락하고 도시를 반납합니다. 도시 구매에 잔액 전부를 써도 구매 직후에는 탈락하지 않고 다음 이동에서 판정합니다. 주사위 두 숫자가 같으면 더블로, 도착 칸의 구매·통행료 처리를 마친 뒤 같은 플레이어가 한 번 더 던집니다. 연속 더블도 추가 기회를 주며 탈락 시에는 취소됩니다. 무인도에 도착하면 더블 추가 기회가 취소되고, 이후 자기 차례마다 한 번씩 탈출을 시도합니다. 더블이면 합만큼 이동하고 추가 기회도 받습니다. 실패하면 제자리에 머물며 최대 3회를 쉰 뒤 다음 차례에 자유롭게 이동합니다. 말은 한 칸씩 이동하며 이동 중 조작은 잠깁니다. 동작 줄이기 설정을 사용하면 즉시 결과를 표시합니다. 도시만 구매하거나 도시와 랜드마크를 함께 구매할 수 있습니다. 도시만 샀다면 자기 도시에 다시 도착했을 때 랜드마크를 추가할 수 있습니다. 랜드마크 가격은 도시 가격의 75%를 10만 원 단위로 올림하며, 건설 후 통행료는 기본의 3배입니다. 지도에 🏛️와 현재 통행료를 표시합니다. 탈락하면 도시와 랜드마크를 함께 반납합니다. 대출과 거래는 없습니다.

**아직 없는 기능:** 저장/이어하기, 봇, 오프라인 실행 보장. 새로고침하면 진행 상황이 사라집니다. 게임 계산은 기기의 브라우저에서 처리하고 시스템 글꼴을 사용합니다. 최초 접속·새로고침과 배포된 사진 조회에는 인터넷 연결이 필요합니다. 사진을 불러오지 못해도 게임 계산과 구매는 계속할 수 있습니다.

## 홈 화면에서 앱처럼 실행

배포 후 휴대폰 브라우저의 홈 화면 추가/앱 설치 기능으로 레드마블을 추가하세요. 홈 화면 아이콘으로 실행하면 주소창 없이 별도의 앱 창으로 열리도록 `display: standalone`과 iOS 웹 앱 설정을 적용했습니다. 브라우저·OS 지원에 따라 설치 메뉴와 표시 방식은 달라질 수 있습니다. 기존 바로가기는 삭제 후 다시 추가하면 새 아이콘과 실행 설정이 반영됩니다.

manifest의 `id`, `start_url`, `scope`와 아이콘 경로는 `/redmarble/` 하위에서 동작합니다. 앱 실행에도 인터넷 연결이 필요하며, 종료·새로고침 시 게임 진행은 저장되지 않습니다. 서비스 워커나 오프라인 캐시는 이번 변경에 포함하지 않습니다.

기존 주사위 로고를 PNG 아이콘으로 만들었습니다. 아이콘을 다시 생성하려면 `python scripts/generate-icons.py`를 실행합니다(표준 라이브러리만 사용).

참고: [독립 실행 모드](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/display), [Apple 웹 앱 설정](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html).

## 구조

```text
src/game.ts       순수 게임 규칙과 상태 전이
src/cities.ts     나라·도시 목록과 중복 없는 무작위 선정
src/landmarks.ts  도시별 건축물·명소 이름
src/photos.ts     빌드 시 공개 사진 조회·출처 확인
src/packaged-photos.ts  플레이 중 같은 사이트의 정적 사진 조회
scripts/prepare-photos.mjs  사진 다운로드·캐시·배포 목록 생성
src/main.ts       화면과 입력 처리
src/style.css     화면 스타일
tests/           게임 규칙 테스트
public/          정적 리소스
docs/ROADMAP.md   다음 개발 단계
```

Vite + TypeScript를 사용합니다. UI와 순수 게임 규칙을 분리해 브라우저에서 실행하고 규칙을 독립적으로 테스트합니다. `package-lock.json`을 함께 관리하고 Actions에서 생성한 `dist/`를 GitHub Pages로 배포합니다. 런타임은 HTML·CSS·JavaScript·SVG 정적 파일만으로 구성됩니다. 온라인 멀티플레이는 개발 범위에 포함하지 않습니다.

## 모바일 수동 검증

360px / 390px / 430px 모바일 화면, 767px / 768px 전환 경계와 태블릿·PC 화면을 확인합니다. 준비 화면에서는 판 크기가 전환되고, 진행 중에는 회전·창 크기 변경에도 도시·소유권·현재 위치가 유지되는지 확인합니다. 이름 12자, 4명 같은 칸 도착, 구매·건너뛰기, 통행료, 승리 후 재시작, 규칙 창 스크롤과 닫기를 확인하세요. iOS Safari와 Android Chrome 실기기 검증은 별도로 필요합니다.

사진 조회 구현 참고: [MediaWiki PageImages](https://www.mediawiki.org/wiki/Extension:PageImages#API), [Imageinfo](https://www.mediawiki.org/wiki/API:Imageinfo), [CORS](https://www.mediawiki.org/wiki/API:Cross-site_requests).

사진을 포함해 로컬 확인하려면 `npm run build` 후 `npm run prepare:photos`, `npm run preview` 순서로 실행하세요. `build`는 dist를 다시 생성하므로 사진 준비는 항상 빌드 뒤에 실행합니다. 개발 서버에서는 사진 패키지가 없을 수 있으며 사진 안내만 표시됩니다. 일부 사진 다운로드가 실패해도 나머지는 배포하지만, 전체 도시의 70% 미만만 준비되면 배포를 중단합니다. 메타데이터는 묶음 조회하고 일시 실패 시 재시도합니다. 다운로드한 파일은 다음 시도에 재사용합니다. `.photo-cache/`와 `dist/photos/`는 커밋하지 않습니다.
